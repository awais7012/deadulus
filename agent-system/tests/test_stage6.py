"""Stage 6: protocol-robustness fixes.

Covers action truncation, tolerant terminators in the loop, the tolerant brief
parser, and the baseline-compatibility options.
"""

import json

from daedalus_agent import arms as arms_mod
from daedalus_agent import config as cfg
from daedalus_agent import protocol
from daedalus_agent.stages import normalize_brief
from tests.test_integration_fake import (BRIEF, PLAN_JSON, FINISH, run_dir_of, events_of)


# --------------------------------------------------------------------------- #
# tolerant brief parser
# --------------------------------------------------------------------------- #
def test_normalize_brief_keeps_structured_block():
    text = ("Sure! Here you go.\n\n"
            "SITE_TYPE: ecommerce\nGOAL: a coffee shop\nMUST_HAVE:\n- 8 products\n"
            "STYLE: none stated\n\nThanks!")
    out = normalize_brief(text)
    assert out.startswith("SITE_TYPE: ecommerce")
    assert out.endswith("STYLE: none stated")
    assert "Thanks!" not in out


def test_normalize_brief_strips_runaway_code():
    # the Stage-5 failure mode: the model wrote App.jsx instead of a brief
    text = ("// filepath: src/App.jsx\n```jsx\nimport React from 'react';\n"
            "const App=()=>{return <div>lots of code</div>};\n")
    out = normalize_brief(text)
    assert "```" not in out
    assert "import React" not in out
    assert len(out) < 200


def test_normalize_brief_empty():
    assert normalize_brief("") == "(no brief produced)"


# --------------------------------------------------------------------------- #
# action truncation in the loop
# --------------------------------------------------------------------------- #
SEVEN_ACTIONS = (
    "ACTION: write_file\nPATH: src/data.js\n<<<BODY\nexport const x = 1\nBODY>>>\n\n"
    "ACTION: write_file\nPATH: src/App.jsx\n<<<BODY\n"
    "export default function App(){ return 1 }\nBODY>>>\n\n"
    "ACTION: check\n\n"
    "ACTION: list_files\n\nACTION: list_files\n\nACTION: list_files\n\nACTION: list_files")


def test_actions_truncated_keeps_first_six(fake_env, run_opts):
    opts, model = run_opts(responses=[PLAN_JSON, SEVEN_ACTIONS, FINISH])
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS"
    evs = events_of(opts)
    trunc = [e for e in evs if e["type"] == "actions_truncated"]
    assert trunc and trunc[0]["count"] == 1 and trunc[0]["kept"] == 6
    # no format failure: >6 actions is no longer a parse error
    assert not any(e["type"] == "format_retry" for e in evs)
    # the model is told in TOOL RESULTS
    code_reqs = sorted((run_dir_of(opts) / "calls").glob("000*-code-request.json"))
    blob = "\n".join(p.read_text() for p in code_reqs)
    assert "1 further actions were ignored" in blob


# --------------------------------------------------------------------------- #
# tolerant terminators in the loop
# --------------------------------------------------------------------------- #
TOLERANT_EDIT_TURN = (
    "ACTION: edit_file\nPATH: src/App.jsx\n<<<OLD\n"
    "export default function App(){ return null }\n<<<NEW\n"
    "export default function App(){ return 1 }\nNEW>>>\n\nACTION: check")


def test_tolerant_terminator_logged_and_edit_executed(fake_env, run_opts):
    opts, model = run_opts(responses=[PLAN_JSON, TOLERANT_EDIT_TURN, FINISH])
    # edit_file is off by default (Stage 7); enable it for this Stage-6 test
    opts.config["tools_enabled"] = list(opts.config["tools_enabled"]) + ["edit_file"]
    rec = arms_mod.run_arm(opts)
    assert rec["status"] == "PASS"
    evs = events_of(opts)
    tol = [e for e in evs if e["type"] == "tolerant_terminator"]
    assert tol and tol[0]["rule"] == "old_terminated_by_new"
    assert not any(e["type"] == "format_retry" for e in evs)


# --------------------------------------------------------------------------- #
# baseline-compatibility options
# --------------------------------------------------------------------------- #
def test_stage6_config_values():
    cfgd = cfg.load_config()
    assert cfgd.num_predict.brief == 300
    assert cfgd.num_predict.single_shot == 8192
    assert cfgd.get("brief_stop_sequences") == ["```", "\n\n"]


def test_single_shot_uses_baseline_num_predict(fake_env, run_opts):
    opts, model = run_opts(arm="A1", responses=[
        "```jsx\n// filepath: src/App.jsx\nexport default function App(){ return null }\n```"])
    arms_mod.run_arm(opts)
    # the first (code) call must record num_predict 8192 in the request artifact
    req = json.loads((run_dir_of(opts) / "calls" / "0001-code-attempt-1-request.json").read_text())
    assert req["options"]["num_predict"] == 8192


# --------------------------------------------------------------------------- #
# brief call carries stop sequences (recorded in the trace)
# --------------------------------------------------------------------------- #
def test_brief_call_records_stop_sequences(fake_env, run_opts):
    opts, model = run_opts(responses=[BRIEF, PLAN_JSON,
                                      "ACTION: write_file\nPATH: src/App.jsx\n<<<BODY\n"
                                      "export default function App(){ return 1 }\nBODY>>>\n\n"
                                      "ACTION: check", FINISH])
    opts.config["use_brief"] = True  # brief stage is off by default (Stage 7)
    arms_mod.run_arm(opts)
    evs = events_of(opts)
    brief_calls = [e for e in evs if e["type"] == "model_call_start" and e["stage"] == "brief"]
    assert brief_calls and brief_calls[0]["stop"] == ["```", "\n\n"]
    assert brief_calls[0]["num_predict"] == 300
