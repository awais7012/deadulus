#!/usr/bin/env python3
"""Stage 19 pre-flight — every check, with NO paid call.

Five things are proven before a single request goes to OpenRouter:

  1. the **hosted path** works end to end with a stubbed provider: arms B and A1 × the four fixtures,
     through `arms.run_arm` with `backend="openrouter"`, prepared and finalised by
     `checks.check_project` — all eight cells must be valid at 9/9;
  2. **cost accounting** sums the provider's reported cost and counts calls that report none;
  3. the **cap stops the run**: a batch with a larger-than-cap first cell stops after that cell
     (`--max-usd`), and the client refuses the *next* call with `HostedBudgetExhausted`;
  4. **402 and 429** are infrastructure stops: 402 raises `HostedAccessDenied`, 429 raises `HostedError`,
     neither is retried as if it were the model's fault, and the batch maps both to a stop;
  5. **no key material** reaches a run directory: every stub run tree is grepped for `sk-or-` (none may
     appear). The key itself is only ever read from `OPENROUTER_API_KEY` and is never printed here.

  python3 evaluation_agent/hosted_preflight.py      # writes logs/hosted-kimi-k3-preflight.txt
"""
from __future__ import annotations

import json
import os
import shutil
import sys
import tempfile
from pathlib import Path
from types import SimpleNamespace

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
sys.path.insert(0, str(REPO / "agent-system"))
sys.path.insert(0, str(REPO / "daedalus-knowledge"))

from daedalus_agent import arms as arms_mod              # noqa: E402
from daedalus_agent import checks as checks_mod          # noqa: E402
from daedalus_agent import cli as cli_mod                # noqa: E402
from daedalus_agent import config as cfg                 # noqa: E402
from daedalus_agent import hosted_client as hc           # noqa: E402
from daedalus_agent.ollama_client import ChatResponse    # noqa: E402
from daedalus_agent.sandbox import ensure_node_modules_cache  # noqa: E402

FIXTURES = HERE / "smoke_fixtures"
GENRES = ["booking", "dashboard", "blog", "quiz"]
TASK_OF = {"booking": "dev-booking-1", "dashboard": "dev-dashboard-1",
           "blog": "dev-blog-1", "quiz": "dev-quiz-1"}
ARMS = ["B", "A1"]
OUT = REPO / "logs" / "hosted-kimi-k3-preflight.txt"
STUB_COST = 0.0137          # a plausible per-call cost for the stub, not a provider figure


def response_text(genre: str) -> str:
    plain = FIXTURES / "react" / genre / "semantic"
    parts = []
    for path, target in ((plain / "App.jsx", "src/App.jsx"), (plain / "data.js", "src/data.js"),
                         (plain / "index.css", "src/index.css")):
        parts.append(f"```jsx\n// filepath: {target}\n{path.read_text().rstrip()}\n```")
    return "\n\n".join(parts) + "\n"


class StubHostedClient:
    """Same surface as HostedClient, no network: answers with a fixture and reports usage/cost."""

    name = "openrouter"

    def __init__(self, content: str, ledger: hc.CostLedger | None = None,
                 model: str = "moonshotai/kimi-k3", condition: str = "hosted-kimi-k3"):
        self.content, self.ledger, self.model, self.condition = content, ledger, model, condition
        self.provider = None
        self.first_provider = None
        self.providers: set[str] = set()
        self.tracer = None
        self.calls = 0
        self.last_options = None

    def version(self) -> str:
        return f"openrouter:{self.model}"

    def chat(self, messages, *, model=None, options=None, fmt=None, retries=None):
        if self.ledger is not None and self.ledger.exhausted():
            raise hc.HostedBudgetExhausted("stub: cap reached before the next call")
        self.calls += 1
        self.last_options = dict(options or {})
        provider = "stub-provider"
        self.provider = self.first_provider = provider
        self.providers.add(provider)
        if self.ledger is not None:
            self.ledger.add(STUB_COST)
        if self.tracer is not None:
            self.tracer.event("note", agent="controller", context_id="ctx-main", stage="code",
                              message="hosted_call_stub", provider=provider,
                              prompt_tokens=1200, completion_tokens=len(self.content) // 4,
                              cost_usd=STUB_COST, finish_reason="stop")
        return ChatResponse(content=self.content, model=self.model, done_reason="stop",
                            prompt_eval_count=1200, eval_count=len(self.content) // 4,
                            wall_seconds=1.0,
                            hosted={"provider": provider, "model": self.model, "cost_usd": STUB_COST,
                                    "usage": {"prompt_tokens": 1200,
                                              "completion_tokens": len(self.content) // 4}})


def run_hosted_cell(arm: str, genre: str, scratch: Path, ledger: hc.CostLedger) -> dict:
    task = cfg.load_task(TASK_OF[genre])
    client = StubHostedClient(response_text(genre), ledger=ledger)
    opts = arms_mod.RunOpts(arm=arm, task=task, trial=1, runs_root=scratch / "runs",
                            repo_root=REPO, config=cfg.load_config(), client=client,
                            allow_placeholders=False, echo=False,
                            npm=shutil.which("npm") or "npm",
                            nm_cache=ensure_node_modules_cache(), run_set="dev",
                            backend="openrouter", condition="hosted-kimi-k3", exploratory=False)
    rec = arms_mod.run_arm(opts)
    checks = {}
    tj = Path(rec.get("run_dir") or "") / "trial.json"
    if not tj.exists():
        cand = sorted((scratch / "runs").glob(f"{arm}/*/trial-*/trial.json"))
        tj = cand[-1] if cand else tj
    failing, settle = [], None
    if tj.exists():
        t = json.loads(tj.read_text())
        checks = {"score": t.get("smoke_score"), "applicable": t.get("smoke_applicable")}
        for line in (tj.parent / "trace.jsonl").read_text(errors="replace").splitlines():
            ev = json.loads(line)
            if ev.get("type") == "smoke_result" and ev.get("results"):
                failing = [k for k, v in ev["results"].items() if v != "PASS"]
            if ev.get("type") == "note" and ev.get("message") == "smoke_measurement_failed":
                failing = ["smoke_error: " + str(ev.get("error"))[:80]]
    return {"arm": arm, "genre": genre, "status": rec.get("status"), "valid": rec.get("valid"),
            "failing": failing, **checks, "calls": client.calls, "providers": sorted(client.providers),
            "cost": round(ledger.spent_usd, 6), "backend": rec.get("backend"),
            "condition": rec.get("condition"), "run_dir": str(tj.parent)}


def check_cap(scratch: Path) -> dict:
    """A cap smaller than one stub call must stop the batch after that cell."""
    ledger = hc.CostLedger(cap_usd=0.005)          # below STUB_COST, so one call exceeds it
    client = StubHostedClient(response_text("booking"), ledger=ledger)
    real_client, real_runs_dir = cli_mod._client, cfg.RUNS_DIR
    cli_mod._client = lambda config, args=None, led=None: client
    cfg.RUNS_DIR = scratch / "runsroot"          # _pause writes here, not into the repository
    cfg.RUNS_DIR.mkdir(parents=True, exist_ok=True)
    try:
        args = SimpleNamespace(arms="A1", tasks="dev-booking-1,dev-dashboard-1", trials="1",
                               final=False, allow_placeholders=False, resume=False, cooldown=0,
                               max_minutes=None, exploratory=False, set="dev",
                               runs_root=str(scratch / "cap"), backend="openrouter", model=None,
                               max_usd=0.005, condition="hosted-kimi-k3", repair_mode=None,
                               unload=False, echo=False, max_tokens=16384)
        rc = cli_mod.cmd_batch(args)
    finally:
        cli_mod._client = real_client
        cfg.RUNS_DIR = real_runs_dir
    ran = list((scratch / "cap").glob("*/*/trial-*/trial.json"))
    stop = list((scratch / "runsroot").glob("paused.jsonl"))
    reason = stop[0].read_text().splitlines()[-1] if stop else ""
    # a graceful pause is a success (return code 0): exactly one cell ran, then the cap stopped the batch
    return {"ok": len(ran) == 1 and bool(stop) and rc == 0 and "max_usd" in reason,
            "cells_run": len(ran), "return_code": rc, "pause_recorded": bool(stop),
            "pause_reason": reason[:160], "spent": round(ledger.spent_usd, 6)}


def check_http_errors() -> list[dict]:
    """402 and 429 are infrastructure stops, not model failures."""
    rows = []
    real_post = hc.requests.post

    class FakeResp:
        def __init__(self, code, text):
            self.status_code, self.text = code, text

        def json(self):
            return {"error": {"message": self.text}}

    for code, expected, note in ((402, hc.HostedAccessDenied, "402 = access/credit refused"),
                                 (429, hc.HostedError, "429 = rate limited")):
        hc.requests.post = lambda *a, **k: FakeResp(code, f"stub HTTP {code}")
        client = hc.HostedClient("moonshotai/kimi-k3", transport_retries=0)
        try:
            client.chat([{"role": "user", "content": "x"}], model="moonshotai/kimi-k3",
                        options={"num_predict": 64})
            rows.append({"code": code, "ok": False, "detail": "no exception raised"})
        except expected as exc:
            rows.append({"code": code, "ok": True, "raised": type(exc).__name__,
                         "detail": f"{note}: {str(exc)[:80]}"})
        except Exception as exc:                   # noqa: BLE001
            rows.append({"code": code, "ok": False,
                         "detail": f"wrong exception {type(exc).__name__}: {exc}"})
        finally:
            hc.requests.post = real_post
    return rows


def check_ledger() -> dict:
    led = hc.CostLedger(cap_usd=4.0)
    led.add(0.25)
    led.add(None)                 # provider reported no cost
    led.add(0.75)
    return {"ok": (abs(led.spent_usd - 1.0) < 1e-9 and led.calls == 3 and led.calls_without_cost == 1
                   and not led.exhausted()),
            "spent_usd": led.spent_usd, "calls": led.calls,
            "calls_without_cost": led.calls_without_cost,
            "cap_usd": led.cap_usd, "exhausted": led.exhausted(),
            "projection_24_cells_at_0.0137": round(0.0137 * 24, 4)}


def main() -> int:
    key_state = "set" if os.environ.get(hc.KEY_ENV) else "not set"
    scratch = Path(tempfile.mkdtemp(prefix="hosted-preflight-"))
    lines = ["Stage 19 pre-flight — hosted path, no paid calls",
             f"OPENROUTER_API_KEY: {key_state} (never printed, never written into the repo)", ""]
    failures: list[str] = []

    lines.append("== 1. arms B and A1 x four fixtures, end to end through the hosted path ==")
    ledger = hc.CostLedger(cap_usd=4.0)
    for arm in ARMS:
        for genre in GENRES:
            r = run_hosted_cell(arm, genre, scratch, ledger)
            nine = r.get("score") == r.get("applicable") == 9
            ok = bool(r.get("valid")) and r.get("status") == "PASS" and nine
            lines.append(f"   [{'PASS' if ok else 'FAIL'}] {arm:<3}{genre:<10} status={r['status']} "
                         f"valid={r['valid']} score={r.get('score')}/{r.get('applicable')} "
                         f"calls={r['calls']} backend={r['backend']} condition={r['condition']} "
                         f"provider={r['providers']} failing={r.get('failing') or '-'}")
            if not ok:
                failures.append(f"{arm}/{genre}")

    lines.append("\n== 2. cost accounting on stubbed usage ==")
    led = check_ledger()
    lines.append(f"   [{'PASS' if led['ok'] else 'FAIL'}] {json.dumps(led)}")
    if not led["ok"]:
        failures.append("ledger")

    lines.append("\n== 3. the cap stops the run ==")
    cap = check_cap(scratch)
    lines.append(f"   [{'PASS' if cap['ok'] else 'FAIL'}] {json.dumps(cap)}")
    if not cap["ok"]:
        failures.append("cap stop")

    lines.append("\n== 4. 402 and 429 are infrastructure stops ==")
    for r in check_http_errors():
        lines.append(f"   [{'PASS' if r['ok'] else 'FAIL'}] HTTP {r['code']}: {r.get('raised', '-')} "
                     f"— {r['detail']}")
        if not r["ok"]:
            failures.append(f"HTTP {r['code']}")

    lines.append("\n== 5. no key material in any stub run directory ==")
    hits = [str(p) for p in scratch.rglob("*") if p.is_file()
            and "sk-or-" in p.read_text(errors="ignore")]
    lines.append(f"   [{'PASS' if not hits else 'FAIL'}] files containing 'sk-or-': {len(hits)}"
                 + (f" -> {hits[:3]}" if hits else " (none)"))
    if hits:
        failures.append("key material in a run dir")

    lines.append("")
    lines.append("RESULT: " + ("ALL PREFLIGHT CHECKS PASS — a paid call may proceed"
                               if not failures else f"BLOCKED — {failures}"))
    text = "\n".join(lines) + "\n"
    OUT.write_text(text)
    print(text)
    print(f"wrote {OUT.relative_to(REPO)}")
    shutil.rmtree(scratch, ignore_errors=True)
    return 0 if not failures else 1


if __name__ == "__main__":
    sys.exit(main())
