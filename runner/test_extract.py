#!/usr/bin/env python3
"""Regression tests for the React extractor's path-label handling.

Guards the 2026-10-23 bug where a label on the line BEFORE the fence caused the
block's first line (real code, e.g. a CSS selector) to be deleted. Covers both
label placements and both markdown decoration styles the models actually used.

Run: .venv/bin/python runner/test_extract.py
"""

import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import extract as e  # noqa: E402

CASES = []


def case(name, text, expected_files):
    CASES.append((name, text, expected_files))


# 1. label INSIDE the fence: the label line must be removed, the rest kept
case("label inside fence",
     "```jsx\n// filepath: src/App.jsx\nexport default function App(){}\n```",
     {"src/App.jsx": "export default function App(){}\n"})

# 2. label BEFORE the fence: nothing may be removed from the block
case("label before fence (the bug)",
     "// filepath: src/App.jsx\n```jsx\nexport default function App(){}\n```",
     {"src/App.jsx": "export default function App(){}\n"})

# 3. bold label before the fence (llama3.1 style)
case("bold label before fence",
     "**// filepath: src/App.jsx**\n```jsx\nexport default function App(){}\n```",
     {"src/App.jsx": "export default function App(){}\n"})

# 4. heading label before the fence (qwen3 style)
case("heading label before fence",
     "### // filepath: src/App.jsx\n```jsx\nexport default function App(){}\n```",
     {"src/App.jsx": "export default function App(){}\n"})

# 5. bold label INSIDE the fence
case("bold label inside fence",
     "```jsx\n**// filepath: src/App.jsx**\nexport default function App(){}\n```",
     {"src/App.jsx": "export default function App(){}\n"})

# 6. THE REGRESSION: a CSS selector must survive an outside label
case("CSS selector survives an outside label",
     "// filepath: src/App.css\n```css\n.app {\n  color: red;\n}\n```",
     {"src/App.css": ".app {\n  color: red;\n}\n"})

# 7. trailing commentary in the label is stripped, code untouched
case("label with trailing commentary",
     "**// filepath: src/api/todos.js (for API endpoints)**\n```javascript\nexport const x = 1;\n```",
     {"src/api/todos.js": "export const x = 1;\n"})


def run():
    failures = 0
    for name, text, expected in CASES:
        with tempfile.TemporaryDirectory() as td:
            out = Path(td) / "x"
            res = e.extract(text, out, "react")
            ok = res.ok
            detail = []
            if not ok:
                detail.append(f"extraction failed: {res.error}")
            for rel, want in expected.items():
                f = out / rel
                got = f.read_text() if f.exists() else None
                if got != want:
                    ok = False
                    detail.append(f"{rel}: expected {want!r} got {got!r}")
            extra = sorted(set(res.files_written) - set(expected))
            if extra:
                ok = False
                detail.append(f"unexpected extra files: {extra}")
        print(f"  {'PASS' if ok else 'FAIL'}  {name}")
        if not ok:
            failures += 1
            for d in detail:
                print(f"        {d}")
    print(f"\nextractor tests: {len(CASES) - failures}/{len(CASES)} passed")
    return failures


if __name__ == "__main__":
    sys.exit(1 if run() else 0)
