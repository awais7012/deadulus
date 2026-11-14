#!/usr/bin/env python3
"""Build a *shadow* copy of the retrieval engine that orders its matches by BM25.

This exists because `retrieve.py` computes `bm25(...)` with column weights but never uses it in an
`ORDER BY`. Without one, SQLite returns the FTS5 matches in `playbooks` rowid order, which is insertion
order — alphabetical by entries file. The consequence is measurable: for a task query, the first five
eligible entries are returned (accessibility, then application logic, ...) regardless of the query, and
the entry that BM25 scores best never reaches the prompt.

The shadow module is derived **from the live source at runtime** so it cannot drift from the engine it
describes, and it is written to a temporary directory: the shipped engine is never modified by this
script, by `diagnose_ranking.py`, or by `evaluate_retrieval_sets.py --impl ranked`. Whether the engine
is fixed is a change to the knowledge arm's payload and therefore a decision for the researcher.

  from shadow_ranking import ranked_module
  m = ranked_module()
  m.retrieve("build a booking page", limit=5)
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

_TARGET = """                FROM playbooks_fts JOIN playbooks p ON p.id = playbooks_fts.id
                WHERE playbooks_fts MATCH ?\"\"\","""
_ORDERED = """                FROM playbooks_fts JOIN playbooks p ON p.id = playbooks_fts.id
                WHERE playbooks_fts MATCH ?
                ORDER BY bm25(playbooks_fts, {weights}) ASC\"\"\","""

PATCH_DESCRIPTION = (
    "in retrieve(), after `WHERE playbooks_fts MATCH ?`, add "
    "`ORDER BY bm25(playbooks_fts, {weights}) ASC`"
)


def patch_available() -> bool:
    """True when the live source still has the unpinned query this patch targets."""
    return _TARGET in SOURCE.read_text()


def ranked_module():
    """Import the patched engine from a temporary directory."""
    src = SOURCE.read_text()
    if _TARGET not in src:
        raise RuntimeError("retrieve.py changed shape: the shadow patch target was not found")
    patched = src.replace(_TARGET, _ORDERED)
    patched = patched.replace("ROOT = Path(__file__).resolve().parent", f'ROOT = Path("{KB}")')
    tmp = Path(tempfile.mkdtemp(prefix="dd-ranked-"))
    path = tmp / "retrieve_ranked.py"
    path.write_text(patched)
    spec = importlib.util.spec_from_file_location("retrieve_ranked", path)
    module = importlib.util.module_from_spec(spec)
    # register before exec: the module defines dataclasses, whose __module__ lookup needs the entry
    sys.modules["retrieve_ranked"] = module
    spec.loader.exec_module(module)
    module._shadow_dir = tmp            # keep the reference alive for the process lifetime
    return module


def cleanup(module) -> None:
    shutil.rmtree(getattr(module, "_shadow_dir", ""), ignore_errors=True)
