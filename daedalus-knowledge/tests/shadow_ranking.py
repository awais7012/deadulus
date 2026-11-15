#!/usr/bin/env python3
"""Build a *shadow* copy of the retrieval engine with the relevance ordering flipped.

Two directions, because both behaviours must stay measurable without editing the shipped engine:

* `ranked_module()`   — the engine **with** `ORDER BY bm25(...) ASC, id ASC`. After D1 this is what
  `retrieve.py` already does, so this returns the shipped module itself (and the historical
  `--impl ranked` reproduction commands keep working, with the same numbers the D1 shadow produced
  before the fix was applied).
* `shipped_module()`  — the engine **without** it: the pre-D1 behaviour, where SQLite returned FTS5
  matches in `playbooks` rowid order (insertion order, alphabetical by entries file). That is what the
  Phase-3 and enrichment-era result files measured.

The shadow is derived from the live source at runtime and written to a temporary directory, so it cannot
drift from the engine it describes, and the shipped engine is never modified by this script or by
`evaluate_retrieval_sets.py`.

  from shadow_ranking import ranked_module, shipped_module
"""
from __future__ import annotations

import importlib.util
import shutil
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
KB = HERE.parent
SOURCE = KB / "retrieve.py"

_UNORDERED = """                WHERE playbooks_fts MATCH ?\"\"\","""
_ORDERED = """                WHERE playbooks_fts MATCH ?
                ORDER BY bm25(playbooks_fts, {weights}) ASC, p.id ASC\"\"\","""

PATCH_DESCRIPTION = ("keyword matches are ordered by `bm25(playbooks_fts, weights) ASC, p.id ASC` "
                     "before top-k truncation (decision D1)")
LEGACY_DESCRIPTION = ("without the ORDER BY, matches come back in `playbooks` rowid order "
                      "(insertion order) — the pre-D1 behaviour")


def is_ordered() -> bool:
    """True when the shipped engine already applies the D1 ordering."""
    return "ORDER BY bm25(playbooks_fts" in SOURCE.read_text()


def _load(body: str, name: str):
    tmp = Path(tempfile.mkdtemp(prefix=f"dd-{name}-"))
    path = tmp / f"{name}.py"
    path.write_text(body)
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module      # before exec: the module defines dataclasses
    spec.loader.exec_module(module)
    module._shadow_dir = tmp        # keep the reference alive for the process lifetime
    return module


def ranked_module():
    """The engine with BM25 ordering. After D1 this *is* the shipped module."""
    src = SOURCE.read_text()
    if is_ordered():
        import retrieve
        return retrieve
    if _UNORDERED not in src:
        raise RuntimeError("retrieve.py changed shape: neither the ordered nor the unordered form found")
    patched = src.replace(_UNORDERED, _ORDERED)
    patched = patched.replace("ROOT = Path(__file__).resolve().parent", f'ROOT = Path("{KB}")')
    return _load(patched, "retrieve_ranked")


def shipped_module():
    """The pre-D1 engine: the same code with the ORDER BY removed."""
    src = SOURCE.read_text()
    if not is_ordered():
        import retrieve
        return retrieve
    stripped = src.replace(_ORDERED, _UNORDERED)
    stripped = stripped.replace("ROOT = Path(__file__).resolve().parent", f'ROOT = Path("{KB}")')
    return _load(stripped, "retrieve_shipped")


def cleanup(module) -> None:
    shutil.rmtree(getattr(module, "_shadow_dir", ""), ignore_errors=True)
