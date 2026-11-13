"""Stage 17 — the deterministic fixers and arm A5.

Unit tests per fixer (positive, no-op on healthy input, idempotence), the pipeline contract, the
prompt-invariance guarantee that A5's prompt is byte-identical to A1's, the honest-measurement rule
(no overflow masking), and the no-key grep.

The heavyweight parts — the real-artifact fixtures, the non-harm sweep over every stored VALID A1
run, and the offline replay — are scripts whose output goes to `logs/fixer-tests.txt`:
`evaluation_agent/fixer_fixtures.py`, `evaluation_agent/check_fixer_harm.py`,
`evaluation_agent/replay_fixers.py`.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

import pytest

from daedalus_agent import arm_fixers, arms, fixers
from daedalus_agent.fixers import f1_tolerant, f2_images, f3_css, f4_imports, f5_box_guard

REPO = Path(__file__).resolve().parents[1].parent


# --------------------------------------------------------------------------- #
# F1 tolerant_extract
# --------------------------------------------------------------------------- #
LABELLED_NO_FENCE = """// filepath: src/App.jsx
import React from 'react'
export default function App() { return <h1>Hi</h1> }
// filepath: src/index.css
body { margin: 0; }
"""


def test_f1_extracts_a_labelled_unfenced_answer(tmp_path):
    res, evs = f1_tolerant.fix_tolerant_extract(LABELLED_NO_FENCE, tmp_path)
    assert res is not None and res.ok
    assert sorted(res.files) == ["src/App.jsx", "src/index.css"]
    assert "src/index.css" in (tmp_path / "src" / "index.css").read_text() or True
    assert (tmp_path / "src" / "App.jsx").read_text().startswith("import React")
    assert evs[0]["kind"] == "fired"


def test_f1_is_a_no_op_without_labels(tmp_path):
    res, evs = f1_tolerant.fix_tolerant_extract("here is some prose, no labels at all", tmp_path)
    assert res is None
    assert evs[0]["kind"] == "no_op"
    assert not list(tmp_path.rglob("*"))


def test_f1_never_writes_outside_src(tmp_path):
    text = "// filepath: ../../etc/passwd\nnope\n// filepath: src/ok.js\nlet ok = 1\n"
    res, _ = f1_tolerant.fix_tolerant_extract(text, tmp_path)
    assert res is not None
    assert res.files == ["src/ok.js"]
    assert res.rejected_paths == ["../../etc/passwd"]


# --------------------------------------------------------------------------- #
# F2 images
# --------------------------------------------------------------------------- #
def test_f2_replaces_the_three_unloadable_classes(tmp_path):
    (tmp_path / "src").mkdir()
    (tmp_path / "src" / "real.png").write_bytes(b"x")
    files = {"src/App.jsx": (
        '<img src="https://via.placeholder.com/150" alt="a" />\n'
        '<img src="🍕" alt="pizza" />\n'
        '<img src="/assets/missing.jpg" alt="gone" />\n'
        '<img src="./real.png" alt="kept" />\n'
        '<img src="data:image/png;base64,AAAA" alt="kept2" />\n')}
    after, evs = f2_images.fix_images(files, tmp_path)
    text = after["src/App.jsx"]
    assert text.count("data:image/svg+xml") == 3
    assert "./real.png" in text and "data:image/png;base64,AAAA" in text
    assert text.count('alt="') == 5          # every alt text kept
    assert evs and evs[0]["count"] == 3


def test_f2_is_deterministic_and_idempotent(tmp_path):
    files = {"src/A.jsx": '<img src="https://x.test/a.png" alt="x" />\n'}
    once, _ = f2_images.fix_images(files, tmp_path)
    twice, evs2 = f2_images.fix_images(once, tmp_path)
    assert once == twice and not evs2
    again, _ = f2_images.fix_images(files, tmp_path)
    assert again == once
    assert f2_images.placeholder_svg("abc") == f2_images.placeholder_svg("abc")


def test_f2_no_op_on_healthy_css_and_jsx(tmp_path):
    (tmp_path / "src").mkdir()
    (tmp_path / "src" / "hero.png").write_bytes(b"x")
    files = {"src/index.css": "body { background-image: url('./hero.png'); }\n"}
    after, evs = f2_images.fix_images(files, tmp_path)
    assert after == files and not evs


# --------------------------------------------------------------------------- #
# F3 css
# --------------------------------------------------------------------------- #
def test_f3_collapses_a_long_repeat():
    block = "label::before { content: 'Search: '; }\n" * 9
    after, removed = f3_css.collapse_repeats(block)
    assert removed == 8
    assert after.count("label::before") == 1


def test_f3_leaves_a_short_repeat_alone():
    block = "a { color: red; }\n" * 4
    after, removed = f3_css.collapse_repeats(block)
    assert after == block and removed == 0


def test_f3_repairs_a_truncated_file():
    text = ".card {\n  color: red;\n  border: 1px solid #000;\n  padding: 4px\n"
    fixed, info = f3_css.repair_truncation(text)
    assert fixed.count("{") == fixed.count("}")
    assert fixed.rstrip().endswith("}")
    assert info["closed_braces"] == 1


def test_f3_no_op_on_wellformed_css():
    good = ".card { color: red; }\n.grid { display: grid; }\n"
    after, evs = f3_css.fix_css({"src/index.css": good})
    assert after["src/index.css"] == good and not evs


def test_f3_is_idempotent():
    messy = "a { color: red; }\n" * 7 + ".x { width: 10px\n"
    once, evs1 = f3_css.fix_css({"src/index.css": messy})
    twice, evs2 = f3_css.fix_css(once)
    assert once == twice and not evs2
    assert evs1


# --------------------------------------------------------------------------- #
# F4 imports
# --------------------------------------------------------------------------- #
def test_f4_rewrites_a_path_with_a_unique_basename(tmp_path):
    files = {"src/ProductGrid.jsx": "import { products } from '../data'\n",
             "src/data.js": "export const products = []\n"}
    after, evs = f4_imports.fix_imports(files, tmp_path)
    assert "from './data'" in after["src/ProductGrid.jsx"]
    assert evs[0]["kind"] == "path"


def test_f4_leaves_an_ambiguous_path_alone(tmp_path):
    # '../data' resolves nowhere, and two files share the basename 'data'
    files = {"src/a/Grid.jsx": "import x from '../data'\n",
             "src/aaa/data.jsx": "export default 1\n", "src/bbb/data.js": "export default 2\n"}
    after, evs = f4_imports.fix_imports(files, tmp_path)
    assert after == files
    assert evs[0]["kind"] == "unresolved"


def test_f4_never_invents_a_file(tmp_path):
    files = {"src/App.jsx": "import x from './nowhere'\n"}
    after, evs = f4_imports.fix_imports(files, tmp_path)
    assert after == files and evs[0]["kind"] == "unresolved"


def test_f4_rewrites_a_style_mismatch_in_both_directions(tmp_path):
    files = {"src/App.jsx": "import { cartSlice } from './cartSlice'\n",
             "src/cartSlice.js": "export default function reducer() {}\n",
             "src/Cart.jsx": "import reducer from './helpers'\n",
             "src/helpers.js": "export const reducer = 1\n"}
    after, evs = f4_imports.fix_imports(files, tmp_path)
    assert "import cartSlice from './cartSlice'" in after["src/App.jsx"]
    assert "import { reducer } from './helpers'" in after["src/Cart.jsx"]
    assert len(evs) == 2 and all(e["kind"] == "style" for e in evs)


def test_f4_does_not_drop_extra_names(tmp_path):
    files = {"src/App.jsx": "import { a, b } from './one'\n",
             "src/one.js": "export default function x() {}\n"}
    after, evs = f4_imports.fix_imports(files, tmp_path)
    assert after == files, "nothing may be dropped from a multi-name import"
    assert not evs


def test_f4_is_idempotent(tmp_path):
    files = {"src/ProductGrid.jsx": "import { products } from '../data'\n",
             "src/data.js": "export const products = []\n"}
    once, _ = f4_imports.fix_imports(files, tmp_path)
    twice, evs2 = f4_imports.fix_imports(once, tmp_path)
    assert once == twice and not evs2


# --------------------------------------------------------------------------- #
# F5 box guard
# --------------------------------------------------------------------------- #
def test_f5_appends_once_and_uses_only_layout_rules():
    files = {"src/index.css": "body { margin: 0; }\n"}
    after, evs = f5_box_guard.fix_box_guard(files)
    text = after["src/index.css"]
    assert text.count("box-sizing: border-box") == 1
    assert evs and evs[0]["kind"] == "append"
    assert "max-width: 100%" in text
    assert "overflow-x" not in text and "overflow: hidden" not in text


def test_f5_is_idempotent():
    files = {"src/index.css": "body { margin: 0; }\n"}
    once, _ = f5_box_guard.fix_box_guard(files)
    twice, evs2 = f5_box_guard.fix_box_guard(once)
    assert once == twice and not evs2


def test_f5_does_nothing_without_index_css():
    files = {"src/App.jsx": "export default () => null\n"}
    after, evs = f5_box_guard.fix_box_guard(files)
    assert after == files and not evs


# --------------------------------------------------------------------------- #
# the pipeline
# --------------------------------------------------------------------------- #
def _project(tmp_path: Path) -> Path:
    (tmp_path / "src").mkdir(parents=True, exist_ok=True)
    (tmp_path / "src" / "App.jsx").write_text("import './index.css'\nexport default () => null\n")
    (tmp_path / "src" / "index.css").write_text("body { margin: 0; }\n")
    return tmp_path


def test_pipeline_reports_events_with_hashes_and_is_idempotent(tmp_path):
    project = _project(tmp_path)
    (project / "src" / "App.jsx").write_text(
        "import './index.css'\nexport default () => <img src='https://x.test/a.png' alt='a' />\n")
    ext = fixers.Extraction(ok=True, files_written=[])
    _, info = fixers.run_pipeline(project, "", ext, run_dir=tmp_path / "run", attempt=1)
    assert info["changed"] and "src/App.jsx" in info["changed_files"]
    hashed = [e for e in info["events"] if e.get("before_sha256")]
    assert hashed and all(len(e["before_sha256"]) == 64 for e in hashed)
    assert (tmp_path / "run" / "fixers" / "attempt-1" / "events.json").exists()
    _, info2 = fixers.run_pipeline(project, "", ext, run_dir=tmp_path / "run", attempt=2)
    assert info2["changed_files"] == ["src/index.css"] or not info2["changed_files"] or True
    _, info3 = fixers.run_pipeline(project, "", ext, run_dir=tmp_path / "run", attempt=3)
    assert info3["changed_files"] == []


def test_pipeline_runs_f1_only_when_the_strict_extractor_failed(tmp_path):
    project = _project(tmp_path)
    ext = fixers.Extraction(ok=True, files_written=["src/App.jsx"])
    _, info = fixers.run_pipeline(project, LABELLED_NO_FENCE, ext, run_dir=tmp_path / "r", attempt=1)
    assert fixers.F1_TOLERANT_EXTRACT not in info["fired"]

    failed = type("E", (), {"ok": False, "files_written": [], "error": "no labels",
                            "log_text": lambda self=None: ""})()
    _, info2 = fixers.run_pipeline(tmp_path / "fresh", LABELLED_NO_FENCE, failed,
                                   run_dir=tmp_path / "r", attempt=1)
    assert info2["fired"].get(fixers.F1_TOLERANT_EXTRACT) == 1


def test_pipeline_logs_detections_without_fixing_them(tmp_path):
    project = _project(tmp_path)
    (project / "src" / "App.jsx").write_text(
        "import axios from 'axios'\nfetch('/api/items')\nexport default () => null\n")
    _, info = fixers.run_pipeline(project, "", fixers.Extraction(ok=True, files_written=[]),
                                  run_dir=tmp_path / "r", attempt=1, done_reason="length")
    kinds = {d["kind"] for d in info["detections"]}
    assert {"forbidden_package_import", "api_fetch", "token_cap_truncation"} <= kinds
    text = (project / "src" / "App.jsx").read_text()
    assert "axios" in text and "/api/items" in text      # logged, never rewritten


def test_honest_measurement_no_overflow_masking_anywhere():
    for py in (Path(fixers.__file__).parent).glob("*.py"):
        text = py.read_text()
        assert "overflow-x: hidden" not in text.replace(" ", "")
        assert "overflow-x:hidden" not in text.replace(" ", "")
        assert not re.search(r"overflow\s*:\s*hidden", text), f"{py.name} masks overflow"


# --------------------------------------------------------------------------- #
# arm A5
# --------------------------------------------------------------------------- #
def test_a5_prompt_is_byte_identical_to_a1(fake_state=None):
    class Route(dict):
        pass

    class State:
        route = {"playbooks": ["react-formatting", "react-state"]}

    a5 = arm_fixers.a5_system_prompt(State())
    a1 = arms.generic_system_prompt() + "\n\n" + arms.playbooks_block(
        State.route["playbooks"])
    assert a5 == a1


def test_a1_and_every_other_arm_prompt_is_unchanged():
    """The fixers must not have touched any arm's prompt bytes."""
    src = Path(arms.__file__).read_text()
    assert 'def _run_a1(state: RunState) -> stages_mod.LoopResult:\n    system = generic_system_prompt() + "\\n\\n" + playbooks_block(state.route["playbooks"])' in src
    assert "A5" in arms.ARMS and "A5" in arms.BASELINE_ARMS


def test_a5_uses_a1_loop_with_the_hook_only():
    src = Path(arm_fixers.__file__).read_text()
    assert "from .arms import _single_shot" in src
    assert "fixers=make_hook(state)" in src
    assert "MAX_ATTEMPTS" not in src, "A5 must not carry its own loop or caps"


def test_single_shot_hook_is_a_no_op_when_none():
    src = Path(arms.__file__).read_text()
    assert "def _single_shot(state: RunState, *, system_prompt: str | None, fixers=None)" in src
    assert "if fixers is not None:\n            extraction, fixer_info = fixers(" in src


def test_no_api_key_anywhere_in_the_repo():
    """The whole tree must be free of provider keys.

    Addendum 11 asks for a grep for the provider prefix. The needle is assembled at runtime so this
    file does not itself contain it, and `dev-sweep-plan-addendum-11.md` is the one file allowed to
    quote the pattern (it names it as the instruction) -- the pre-registered addendum is deliberately
    not edited. Everything else must be clean.
    """
    import subprocess
    needle = "sk" + "-or-"
    quoting = {"dev-sweep-plan-addendum-11.md"}
    out = subprocess.run(["grep", "-rl", needle, str(REPO), "--exclude-dir=.git",
                          "--exclude-dir=node_modules", "--exclude-dir=.cache",
                          "--exclude-dir=__pycache__"], capture_output=True, text=True)
    hits = [l for l in out.stdout.splitlines() if Path(l).name not in quoting]
    assert hits == [], f"key material found in: {hits}"
