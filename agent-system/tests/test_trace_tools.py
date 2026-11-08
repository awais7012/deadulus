import csv
import importlib.util
from pathlib import Path

from daedalus_agent.trace import Tracer


def _load(name):
    path = Path(__file__).resolve().parent.parent / "tools_cli" / f"{name}.py"
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _fake_run(root: Path) -> Path:
    run_dir = root / "A3" / "dev-ecom-V1" / "trial-1"
    t = Tracer(run_dir, "run-1", "A3", "dev-ecom-V1", 1, echo=False)
    t.event("run_start", model="qwen2.5-coder:7b", mechanics_only=True)
    t.event("stage_start", agent="coder", context_id="ctx-code", stage="code")
    t.event("model_call_start", agent="coder", context_id="ctx-code", stage="code", call_id="0001",
            num_predict=6144, n_messages=2)
    t.event("model_call_end", agent="coder", context_id="ctx-code", stage="code", call_id="0001",
            prompt_eval_count=100, eval_count=50, done_reason="stop", total_ms=1200)
    t.event("tool_call", agent="coder", context_id="ctx-code", stage="code", name="write_file",
            args_summary="src/a.js")
    t.event("tool_result", agent="tool", context_id="ctx-code", stage="code", name="write_file",
            ok=True, output_summary="1.0 KB")
    t.event("stage_end", agent="coder", context_id="ctx-code", stage="code", status="PASS",
            duration_ms=1200)
    t.event("run_end", status="PASS", failure_stage=None)
    t.close()
    (run_dir / "trial.json").write_text(
        '{"arm":"A3","task_id":"dev-ecom-V1","trial":1,"status":"PASS","passed":true,'
        '"failure_stage":null,"tokens":{"in":100,"out":50},"model_calls":1,"tool_actions":1,'
        '"wall_seconds":1.2,"flags":{"mechanics_only":true}}')
    return run_dir


def test_summarize_trace(tmp_path, capsys):
    run_dir = _fake_run(tmp_path)
    mod = _load("summarize_trace")
    assert mod.main([str(run_dir)]) == 0
    out = capsys.readouterr().out
    assert "per-agent" in out and "status=PASS" in out


def test_trace_to_html_is_self_contained(tmp_path):
    run_dir = _fake_run(tmp_path)
    mod = _load("trace_to_html")
    out = run_dir / "trace.html"
    assert mod.main([str(run_dir), str(out)]) == 0
    html = out.read_text()
    assert "<html" in html and "EVENTS =" in html
    assert "http://" not in html and "https://" not in html  # no CDN


def test_runs_to_csv(tmp_path):
    _fake_run(tmp_path)
    mod = _load("runs_to_csv")
    out = tmp_path / "runs.csv"
    assert mod.main([str(tmp_path), str(out)]) == 0
    rows = list(csv.DictReader(out.open()))
    assert len(rows) == 1
    assert rows[0]["arm"] == "A3" and rows[0]["status"] == "PASS"
    assert rows[0]["mechanics_only"] == "True"
