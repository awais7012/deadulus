import os
from pathlib import Path

import pytest

from daedalus_agent import config as cfg
from daedalus_agent import sandbox as sandbox_mod
from daedalus_agent.protocol import Action
from daedalus_agent.tools import Toolbox
from daedalus_agent.trace import Tracer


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


def write(box, path, body):
    return box.execute(Action(type="write_file", path=path, body=body))


def test_write_file_ok(tb):
    box, sb, _ = tb
    out = write(box, "src/data.js", "export const items = [1,2,3]\n")
    assert out.ok
    assert (sb.project_dir / "src" / "data.js").read_text().startswith("export const items")


def test_write_file_rejects_traversal(tb):
    box, sb, _ = tb
    for bad in ["../evil.js", "src/../../evil.js", "/etc/passwd", "src/../x.js",
                "C:/x.js", "src/\u2025/x.js"]:
        out = write(box, bad, "x")
        assert not out.ok, bad
        assert not (sb.project_dir.parent / "evil.js").exists()


def test_write_file_rejects_unicode_and_illegal_chars(tb):
    box, sb, _ = tb
    for bad in ["src/caf\u00e9.js", "src/a b.js", "src/x\u2044y.js"]:
        out = write(box, bad, "x")
        assert not out.ok, bad


def test_write_file_rejects_protected(tb):
    box, sb, _ = tb
    out = write(box, "src/main.jsx", "x")
    assert not out.ok and out.reason_code == "protected_file"
    for outside in ("index.html", "package.json"):
        out = write(box, outside, "x")
        assert not out.ok and out.reason_code in ("protected_file", "outside_src"), outside


def test_write_file_rejects_bad_extension(tb):
    box, sb, _ = tb
    out = write(box, "src/notes.txt", "hello")
    assert not out.ok and out.reason_code == "bad_extension"


def test_write_file_rejects_too_large(tb):
    box, sb, _ = tb
    box.tools_cfg["max_file_bytes"] = 100
    out = write(box, "src/big.js", "x" * 200)
    assert not out.ok and out.reason_code == "too_large"


def test_write_file_rejects_too_many_files(tb):
    box, sb, _ = tb
    box.tools_cfg["max_files"] = 5   # template already has 3 files under src/
    assert write(box, "src/a.js", "1").ok
    assert write(box, "src/b.js", "2").ok
    out = write(box, "src/c.js", "3")
    assert not out.ok and out.reason_code == "too_many_files"


def test_write_file_syntax_error_not_written(tb):
    box, sb, _ = tb
    out = write(box, "src/data.json", "{ not valid json ,,, }")
    assert not out.ok and out.reason_code == "syntax_error"
    assert not (sb.project_dir / "src" / "data.json").exists()


def test_write_file_symlink_component_rejected(tb):
    box, sb, _ = tb
    link = sb.project_dir / "src" / "linked.js"
    target = sb.project_dir / "outside.js"
    target.write_text("x")
    os.symlink(target, link)
    out = write(box, "src/linked.js", "x")
    assert not out.ok and out.reason_code == "symlink"


def test_edit_file_requires_single_match(tb):
    box, sb, _ = tb
    write(box, "src/a.js", "const x = 1;\nconst y = x + x;\n")
    assert box.execute(Action(type="edit_file", path="src/a.js", old="nope", new="z")).reason_code == "no_exact_match"
    assert box.execute(Action(type="edit_file", path="src/a.js", old="x", new="z")).reason_code == "ambiguous_match"
    ok = box.execute(Action(type="edit_file", path="src/a.js", old="const x = 1;", new="const x = 10;"))
    assert ok.ok
    assert "const x = 10;" in (sb.project_dir / "src" / "a.js").read_text()


def test_edit_file_missing_file(tb):
    box, sb, _ = tb
    out = box.execute(Action(type="edit_file", path="src/nope.js", old="a", new="b"))
    assert not out.ok and out.reason_code == "file_not_found"


def test_edit_file_no_match_includes_closest_lines(tb):
    box, sb, _ = tb
    write(box, "src/a.js", "\n".join(f"const v{i} = {i};" for i in range(1, 21)))
    out = box.execute(Action(type="edit_file", path="src/a.js",
                             old="const v7 = 999;\nconst v8 = 888;", new="x"))
    assert not out.ok and out.reason_code == "no_exact_match"
    assert "Closest lines" in out.detail
    # line numbers are shown and point at the real region (v7 is on line 7)
    assert "7: const v7 = 7;" in out.detail
    assert "write_file" in out.detail  # the under-150-lines hint


def test_disabled_tool_returns_tool_disabled(tb_default_tools):
    box, sb, _ = tb_default_tools
    out = box.execute(Action(type="edit_file", path="src/App.jsx", old="x", new="y"))
    assert not out.ok and out.reason_code == "tool_disabled"
    assert "edit_file" in out.summary and "write_file" in out.summary


def test_read_file_numbers_display_only(tb):
    box, sb, _ = tb
    write(box, "src/a.js", "alpha\nbeta\ngamma\n")
    out = box.execute(Action(type="read_file", path="src/a.js", start=1, end=3))
    assert out.payload["text"].splitlines()[0] == "1: alpha"
    # the numbered text is never written back into the file
    assert (sb.project_dir / "src" / "a.js").read_text() == "alpha\nbeta\ngamma\n"


def test_read_file_range_and_cap(tb):
    box, sb, _ = tb
    write(box, "src/a.js", "\n".join(f"line{i}" for i in range(1, 201)))
    ok = box.execute(Action(type="read_file", path="src/a.js", start=1, end=10))
    assert ok.ok and ok.payload["text"].startswith("1: line1")
    too = box.execute(Action(type="read_file", path="src/a.js", start=1, end=200))
    assert not too.ok and too.reason_code == "read_too_long"


def test_list_files(tb):
    box, sb, _ = tb
    out = box.execute(Action(type="list_files"))
    assert out.ok and any(f["path"] == "src/App.jsx" for f in out.payload["files"])


def test_get_playbook_unknown_lists_names_and_budget(tb):
    box, sb, _ = tb
    bad = box.execute(Action(type="get_playbook", name="nope"))
    assert not bad.ok and "design-responsive" in bad.summary
    for _ in range(3):
        assert box.execute(Action(type="get_playbook", name="design-responsive")).ok
    r = box.execute(Action(type="get_playbook", name="design-responsive"))
    assert not r.ok and r.reason_code == "playbook_budget"


def test_finish_refused_until_check_passes_and_clean(tb, monkeypatch):
    box, sb, _ = tb
    # no check yet
    assert box.execute(Action(type="finish", summary="x")).reason_code == "finish_refused_no_check"
    # passing check
    assert box.check().ok
    assert not box.dirty
    assert box.execute(Action(type="finish", summary="done")).ok
    # now dirty again
    write(box, "src/z.js", "export default 1\n")
    assert box.dirty
    assert box.execute(Action(type="finish", summary="done")).reason_code == "finish_refused_dirty"


def test_run_smoke_requires_build(tb):
    box, sb, _ = tb
    out = box.execute(Action(type="run_smoke"))
    assert not out.ok and out.reason_code == "no_build"


def test_refusals_logged_as_guard_refusal(tb):
    from daedalus_agent.trace import read_events
    box, sb, tracer = tb
    write(box, "src/main.jsx", "x")
    events = read_events(sb.project_dir.parent / "run" / "trace.jsonl")
    refusals = [e for e in events if e["type"] == "guard_refusal"]
    assert any(e["reason_code"] == "protected_file" for e in refusals)
