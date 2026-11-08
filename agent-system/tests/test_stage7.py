"""Stage 7: playbooks v1, stage prompts v1, simplified protocol, disabled tools."""

import json

from daedalus_agent import arms as arms_mod
from daedalus_agent import config as cfg
from daedalus_agent import context as context_mod
from daedalus_agent import protocol
from tests.test_integration_fake import PLAN_JSON, FINISH, run_dir_of, events_of


# --------------------------------------------------------------------------- #
# config / protocol generation
# --------------------------------------------------------------------------- #
def test_tools_enabled_default_excludes_edit_file():
    c = cfg.load_config()
    enabled = list(c["tools_enabled"])
    assert "write_file" in enabled and "check" in enabled and "finish" in enabled
    assert "edit_file" not in enabled
    assert c.get("use_brief") is False


def test_protocol_text_excludes_disabled_tools():
    txt = protocol.protocol_text(["write_file", "check", "finish"])
    assert "ACTION: write_file" in txt and "ACTION: check" in txt and "ACTION: finish" in txt
    assert "edit_file" not in txt and "read_file" not in txt and "run_smoke" not in txt
    assert "edit_file" in protocol.protocol_text()  # full list still has it


def test_code_prompt_uses_enabled_tools():
    prompt = arms_mod.code_stage_prompt(["write_file", "check", "finish"])
    assert "edit_file" not in prompt
    assert "[protocol block generated from tools_enabled]" not in prompt
    assert "ACTION: write_file" in prompt


# --------------------------------------------------------------------------- #
# disabled tool + edit redirect in the loop
# --------------------------------------------------------------------------- #
REDIRECT_TURN = (
    "ACTION: edit_file\nPATH: src/App.jsx\n<<<OLD\n"
    "export default function App(){ return null }\nOLD>>>\n\n"
    "ACTION: write_file\nPATH: src/data.js\n<<<BODY\nexport const x = 1\nBODY>>>\n\n"
    "ACTION: check")


def test_edit_redirect_not_a_format_strike(fake_env, run_opts):
    opts, model = run_opts(responses=[PLAN_JSON, REDIRECT_TURN, FINISH])
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS"
    evs = events_of(opts)
    assert any(e["type"] == "edit_redirect" for e in evs)
    assert not any(e["type"] == "format_retry" for e in evs)
    # the redirect message reached the model
    code_reqs = sorted((run_dir_of(opts) / "calls").glob("000*-code-request.json"))
    blob = "\n".join(p.read_text() for p in code_reqs)
    assert "Use write_file with the whole file instead" in blob


def test_disabled_edit_file_returns_tool_disabled(fake_env, run_opts):
    turn = ("ACTION: edit_file\nPATH: src/App.jsx\n<<<OLD\nexport default function App(){ "
            "return null }\nOLD>>>\n<<<NEW\nexport default function App(){ return 1 }\nNEW>>>")
    opts, model = run_opts(responses=[PLAN_JSON, turn, FINISH])
    arms_mod.run_arm(opts)
    evs = events_of(opts)
    refusals = [e for e in evs if e["type"] == "guard_refusal"]
    assert any(e["reason_code"] == "tool_disabled" for e in refusals)
    assert not any(e["type"] == "edit_redirect" for e in evs)  # complete edit, not a redirect


# --------------------------------------------------------------------------- #
# playbooks v1
# --------------------------------------------------------------------------- #
def test_playbooks_are_v1_and_not_placeholders():
    for name in cfg.PLAYBOOK_NAMES:
        fm, body = cfg.split_frontmatter(cfg.read_playbook(name))
        assert fm.get("version") == "v1", name
        assert int(fm.get("tokens_estimate", 0)) > 0, name
        assert not cfg.playbook_is_placeholder(name), name
        assert body.strip()


def test_playbooks_block_is_one_block():
    block = context_mod.playbooks_block(["site-ecommerce", "design-layout"])
    assert block.startswith("PLAYBOOKS")
    assert block.count("PLAYBOOKS") == 1
    assert "Site type: e-commerce" in block


def test_palette_parser_all_six_presets():
    pal = cfg.load_palettes()
    assert set(pal) == set(cfg.PALETTE_NAMES)
    for decls in pal.values():
        assert set(decls) >= {"--bg", "--surface", "--text", "--muted", "--border", "--primary"}


# --------------------------------------------------------------------------- #
# Stage-7 tasks
# --------------------------------------------------------------------------- #
def test_stage7_dev_tasks_final():
    for tid in ("dev-portfolio-1", "dev-landing-1"):
        t = cfg.load_task(tid)
        assert t.set == "dev" and t.get("status") == "FINAL"
        # same p3 output-format section the e-commerce tasks use
        assert "// filepath: src/App.jsx" in t["prompt"]
        assert "fresh Vite + React project already exists" in t["prompt"]


# --------------------------------------------------------------------------- #
# contrast check
# --------------------------------------------------------------------------- #
def test_contrast_ratio_known_values():
    from evaluation_agent import contrast_check as cc
    assert abs(cc.contrast_ratio("#FFFFFF", "#000000") - 21.0) < 0.1
    assert abs(cc.contrast_ratio("#FFFFFF", "#FFFFFF") - 1.0) < 1e-6


def test_contrast_check_all_presets_report():
    from evaluation_agent import contrast_check as cc
    results = cc.run()
    assert len(results) == len(cfg.PALETTE_NAMES)
    for r in results:
        assert set(r["checks"]) == {"a_white_on_primary", "b_text_on_bg",
                                    "c_text_on_surface", "d_muted_on_bg"}
        assert isinstance(r["pass"], bool)
