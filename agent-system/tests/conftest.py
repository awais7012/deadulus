import sys
import shutil
from pathlib import Path

import pytest

AGENT_DIR = Path(__file__).resolve().parent.parent          # agent-system
REPO_ROOT = AGENT_DIR.parent                                # langchain-baseline
for p in (str(AGENT_DIR), str(REPO_ROOT)):
    if p not in sys.path:
        sys.path.insert(0, p)

from daedalus_agent import checks, config as cfg  # noqa: E402
from daedalus_agent import sandbox as sandbox_mod  # noqa: E402
from daedalus_agent.ollama_client import ChatResponse  # noqa: E402
from daedalus_agent.tools import Toolbox  # noqa: E402
from daedalus_agent.trace import Tracer  # noqa: E402


class FakeModel:
    """A scripted model: pops one canned response per call. Matches OllamaClient.chat.

    A response may be a plain string (done_reason="stop") or a dict with keys
    content / done_reason.
    """

    def __init__(self, responses, version="0.40.15"):
        self.responses = list(responses)
        self.calls = 0
        self.version_str = version
        self.sent = []

    def version(self):
        return self.version_str

    def chat(self, messages, *, model, options=None, fmt=None, retries=None, **kw):
        self.calls += 1
        self.sent.append(messages)
        item = self.responses.pop(0) if self.responses else ""
        if isinstance(item, dict):
            content = item.get("content", "")
            done = item.get("done_reason", "stop")
        else:
            content, done = item, "stop"
        return ChatResponse(content=content, model=model, prompt_eval_count=100,
                            eval_count=50, eval_duration_ns=10 ** 6, load_duration_ns=10 ** 5,
                            total_duration_ns=2 * 10 ** 6, done_reason=done, wall_seconds=0.01)


def make_fake_template(root: Path) -> Path:
    t = root / "template"
    (t / "src").mkdir(parents=True, exist_ok=True)
    (t / "src" / "main.jsx").write_text("import App from './App.jsx'\nexport default App\n")
    (t / "src" / "App.jsx").write_text("export default function App(){ return null }\n")
    (t / "src" / "index.css").write_text("body { margin: 0; }\n")
    (t / "index.html").write_text("<!doctype html><html><body><div id=root></div></body></html>\n")
    (t / "package.json").write_text('{"name":"fake","private":true}\n')
    (t / "vite.config.js").write_text("export default {}\n")
    return t


@pytest.fixture
def fake_env(tmp_path, monkeypatch):
    """Patch the project lifecycle so no npm/playwright runs. Returns a dict of hooks."""
    template = make_fake_template(tmp_path)

    def fake_prepare(project, template_dir=None, *a, **k):
        shutil.copytree(str(template), str(project), dirs_exist_ok=True)

    monkeypatch.setattr(checks, "prepare_react_project", fake_prepare)
    monkeypatch.setattr(sandbox_mod, "prepare_react_project", fake_prepare)

    def fake_create(self):
        fake_prepare(self.project_dir)
        return self

    monkeypatch.setattr(sandbox_mod.Sandbox, "create", fake_create)

    state = {"check_ok": True, "check": None, "results": [], "smoke": None, "smoke_results": []}

    def _make_dist(project):
        dist = Path(project) / "dist"
        dist.mkdir(parents=True, exist_ok=True)
        (dist / "index.html").write_text("<!doctype html><html><body>fake</body></html>")

    def _next_ok():
        if state["results"]:
            return bool(state["results"].pop(0))
        return bool(state["check_ok"])

    def fake_check_project(project, *, template_dir=None, npm="npm", with_runtime=True):
        if state["check"] is not None:
            return state["check"]
        if _next_ok():
            _make_dist(project)
            return checks.CheckOutcome(ok=True, stage="ok", build_ok=True, gate_ok=True,
                                       forbidden_ok=True, runtime_ok=True)
        return checks.CheckOutcome(ok=False, stage="build", build_ok=False,
                                   errors=["error: boom (build)"])

    monkeypatch.setattr(checks, "check_project", fake_check_project)

    def fake_run_smoke(dist_dir, *, site_type="other", check_ids=None, timeout_ms=9000,
                       task_id=None):
        if state["smoke"] is not None:
            return state["smoke"]
        if state["smoke_results"]:
            return state["smoke_results"].pop(0)
        ids = (check_ids or ["S1", "S2", "S3", "S4", "S5"]) + \
              (["E-a", "E-b", "E-c"] if site_type == "ecommerce" else [])
        return {"site_type": site_type, "checks": {c: "PASS" for c in ids},
                "applicable": len(ids), "score": len(ids), "not_found": 0, "details": {}}

    monkeypatch.setattr(checks, "run_smoke", fake_run_smoke)

    def fake_check_react(project, npm="npm"):
        if _next_ok():
            _make_dist(project)
            return checks.CheckResult(ok=True, stage="ok", log_text="fake ok\n")
        return checks.CheckResult(ok=False, stage="build", log_text="fake fail\n",
                                  error_text="error: boom")

    monkeypatch.setattr(checks, "check_react", fake_check_react)
    return {"template": template, "state": state}


@pytest.fixture
def run_opts(tmp_path):
    from daedalus_agent import arms as arms_mod

    def _make(task_id="dev-ecom-V1", arm="A3", trial=1, responses=None, version="0.40.15",
              allow_placeholders=True, generation_mode="tool_loop", config_overrides=None):
        model = FakeModel(responses or [], version=version)
        config = cfg.load_config()
        # The tool-loop tests opt into the retained tool_loop path; Stage 8 tests use oneshot.
        config["generation_mode"] = generation_mode
        if config_overrides:
            config.update(config_overrides)
        opts = arms_mod.RunOpts(
            arm=arm, task=cfg.load_task(task_id), trial=trial,
            runs_root=tmp_path / "runs", repo_root=REPO_ROOT,
            config=config, client=model, allow_placeholders=allow_placeholders,
            echo=False, npm="npm", nm_cache=None)
        return opts, model
    return _make


@pytest.fixture
def tb(tmp_path, fake_env):
    project = tmp_path / "proj"
    sb = sandbox_mod.Sandbox(project, fake_env["template"], run_install=False)
    sb.create()
    tracer = Tracer(tmp_path / "run", "r", "A3", "dev-ecom-V1", 1, echo=False)
    cfgd = cfg.load_config()
    # edit_file is off by default (Stage 7); these tool tests exercise it explicitly
    box = Toolbox(sb, tracer, cfgd, site_type="ecommerce",
                  template_dir=fake_env["template"], allow_placeholder_playbooks=True,
                  tools_enabled=list(cfgd["tools_enabled"]) + ["edit_file"])
    box._tracer = tracer
    yield box, sb, tracer
    tracer.close()


@pytest.fixture
def tb_default_tools(tmp_path, fake_env):
    """A toolbox with the DEFAULT enabled tools (edit_file off)."""
    project = tmp_path / "proj2"
    sb = sandbox_mod.Sandbox(project, fake_env["template"], run_install=False)
    sb.create()
    tracer = Tracer(tmp_path / "run2", "r2", "A3", "dev-ecom-V1", 1, echo=False)
    box = Toolbox(sb, tracer, cfg.load_config(), site_type="ecommerce",
                  template_dir=fake_env["template"], allow_placeholder_playbooks=True)
    yield box, sb, tracer
    tracer.close()
