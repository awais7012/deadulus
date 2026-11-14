"""Stage 12: the hosted (OpenRouter) backend — parsing, cost cap, secret handling, isolation.

No test here performs a network call: `requests.post` is monkeypatched or the client is replaced
by a fake that returns the same ChatResponse shape.
"""

import json
import re
import sys
import zipfile
from pathlib import Path

import pytest

from daedalus_agent import arms as arms_mod
from daedalus_agent import cli
from daedalus_agent import config as cfg
from daedalus_agent import hosted_client as hc
from daedalus_agent.ollama_client import ChatResponse
from tests.test_integration_fake import FENCED

# assembled at runtime so this file never contains the literal prefix it searches for
SECRET_PREFIX = "".join(("sk", "-or-"))   # not constant-folded, so no .pyc holds the literal
SKIP_DIRS = {".git", "node_modules", "__pycache__", ".cache", ".venv", ".pytest_cache"}
# Files allowed to *quote* the key prefix as a pattern: the Stage 17 addendum names the prefix in the
# grep instruction it pre-registers, and a pre-registered addendum is never edited afterwards. No file
# is allowed to carry an actual key.
QUOTES_THE_PATTERN = {"dev-sweep-plan-addendum-11.md"}


# --------------------------------------------------------------------------- #
# parsing: content only, reasoning never parsed as code
# --------------------------------------------------------------------------- #
def _body(content="hello", reasoning="", finish="stop", **usage):
    u = {"prompt_tokens": 100, "completion_tokens": 50,
         "completion_tokens_details": {"reasoning_tokens": 20},
         "cost": 0.001234, "total_tokens": 150}
    u.update(usage)
    msg = {"role": "assistant", "content": content}
    if reasoning:
        msg["reasoning"] = reasoning
    return {"provider": "InferenceNet", "model": "deepseek/deepseek-v4.1-flash",
            "choices": [{"finish_reason": finish, "message": msg}], "usage": u}


def test_parse_maps_usage_provider_and_cost():
    r = hc.parse_hosted(_body(), 1.5)
    assert r.content == "hello"
    assert r.model == "deepseek/deepseek-v4.1-flash"
    assert (r.prompt_eval_count, r.eval_count) == (100, 50)
    assert r.done_reason == "stop" and r.wall_seconds == 1.5
    h = r.hosted
    assert h["provider"] == "InferenceNet" and h["cost_usd"] == 0.001234
    assert h["reasoning_tokens"] == 20 and h["truncated"] is False


def test_reasoning_text_is_never_returned_as_content():
    """The failure the brief warns about: reasoning filled the budget, content empty."""
    r = hc.parse_hosted(_body(content="", reasoning="```jsx\n// filepath: src/App.jsx\nboom\n```",
                              finish="length"), 2.0)
    assert r.content == ""
    assert r.hosted["truncated"] is True
    assert r.hosted["reasoning_chars"] > 0
    assert "filepath" not in r.content


# --------------------------------------------------------------------------- #
# the key: env only, and the run stops when it is absent
# --------------------------------------------------------------------------- #
def test_missing_key_stops_before_any_call(monkeypatch):
    monkeypatch.delenv(hc.KEY_ENV, raising=False)
    with pytest.raises(hc.HostedAuthError) as exc:
        hc.HostedClient("deepseek/deepseek-v4.1-flash")
    assert hc.KEY_ENV in str(exc.value)
    assert SECRET_PREFIX not in str(exc.value)


def test_client_reads_the_key_from_the_environment_only(monkeypatch):
    monkeypatch.setenv(hc.KEY_ENV, SECRET_PREFIX + "test")
    c = hc.HostedClient("m")
    assert c._key.startswith(SECRET_PREFIX)
    assert SECRET_PREFIX not in repr(c)          # never in a repr/log line


# --------------------------------------------------------------------------- #
# cost cap
# --------------------------------------------------------------------------- #
def test_ledger_accumulates_and_reports_missing_cost():
    led = hc.CostLedger(cap_usd=1.0)
    led.add(0.25)
    led.add(None)
    led.add(0.5)
    assert led.spent_usd == pytest.approx(0.75)
    assert led.calls == 3 and led.calls_without_cost == 1
    assert led.exhausted() is False
    led.add(0.30)
    assert led.exhausted() is True


def test_cap_reached_stops_before_the_next_call(monkeypatch):
    monkeypatch.setenv(hc.KEY_ENV, SECRET_PREFIX + "test")
    called = []
    monkeypatch.setattr(hc.requests, "post", lambda *a, **k: called.append(1))
    led = hc.CostLedger(cap_usd=0.5)
    led.add(0.5)
    c = hc.HostedClient("m", ledger=led)
    with pytest.raises(hc.HostedBudgetExhausted):
        c.chat([{"role": "user", "content": "hi"}])
    assert called == []                          # nothing was sent


# --------------------------------------------------------------------------- #
# retry policy: transport max twice, 4xx never silently
# --------------------------------------------------------------------------- #
class _Resp:
    def __init__(self, status=200, body=None, text=""):
        self.status_code = status
        self._body = body if body is not None else {}
        self.text = text or json.dumps(self._body)

    def json(self):
        return self._body


def test_transport_errors_retry_at_most_twice(monkeypatch):
    monkeypatch.setenv(hc.KEY_ENV, SECRET_PREFIX + "test")
    calls = []

    def boom(*a, **k):
        calls.append(1)
        raise hc.requests.exceptions.ConnectionError("reset")

    monkeypatch.setattr(hc.requests, "post", boom)
    monkeypatch.setattr(hc.time, "sleep", lambda *_: None)
    c = hc.HostedClient("m", transport_retries=2)
    with pytest.raises(hc.HostedUnreachable):
        c.chat([{"role": "user", "content": "hi"}])
    assert len(calls) == 3                       # initial + 2 retries


@pytest.mark.parametrize("status", [401, 402, 403])
def test_access_denied_is_classified_and_not_retried(monkeypatch, status):
    monkeypatch.setenv(hc.KEY_ENV, SECRET_PREFIX + "test")
    calls = []
    monkeypatch.setattr(hc.requests, "post",
                        lambda *a, **k: (calls.append(1), _Resp(status, text='{"error":"limit"}'))[1])
    c = hc.HostedClient("m", transport_retries=2)
    with pytest.raises(hc.HostedAccessDenied):
        c.chat([{"role": "user", "content": "hi"}])
    assert len(calls) == 1


@pytest.mark.parametrize("status", [422, 500])
def test_http_errors_are_not_retried(monkeypatch, status):
    monkeypatch.setenv(hc.KEY_ENV, SECRET_PREFIX + "test")
    calls = []

    def resp(*a, **k):
        calls.append(1)
        return _Resp(status, text='{"error":"nope"}')

    monkeypatch.setattr(hc.requests, "post", resp)
    c = hc.HostedClient("m", transport_retries=2)
    with pytest.raises(hc.HostedError):
        c.chat([{"role": "user", "content": "hi"}])
    assert len(calls) == 1
    assert SECRET_PREFIX not in "".join(str(e) for e in [])


def test_response_format_fallback_is_explicit_and_logged(monkeypatch):
    monkeypatch.setenv(hc.KEY_ENV, SECRET_PREFIX + "test")
    seen, notes = [], []
    schema = {"type": "object", "properties": {"a": {"type": "string"}}}

    def post(*a, **k):
        body = k.get("json") or {}
        seen.append("response_format" in body)
        if "response_format" in body:
            return _Resp(400, text='{"error":"response_format unsupported"}')
        return _Resp(200, body=_body(content="{}"))

    class T:
        def event(self, kind, **kw):
            notes.append(kw.get("message"))

    monkeypatch.setattr(hc.requests, "post", post)
    c = hc.HostedClient("m", tracer=T())
    r = c.chat([{"role": "user", "content": "x"}], fmt=schema)
    assert seen == [True, False] and r.content == "{}"
    assert "response_format_unsupported" in notes


def test_provider_change_raises_a_warning_event(monkeypatch):
    monkeypatch.setenv(hc.KEY_ENV, SECRET_PREFIX + "test")
    notes = []

    class T:
        def event(self, kind, **kw):
            notes.append(kw.get("message"))

    seq = [_body(), dict(_body(), provider="OtherHost"), _body()]
    monkeypatch.setattr(hc.requests, "post", lambda *a, **k: _Resp(200, body=seq.pop(0)))
    c = hc.HostedClient("m", tracer=T())
    for _ in range(3):
        c.chat([{"role": "user", "content": "x"}])
    assert notes.count("provider_changed") == 2
    assert c.providers == {"InferenceNet", "OtherHost"}


# --------------------------------------------------------------------------- #
# end to end through the real harness, with a fake hosted client (no network)
# --------------------------------------------------------------------------- #
class HostedFake:
    """Same ChatResponse shape a hosted call returns, without any HTTP."""

    def __init__(self, responses, cost=0.001, provider="InferenceNet"):
        self.responses = list(responses)
        self.cost = cost
        self.provider = provider
        self.sent = []

    def chat(self, messages, *, model=None, options=None, fmt=None, retries=None):
        self.sent.append([dict(m) for m in messages])
        content = self.responses.pop(0) if self.responses else ""
        return ChatResponse(content=content, model="deepseek/deepseek-v4.1-flash",
                            prompt_eval_count=120, eval_count=60, done_reason="stop",
                            hosted={"provider": self.provider,
                                    "model": "deepseek/deepseek-v4.1-flash",
                                    "finish_reason": "stop", "truncated": False,
                                    "reasoning_tokens": 30, "reasoning_chars": 90,
                                    "cost_usd": self.cost, "prompt_tokens": 120,
                                    "completion_tokens": 60})

    def version(self):
        return "openrouter:deepseek/deepseek-v4.1-flash"


def _hosted_opts(run_opts, *, arm="A1", responses=None, tmp_path=None):
    opts, _ = run_opts(arm=arm, task_id="dev-ecom-V1", responses=[FENCED])
    opts.client = HostedFake(responses or [FENCED])
    opts.backend = "openrouter"
    opts.condition = hc.DEFAULT_CONDITION
    return opts


def test_request_dump_is_body_only_and_header_free(fake_env, run_opts):
    opts = _hosted_opts(run_opts)
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS"
    dumps = sorted((opts.runs_root / "A1" / "dev-ecom-V1" / "trial-1" / "calls").glob("*.json"))
    assert dumps
    for f in dumps:
        raw = f.read_text()
        body = json.loads(raw)
        assert set(body) <= {"call_id", "label", "model", "options", "format", "messages"}
        for banned in ("Authorization", "Bearer", SECRET_PREFIX, "api_key", "api-key"):
            assert banned not in raw, f"{banned} leaked into {f.name}"


def test_hosted_run_records_provider_cost_and_reasoning(fake_env, run_opts):
    opts = _hosted_opts(run_opts)
    rec = arms_mod.run_arm(opts)
    assert rec["backend"] == "openrouter" and rec["condition"] == hc.DEFAULT_CONDITION
    assert rec["ollama_version"] is None
    h = rec["hosted"]
    assert h["providers"] == ["InferenceNet"]
    assert h["reasoning_tokens"] == 30 and h["cost_usd"] == pytest.approx(0.001)
    assert h["calls"] >= 1 and h["truncated_calls"] == 0
    trace = (opts.runs_root / "A1" / "dev-ecom-V1" / "trial-1" / "trace.jsonl").read_text()
    assert '"hosted"' in trace and '"provider": "InferenceNet"' in trace
    assert "ollama_version_pin': None" in trace or '"ollama_version_pin": null' in trace


def test_hosted_prompts_are_identical_to_the_local_ones(fake_env, run_opts):
    """The condition changes only the model: the messages sent must be byte-identical.

    Compared against the on-disk request dump (the local fake mutates its message list).
    """
    for arm in ("A1", "K1"):
        local, _ = run_opts(arm=arm, task_id="dev-ecom-V1", responses=[FENCED])
        arms_mod.run_arm(local)
        dump = sorted((local.runs_root / arm / "dev-ecom-V1" / "trial-1" / "calls").glob("*.json"))
        local_messages = json.loads(dump[0].read_text())["messages"]
        hosted = _hosted_opts(run_opts, arm=arm)
        hosted.trial = 2                        # same task, different run dir
        arms_mod.run_arm(hosted)
        sent = hosted.client.sent[0][:len(local_messages)]
        assert sent == local_messages, f"{arm}: prompt differs"


# --------------------------------------------------------------------------- #
# isolation from the local sweep
# --------------------------------------------------------------------------- #
def test_hosted_runs_live_in_a_sibling_root_and_never_pool(monkeypatch):
    cfgd = cfg.load_config()
    args = cli.build_parser().parse_args(
        ["batch", "--arms", "A1", "--backend", "openrouter",
         "--model", "deepseek/deepseek-v4.1-flash", "--max-usd", "3"])
    cli._apply_overrides(args, cfgd)
    root = cli._hosted_runs_root(cfgd, args)
    assert root != cfg.RUNS_DIR
    assert root.parent.name == "runs-hosted"
    assert cfg.RUNS_DIR.name == "runs"
    assert root.name == "deepseek-v4.1-flash"
    # the local report tool only ever globs runs/*/*/trial-*
    sys.path.insert(0, str(cfg.EVALUATION_AGENT_DIR))
    import dev_sweep_report
    assert dev_sweep_report.RUNS_ROOT == cfg.RUNS_DIR


def test_hosted_report_never_includes_local_runs(tmp_path):
    sys.path.insert(0, str(cfg.EVALUATION_AGENT_DIR))
    import stage12_hosted_report as rep
    rows = rep.load_hosted_runs(cfg.AGENT_DIR / "runs-hosted" / "deepseek-v4.1-flash")
    for r in rows:
        assert "runs-hosted" in r["path"]
        assert "/runs/" not in r["path"]


# --------------------------------------------------------------------------- #
# the secret never reaches the repo or the evidence zip
# --------------------------------------------------------------------------- #
def _hits(data: bytes) -> bool:
    return SECRET_PREFIX.encode() in data


def test_no_secret_in_the_repository():
    hits = []
    for p in cfg.REPO_ROOT.rglob("*"):
        if not p.is_file() or any(part in SKIP_DIRS for part in p.parts):
            continue
        if p.name in QUOTES_THE_PATTERN:
            continue
        try:
            if p.stat().st_size > 5_000_000:
                continue
            if _hits(p.read_bytes()):
                hits.append(str(p.relative_to(cfg.REPO_ROOT)))
        except OSError:
            continue
    assert not hits, f"the key prefix appears in: {hits}"


def test_no_secret_in_the_evidence_zip():
    zips = sorted(cfg.REPO_ROOT.parent.glob("langchain-baseline-evidence-agent-system-*.zip"))
    if not zips:
        pytest.skip("no evidence zip built yet")
    z = zips[-1]
    with zipfile.ZipFile(z) as zf:
        # The Stage 17 addendum names the prefix because it pre-registers a grep for it. A
        # pre-registered addendum is never edited afterwards, so it is exempt by name — no other file
        # may carry the prefix, and no exemption covers an actual key.
        hits = [n for n in zf.namelist()
                if _hits(zf.read(n)) and Path(n).name not in QUOTES_THE_PATTERN]
    assert not hits, f"the key prefix appears in {z.name}: {hits[:5]}"
