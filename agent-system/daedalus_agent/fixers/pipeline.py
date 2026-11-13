"""The fixer pipeline: collect -> F1..F5 (in order) -> write -> record.

Contract (addendum 11 §2):

  * deterministic, no model calls, no network, no randomness;
  * idempotent — running it twice changes nothing the second time;
  * no fixer creates a file that did not already exist, except F5's append to an existing
    `src/index.css`;
  * every event is `{fixer, file, before_sha256, after_sha256, summary}` and the before/after text of
    each changed file is written under `<run_dir>/fixers/attempt-<k>/`;
  * detections (forbidden imports, `fetch('/api`, truncation) are logged, never fixed.
"""

from __future__ import annotations

import hashlib
import json
import shutil
from dataclasses import dataclass
from pathlib import Path

from .f1_tolerant import FIXER as F1, fix_tolerant_extract
from .f2_images import FIXER as F2, fix_images
from .f3_css import FIXER as F3, fix_css
from .f4_imports import FIXER as F4, fix_imports
from .f5_box_guard import FIXER as F5, fix_box_guard
from . import detections

PIPELINE = [F2, F3, F4, F5]
VERSION = "stage17-v1"
SRC_SUFFIXES = (".js", ".jsx", ".ts", ".tsx", ".mjs", ".css", ".html")
SKIP_DIRS = {"node_modules", "dist", ".git", ".vite"}


def sha256_text(text: str) -> str:
    return hashlib.sha256((text or "").encode("utf-8")).hexdigest()


def collect_sources(project: Path) -> dict[str, str]:
    """Every source file the fixers may look at: src/** plus index.html (never node_modules/dist)."""
    project = Path(project)
    files: dict[str, str] = {}
    src = project / "src"
    roots = [src] if src.exists() else []
    for root in roots:
        for p in sorted(root.rglob("*")):
            if not p.is_file() or p.suffix.lower() not in SRC_SUFFIXES:
                continue
            if SKIP_DIRS & set(p.relative_to(project).parts):
                continue
            files[p.relative_to(project).as_posix()] = p.read_text(errors="replace")
    index = project / "index.html"
    if index.exists():
        files["index.html"] = index.read_text(errors="replace")
    return files


def write_changes(project: Path, before: dict[str, str], after: dict[str, str]) -> dict[str, str]:
    """Apply only the changed files. Returns {rel: 'before'|'after'} for the changed set."""
    project = Path(project)
    changed = {}
    for rel, text in after.items():
        if before.get(rel) != text:
            p = project / rel
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_text(text)
            changed[rel] = "changed"
    return changed


@dataclass
class Extraction:
    """A minimal stand-in for the extractor's result, used only when F1 fired."""
    ok: bool
    files_written: list[str]
    error: str | None = None
    log: str = ""
    fixed_by: str | None = None

    def log_text(self) -> str:
        return self.log


def _record(run_dir: Path, attempt: int, before: dict, after: dict, events: list[dict]) -> None:
    """Store before/after text and the event list for one attempt."""
    base = Path(run_dir) / "fixers" / f"attempt-{attempt}"
    for rel, text in before.items():
        if after.get(rel) == text:
            continue
        dest = base / "before" / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(text)
    for rel, text in after.items():
        if before.get(rel) == text:
            continue
        dest = base / "after" / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_text(text)
    (base).mkdir(parents=True, exist_ok=True)
    (base / "events.json").write_text(json.dumps(events, indent=2) + "\n")


def run_pipeline(project: Path, content: str, extraction, *, run_dir: Path, attempt: int = 1,
                 done_reason: str | None = None) -> tuple[object, dict]:
    """Apply F1..F5 to one answer. Returns (extraction, info)."""
    project = Path(project)
    info: dict = {"version": VERSION, "attempt": attempt, "events": [], "fired": {},
                  "changed_files": [], "changed": False, "detections": []}

    # ---- F1: only when the strict extractor returned no files -------------------------------
    if not getattr(extraction, "ok", False):
        res, evs = fix_tolerant_extract(content, project)
        info["events"] += [{**e, "attempt": attempt} for e in evs]
        if res is not None:
            info["fired"][F1] = 1
            info["f1_files"] = list(res.files)
            extraction = Extraction(ok=True, files_written=list(res.files), error=None,
                                    log=res.log_text(), fixed_by=F1)
        else:
            info["f1_skipped"] = evs[0]["summary"] if evs else "no labels"

    info["detections"] += [{**d, "attempt": attempt}
                           for d in detections.detect_truncation(done_reason)]
    if not getattr(extraction, "ok", False):
        info["events"].append({"fixer": "pipeline", "file": None, "attempt": attempt,
                               "summary": "no files to fix (extraction failed)"})
        return extraction, info

    # ---- F2..F5 over the project's sources -------------------------------------------------
    before = collect_sources(project)
    after = before
    for fn, name in ((fix_images, F2), (fix_css, F3), (fix_imports, F4), (fix_box_guard, F5)):
        after, evs = fn(after, project)
        if evs:
            info["fired"][name] = info["fired"].get(name, 0) + len(evs)
        info["events"] += [{**e, "attempt": attempt} for e in evs]

    info["detections"] += [{**d, "attempt": attempt}
                           for d in detections.detect_package_imports(after)]
    info["detections"] += [{**d, "attempt": attempt} for d in detections.detect_api_fetch(after)]

    changed = {rel: t for rel, t in after.items() if before.get(rel) != t}
    if changed:
        for rel in changed:
            ev = next((e for e in reversed(info["events"])
                       if e.get("file") == rel and e.get("fixer") in PIPELINE), None)
            info["events"].append({
                "fixer": (ev or {}).get("fixer", "pipeline"), "file": rel, "attempt": attempt,
                "before_sha256": sha256_text(before.get(rel, "")),
                "after_sha256": sha256_text(changed[rel]),
                "summary": (ev or {}).get("summary", f"changed by {(ev or {}).get('fixer', 'pipeline')}")})
        write_changes(project, before, changed)
        info["changed_files"] = sorted(changed)
        info["changed"] = True
        _record(run_dir, attempt, before, changed, info["events"])
    else:
        info["events"].append({"fixer": "pipeline", "file": None, "attempt": attempt,
                               "summary": "no change"})
    return extraction, info


def apply_to_files(files: dict[str, str], project: Path, *,
                   tolerant_content: str | None = None):
    """Pure helper for tests and the offline replay: F1 (optional) then F2..F5 over a file dict."""
    events: list[dict] = []
    written = {}
    if tolerant_content is not None:
        res, evs = fix_tolerant_extract(tolerant_content, project)
        events += evs
        if res is not None:
            written = {f: (Path(project) / f).read_text() for f in res.files}
    out = dict(files)
    out.update(written)
    for fn in (fix_images, fix_css, fix_imports, fix_box_guard):
        out, evs = fn(out, project)
        events += evs
    return out, events


def copy_project(project: Path, dest: Path) -> None:
    """A build-and-check copy of a project (node_modules symlinked, dist left behind)."""
    project, dest = Path(project), Path(dest)
    if dest.exists():
        shutil.rmtree(dest)
    shutil.copytree(project, dest, symlinks=True,
                    ignore=shutil.ignore_patterns("node_modules", "dist", ".vite"))
    nm = project / "node_modules"
    if nm.exists() and not (dest / "node_modules").exists():
        (dest / "node_modules").symlink_to(Path(nm).resolve(), target_is_directory=True)
