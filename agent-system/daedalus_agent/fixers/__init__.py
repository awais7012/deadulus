"""Stage 17 — the deterministic fixer pipeline for arm A5.

A5 is A1 exactly (same router, playbooks, generic prompt, frozen extractor, verbatim-error repair
loop, caps, `check_react`, v2 smoke) with this pipeline inserted between extraction and the build, on
the first attempt and on every repair attempt. Nothing here calls a model, touches the network, or
uses randomness.

Public API::

    from daedalus_agent.fixers import run_pipeline, VERSION, PIPELINE

The fixers, in order: F1 tolerant_extract, F2 images, F3 css_truncation_and_loops, F4 imports,
F5 box_guard. See addendum 11 for the contract each one must satisfy.
"""

from .pipeline import (PIPELINE, VERSION, Extraction, apply_to_files, collect_sources,
                       copy_project, run_pipeline, sha256_text, write_changes)
from .f1_tolerant import FIXER as F1_TOLERANT_EXTRACT
from .f2_images import FIXER as F2_IMAGES, placeholder_svg
from .f3_css import FIXER as F3_CSS, collapse_repeats, repair_truncation
from .f4_imports import FIXER as F4_IMPORTS, target_exports
from .f5_box_guard import BLOCK as BOX_GUARD_BLOCK, FIXER as F5_BOX_GUARD

__all__ = [
    "PIPELINE", "VERSION", "Extraction", "apply_to_files", "collect_sources", "copy_project",
    "run_pipeline", "sha256_text", "write_changes", "placeholder_svg", "collapse_repeats",
    "repair_truncation", "target_exports", "BOX_GUARD_BLOCK",
    "F1_TOLERANT_EXTRACT", "F2_IMAGES", "F3_CSS", "F4_IMPORTS", "F5_BOX_GUARD",
]
