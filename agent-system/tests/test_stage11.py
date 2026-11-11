"""Stage 11: the K1 knowledge pack (config/playbooks_k1/) and arm K1."""

import json

import pytest

from daedalus_agent import arms as arms_mod
from daedalus_agent import config as cfg
from daedalus_agent.trace import read_events
from tests.test_integration_fake import FENCED

EXPECTED = ["R-assets.md", "R-imports.md", "R-safety.md", "R-state.md",
            "R-responsive.md", "R-format.md"]


# --------------------------------------------------------------------------- #
# the rulebook files
# --------------------------------------------------------------------------- #
def test_the_six_rule_files_exist_and_are_non_empty():
    assert list(cfg.K1_RULE_FILES) == EXPECTED
    for name in EXPECTED:
        p = cfg.PLAYBOOKS_K1_DIR / name
        assert p.is_file(), f"missing {p}"
        assert p.read_text().strip(), f"{name} is empty"


def test_each_rule_file_is_at_most_45_lines():
    for name in EXPECTED:
        n = len((cfg.PLAYBOOKS_K1_DIR / name).read_text().splitlines())
        assert n <= 45, f"{name} has {n} lines (limit 45)"


def test_no_placeholder_is_left_unfilled():
    for name in EXPECTED:
        text = (cfg.PLAYBOOKS_K1_DIR / name).read_text()
        assert "[[" not in text and "]]" not in text, f"{name} still has a placeholder"


def test_the_two_placeholders_were_filled_from_the_right_sources():
    imports = (cfg.PLAYBOOKS_K1_DIR / "R-imports.md").read_text()
    assert "react, react-dom" in imports
    # the exact convention the task prompt states and the frozen extractor accepts
    assert "// filepath: src/App.jsx" in (cfg.PLAYBOOKS_K1_DIR / "R-format.md").read_text()


def test_the_pack_does_not_touch_a1s_playbooks():
    """A1's playbook directory and the router config are untouched by Stage 11."""
    assert cfg.PLAYBOOKS_DIR != cfg.PLAYBOOKS_K1_DIR
    assert "playbooks_k1" not in json.dumps(cfg.load_site_types())
    for name in EXPECTED:
        assert not (cfg.PLAYBOOKS_DIR / name).exists()


def test_the_rulebook_block_carries_all_six_files():
    block = arms_mod.k1_rulebook_block()
    assert block.startswith("KNOWLEDGE PACK")
    for name in EXPECTED:
        assert f"### {name[:-3]}" in block
    assert "R-A1" in block and "R-F2" in block and "R-R3" in block


# --------------------------------------------------------------------------- #
# K1 is A1 + the pack, and nothing else
# --------------------------------------------------------------------------- #
def test_k1_arm_is_registered_on_the_baseline_path():
    assert "K1" in arms_mod.ARMS
    assert "K1" in arms_mod.BASELINE_ARMS          # measurement-only smoke, like A1
    assert "K1" not in arms_mod.ECOMMERCE_ONLY_ARMS  # runs on every site type


@pytest.mark.parametrize("task_id", ["dev-ecom-V1", "dev-portfolio-1"])
def test_k1_system_prompt_contains_the_pack_and_the_playbooks(fake_env, run_opts, task_id):
    opts, model = run_opts(arm="K1", task_id=task_id, responses=[FENCED])
    arms_mod.run_arm(opts)
    system = model.sent[0][0]["content"]
    assert model.sent[0][0]["role"] == "system"
    assert "KNOWLEDGE PACK" in system and "R-A1" in system
    assert "PLAYBOOKS" in system


def test_k1_differs_from_a1_only_by_the_pack(fake_env, run_opts):
    k1, m1 = run_opts(arm="K1", task_id="dev-ecom-V1", responses=[FENCED])
    arms_mod.run_arm(k1)
    a1, m2 = run_opts(arm="A1", task_id="dev-ecom-V1", responses=[FENCED])
    arms_mod.run_arm(a1)
    k1_system = m1.sent[0][0]["content"]
    a1_system = m2.sent[0][0]["content"]
    assert k1_system.startswith(a1_system)                  # same router + playbooks + generic
    pack = arms_mod.k1_rulebook_block()
    assert k1_system[len(a1_system):].strip() == pack.strip()
    assert "KNOWLEDGE PACK" not in a1_system


@pytest.mark.parametrize("arm", ["A1", "B", "D", "A2"])
def test_the_pack_is_never_injected_for_other_arms(fake_env, run_opts, arm):
    opts, model = run_opts(arm=arm, task_id="dev-ecom-V1", responses=[FENCED])
    arms_mod.run_arm(opts)
    for call in model.sent:
        text = "\n".join(m["content"] for m in call)
        assert "KNOWLEDGE PACK" not in text, f"{arm} received the K1 pack"
        assert "R-A1  RULE" not in text


def test_k1_records_the_rulebook_hashes_and_the_injection(fake_env, run_opts):
    opts, model = run_opts(arm="K1", task_id="dev-ecom-V1", responses=[FENCED])
    arms_mod.run_arm(opts)
    events = read_events(opts.runs_root / "K1" / "dev-ecom-V1" / "trial-1" / "trace.jsonl")
    start = [e for e in events if e["type"] == "run_start"][0]
    hashes = start["config_hashes"]["playbooks_k1"]
    assert sorted(hashes) == sorted(EXPECTED)
    for v in hashes.values():
        assert len(v) == 64
    inject = [e for e in events if e["type"] == "playbook_inject"]
    assert inject and sorted(inject[-1]["names"]) == sorted(f"K1:{n[:-3]}" for n in EXPECTED)
