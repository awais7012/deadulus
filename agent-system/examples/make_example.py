#!/usr/bin/env python3
"""Generate a reproducible FakeModel example run under agent-system/examples/.

Runs a full A3 loop with a scripted model (no Ollama, no npm), then writes the
human-readable summary (summary.txt), the self-contained timeline (trace.html)
and the run CSV. Re-run any time to refresh the example.

  python examples/make_example.py
"""

from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

AGENT_DIR = Path(__file__).resolve().parent.parent
if str(AGENT_DIR) not in sys.path:
    sys.path.insert(0, str(AGENT_DIR))

import types  # noqa: E402

from daedalus_agent import arms as arms_mod  # noqa: E402
from daedalus_agent import checks  # noqa: E402
from daedalus_agent import config as cfg  # noqa: E402
from daedalus_agent import sandbox as sandbox_mod  # noqa: E402
from daedalus_agent.ollama_client import ChatResponse  # noqa: E402

EXAMPLE_DIR = AGENT_DIR / "examples" / "run-A3-fake"


def make_fake_model(responses):
    state = {"responses": list(responses)}

    class FakeModel:
        def version(self):
            return "0.40.15"

        def chat(self, messages, *, model, options=None, fmt=None, retries=None, **kw):
            content = state["responses"].pop(0) if state["responses"] else ""
            return ChatResponse(content=content, model=model, prompt_eval_count=120,
                                eval_count=60, eval_duration_ns=10 ** 6, load_duration_ns=10 ** 5,
                                total_duration_ns=2 * 10 ** 6, done_reason="stop",
                                wall_seconds=0.02)
    return FakeModel()


def patch(monkeypatch_like, template: Path):
    """monkeypatch_like is a tiny object with setattr; here we patch module globals."""
    def fake_prepare(project, template_dir=None, *a, **k):
        shutil.copytree(str(template), str(project), dirs_exist_ok=True)

    def fake_create(self):
        fake_prepare(self.project_dir)
        return self

    def fake_check_project(project, *, template_dir=None, npm="npm", with_runtime=True):
        dist = Path(project) / "dist"
        dist.mkdir(parents=True, exist_ok=True)
        (dist / "index.html").write_text("<!doctype html><html><body>fake</body></html>")
        return checks.CheckOutcome(ok=True, stage="ok", build_ok=True, gate_ok=True,
                                   forbidden_ok=True, runtime_ok=True)

    monkeypatch_like(checks, "prepare_react_project", fake_prepare)
    monkeypatch_like(sandbox_mod, "prepare_react_project", fake_prepare)
    monkeypatch_like(sandbox_mod.Sandbox, "create", fake_create)
    monkeypatch_like(checks, "check_project", fake_check_project)


def setattr_fn(target, name, value):
    setattr(target, name, value)


BRIEF = ("SITE_TYPE: ecommerce\nGOAL: coffee shop storefront\n"
         "MUST_HAVE:\n- 8 products\n- add to cart\n- cart panel\nSTYLE: none stated")
PLAN = {
    "site_type": "ecommerce", "title": "Coffee Shop",
    "sections": [{"id": "products", "purpose": "product grid"},
                 {"id": "cart", "purpose": "cart panel"}],
    "components": [{"name": "Card", "file": "src/Card.jsx", "purpose": "product card"}],
    "data": [{"name": "products", "fields": ["name", "price"], "example_count": 8}],
    "interactions": ["add to cart", "remove item"],
    "state": ["cart items"],
    "playbooks": ["site-ecommerce", "design-layout"], "palette": "warm-coffee",
    "files": [{"path": "src/data.js", "purpose": "data"},
              {"path": "src/App.jsx", "purpose": "app"}],
}
WRITE_AND_CHECK = (
    "ACTION: write_file\nPATH: src/data.js\n<<<BODY\n"
    "export const products = [{ id: 1, name: 'Light Roast', price: 12.0 }]\nBODY>>>\n\n"
    "ACTION: write_file\nPATH: src/App.jsx\n<<<BODY\n"
    "import { products } from './data.js'\n"
    "export default function App(){ return null }\nBODY>>>\n\n"
    "ACTION: check")
FINISH = "ACTION: finish\nSUMMARY: done"


def main():
    template = EXAMPLE_DIR.parent / "_template"
    if template.exists():
        shutil.rmtree(template)
    t = template
    (t / "src").mkdir(parents=True)
    (t / "src" / "main.jsx").write_text("import App from './App.jsx'\nexport default App\n")
    (t / "src" / "App.jsx").write_text("export default function App(){ return null }\n")
    (t / "src" / "index.css").write_text("body{}\n")
    (t / "index.html").write_text("<!doctype html><html><body></body></html>")
    (t / "package.json").write_text('{"name":"x"}')

    patch(setattr_fn, t)

    if EXAMPLE_DIR.exists():
        shutil.rmtree(EXAMPLE_DIR)
    opts = arms_mod.RunOpts(
        arm="A3", task=cfg.load_task("dev-ecom-V1"), trial=1,
        runs_root=EXAMPLE_DIR, repo_root=cfg.REPO_ROOT, config=cfg.load_config(),
        client=make_fake_model([BRIEF, json.dumps(PLAN), WRITE_AND_CHECK, FINISH]),
        allow_placeholders=True, echo=False, npm="npm", nm_cache=None)
    rec = arms_mod.run_arm(opts)
    produced = EXAMPLE_DIR / "A3" / "dev-ecom-V1" / "trial-1"
    print("run:", rec["status"], "->", produced)

    # human-readable summary
    from tools_cli.summarize_trace import main as summarize_main
    import io
    from contextlib import redirect_stdout
    buf = io.StringIO()
    with redirect_stdout(buf):
        summarize_main([str(produced)])
    (produced / "summary.txt").write_text(buf.getvalue())

    # HTML timeline
    from tools_cli.trace_to_html import build_html
    (produced / "trace.html").write_text(build_html(produced))

    # runs CSV
    from tools_cli.runs_to_csv import collect
    import csv
    rows = collect(EXAMPLE_DIR)
    with (produced / "runs.csv").open("w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0].keys()) if rows else [])
        if rows:
            w.writeheader()
            w.writerows(rows)
    print("wrote summary.txt, trace.html, runs.csv under", produced)


if __name__ == "__main__":
    main()
