"""F5 — box guard: one fixed block appended once to src/index.css.

`box-sizing: border-box` is the fix for the measured 375 px overflow cases, and `max-width: 100%`
on replaced elements is what the smoke template itself asks for ("make wide elements use
max-width:100% and let grids wrap"). Both change layout and neither hides anything from a checker.

Deliberately NOT in this block, and forbidden by addendum 11: any horizontal-overflow masking rule,
or anything else whose only effect is to hide a failure from the checker — the 375 px check must
stay able to fail, so this block changes layout only.

Appended only to an `src/index.css` that already exists (F1/the extractor create it); applied twice
it changes nothing.
"""

from __future__ import annotations

FIXER = "F5_box_guard"

TARGET = "src/index.css"
MARKER = "/* daedalus box guard */"
BLOCK = (
    "\n\n" + MARKER + "\n"
    "*, *::before, *::after { box-sizing: border-box; }\n"
    "img, svg, video { max-width: 100%; height: auto; }\n"
)


def fix_box_guard(files: dict[str, str], project=None) -> tuple[dict[str, str], list[dict]]:
    """Append the fixed block to src/index.css, once. Pure over `files`."""
    if TARGET not in files:
        return files, []
    text = files[TARGET] or ""
    if MARKER in text:
        return files, []
    out = dict(files)
    out[TARGET] = text.rstrip("\n") + BLOCK
    return out, [{"fixer": FIXER, "file": TARGET,
                  "summary": "appended the fixed box-sizing / max-width block", "kind": "append"}]
