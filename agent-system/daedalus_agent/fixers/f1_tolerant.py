"""F1 — tolerant extraction, used ONLY when the strict extractor returned no files.

A hosted model in particular answered with `// filepath: src/App.jsx` labels followed by **bare code
with no fenced block**, which the frozen extractor rejects (77 catalog cases). The logic already
exists in `evaluation_agent/tolerant_extract.py`; this fixer calls it — it does not reimplement it —
and reports whether it fired.

F1 never overrides a successful strict extraction, and it cannot write outside `src/**` +
`index.html` (the tolerant extractor's own guard), so the frozen extractor remains the authority.
"""

from __future__ import annotations

import sys
from pathlib import Path

from .. import config as cfg

FIXER = "F1_tolerant_extract"


def _tolerant_module():
    root = str(cfg.REPO_ROOT)
    ev = str(cfg.REPO_ROOT / "evaluation_agent")
    for p in (ev, root):
        if p not in sys.path:
            sys.path.insert(0, p)
    from evaluation_agent import tolerant_extract
    return tolerant_extract


def fix_tolerant_extract(content: str, project: Path) -> tuple[object | None, list[dict]]:
    """Try the tolerant extractor. Returns (result_or_None, events).

    `result` is the tolerant extractor's own result object (ok/files/error/log_text) or None when
    the strict extraction already succeeded and F1 therefore did not fire.
    """
    te = _tolerant_module()
    res = te.extract_tolerant(content or "", Path(project))
    if not res.ok:
        return None, [{"fixer": FIXER, "file": None, "kind": "no_op",
                       "summary": f"tolerant extraction found nothing ({res.error})"}]
    body = "\n".join(te.LABEL_RE.findall(content or ""))
    return res, [{"fixer": FIXER, "file": None, "kind": "fired",
                  "summary": (f"strict extractor returned no files; tolerant extraction wrote "
                              f"{len(res.files)} labelled file(s): {', '.join(res.files)}"),
                  "files": list(res.files), "rejected_paths": list(res.rejected_paths),
                  "dropped_markup_lines": res.dropped_markup_lines}]


def label_count(content: str) -> int:
    return len(_tolerant_module().LABEL_RE.findall(content or ""))
