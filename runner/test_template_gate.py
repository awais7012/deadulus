#!/usr/bin/env python3
"""Unit tests for the TEMPLATE_DEFAULT / unreachable-code gate.

  case 1  pristine template App.jsx                       -> FLAGGED (template_app)
  case 2  template App.jsx + orphan component             -> FLAGGED (unreachable_code)
  case 3  model-written App.jsx importing its component   -> NOT flagged

Run: .venv/bin/python runner/test_template_gate.py
"""

import shutil
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import check as c  # noqa: E402

TEMPLATE = Path(__file__).resolve().parent / ".cache" / "vite-react"


def fresh(td: Path) -> Path:
    dest = td / "proj"
    shutil.copytree(TEMPLATE, dest, ignore=shutil.ignore_patterns("node_modules", "dist"))
    return dest


def case1(td: Path):
    p = fresh(td)
    g = c.template_default_gate(p, TEMPLATE)
    ok = g["flagged"] and g["template_app"]
    return ok, g, "pristine template App.jsx must be flagged as template_app"


def case2(td: Path):
    p = fresh(td)
    (p / "src" / "components").mkdir(parents=True, exist_ok=True)
    (p / "src" / "components" / "Orphan.jsx").write_text(
        "export default function Orphan(){ return <div>never imported</div>; }\n")
    g = c.template_default_gate(p, TEMPLATE)
    ok = g["flagged"] and g["unreachable_code"]
    return ok, g, "orphan component (never imported) must trip unreachable_code"


def case3(td: Path):
    p = fresh(td)
    (p / "src" / "Widget.jsx").write_text(
        "export default function Widget(){ return <p>real</p>; }\n")
    (p / "src" / "App.jsx").write_text(
        "import Widget from './Widget.jsx';\n"
        "export default function App(){ return <main><Widget/></main>; }\n")
    g = c.template_default_gate(p, TEMPLATE)
    ok = not g["flagged"]
    return ok, g, "model-written App.jsx that imports its component must NOT be flagged"


def main():
    failures = 0
    for i, fn in enumerate((case1, case2, case3), 1):
        with tempfile.TemporaryDirectory() as td:
            ok, g, desc = fn(Path(td))
        print(f"  {'PASS' if ok else 'FAIL'}  case {i}: {desc}")
        print(f"        flagged={g['flagged']} template_app={g['template_app']} "
              f"unreachable_code={g['unreachable_code']}")
        print(f"        model_written={g['model_written']}")
        print(f"        reachable_model={g['reachable_model']}")
        if g["reason"]:
            print(f"        reason={g['reason'][:150]}")
        if not ok:
            failures += 1
    print(f"\ntemplate-gate tests: {3 - failures}/3 passed")
    return failures


if __name__ == "__main__":
    sys.exit(1 if main() else 0)
