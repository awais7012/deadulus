"""Stage 18 (Daedalus 2.0) — the component-exposure contract for D2_TEMPLATE_LITE.

These tests are the *cap*, not a suggestion: at most 15 components, one sheet of at most 3 KB, no
worked example, and the count recorded. They run against the real component manifest, so a library
change that breaks the contract fails here rather than inside a paid run.
"""

from __future__ import annotations

import json
import re

import pytest

from daedalus_agent import d2_components as d2

SITES = ["ecommerce", "dashboard", "lms", "tasks", "booking", "blog", "portfolio", "landing", "other"]


@pytest.fixture(scope="module")
def manifest():
    return d2.load_manifest()


def test_manifest_exists_and_is_substantial(manifest):
    assert manifest["counts"]["components"] >= 40
    names = {c["name"] for c in manifest["components"]}
    for required in ("Button", "Card", "Input", "ProductCard", "DataTable", "EmptyState"):
        assert required in names


@pytest.mark.parametrize("site", SITES)
def test_selection_respects_the_hard_cap(site, manifest):
    sel = d2.select(site, manifest=manifest)
    assert 6 <= sel.count <= d2.MAX_COMPONENTS, f"{site}: {sel.count} components"
    assert len(sel.components) == sel.count
    assert len({c["name"] for c in sel.components}) == sel.count, "no duplicates"


@pytest.mark.parametrize("site", SITES)
def test_sheet_fits_the_budget(site, manifest):
    sel = d2.select(site, manifest=manifest)
    assert sel.sheet_bytes <= d2.MAX_SHEET_BYTES, f"{site}: {sel.sheet_bytes} bytes"
    assert sel.sheet_bytes == len(sel.sheet.encode())


@pytest.mark.parametrize("site", SITES)
def test_sheet_contains_no_worked_example(site, manifest):
    """No example means: no code the model could copy.

    A description may name an element (`native <select>`) — that is prose, not a snippet. What must not
    appear is a fence, a function body, an arrow function, an import/export statement, or a manifest
    example. Structurally, the sheet is one line per component, which rules out multi-line code.
    """
    sel = d2.select(site, manifest=manifest)
    text = sel.sheet
    assert "```" not in text, "no fenced code block"
    assert "function " not in text, "no function body"
    assert "=>" not in text, "no arrow function"
    # a real statement starts a line; the header sentence "Import them from '@/components/ui'" does not
    assert not re.search(r"(?m)^\s*import\s", text), "no import statement"
    assert not re.search(r"(?m)^\s*export\s", text), "no export statement"
    assert not re.search(r"</[a-z]+>", text), "no closing tag (prose may name an element, not write one)"
    for comp in sel.components:
        for example in comp.get("examples", []) or []:
            assert example not in text, "manifest examples are never copied into the sheet"
    component_lines = [ln for ln in text.splitlines() if ln.startswith("- ")]
    assert len(component_lines) == sel.count, "exactly one line per component"
    assert all(ln.count("—") <= 1 for ln in component_lines)


def test_only_manifest_components_are_selectable(manifest):
    sel = d2.select("ecommerce", manifest=manifest)
    names = {c["name"] for c in manifest["components"]}
    assert all(c["name"] in names for c in sel.components)
    assert sel.dropped_unknown == []


def test_unknown_names_are_dropped_not_invented(manifest):
    # Ask for a genre that lists a name the library does not have.
    custom = dict(manifest)
    original = d2.BY_SITE.get("booking", [])
    d2.BY_SITE["booking"] = original + ["NoSuchComponent"]
    try:
        sel = d2.select("booking", manifest=custom)
        assert "NoSuchComponent" in sel.dropped_unknown
        assert all(c["name"] != "NoSuchComponent" for c in sel.components)
    finally:
        d2.BY_SITE["booking"] = original


def test_selection_is_deterministic(manifest):
    a = d2.select("dashboard", manifest=manifest)
    b = d2.select("dashboard", manifest=manifest)
    assert a.sheet == b.sheet and a.manifest_names() == b.manifest_names()


def test_site_types_get_different_sets(manifest):
    ec = set(d2.select("ecommerce", manifest=manifest).manifest_names())
    dash = set(d2.select("dashboard", manifest=manifest).manifest_names())
    assert "ProductGrid" in ec and "ProductGrid" not in dash
    assert "DataTable" in dash and "DataTable" not in ec
    # essentials are shared
    assert {"Button", "Card", "Stack"} <= (ec & dash)


def test_the_record_is_complete_and_honest(manifest):
    sel = d2.select("ecommerce", manifest=manifest)
    rec = d2.summarize(sel)
    assert rec["components_shown"] == sel.count
    assert rec["example_included"] is False
    assert rec["max_components"] == 15 and rec["max_sheet_bytes"] == 3072
    assert rec["sheet_bytes"] <= rec["max_sheet_bytes"]
    assert rec["names"] == sel.manifest_names()
    assert rec["genre_specific"] <= rec["components_shown"]
    json.dumps(rec)          # must be serialisable into the run record


def test_exposure_is_much_smaller_than_the_library(manifest):
    """The point of the arm: a task sees a fraction of the library, never all of it."""
    total = manifest["counts"]["components"]
    for site in SITES:
        sel = d2.select(site, manifest=manifest)
        assert sel.count < total / 3, f"{site} exposes {sel.count} of {total}"
