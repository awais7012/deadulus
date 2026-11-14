"""Daedalus 2.0 — component exposure for the D2 template arms.

The measured lesson from Stage 16 (arm T): showing a model a large component library *plus* a worked
example produced 0.60 verbatim copying, a good score on familiar genres and a collapse on the unseen
one (0.2667). The example did the work, and it did not generalise.

`D2_TEMPLATE_LITE` is the correction, and it is deliberately austere:

  * **at most 15 components** per task, chosen by the routed site type;
  * **one short usage sheet of at most 3 KB**, generated from the component manifest (names, purposes,
    documented props and variants — never code);
  * **no worked example at all**;
  * the number of components shown is recorded in the run, so the exposure is measurable rather than
    implied;
  * a component is only selectable if the manifest lists it (the manifest is generated from the source,
    so the sheet cannot advertise something the library does not export).

This module is pure: no model calls, no file writes, deterministic for a given manifest and site type.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

MAX_COMPONENTS = 15
MAX_SHEET_BYTES = 3072

# Task-shaped essentials: a page needs a frame, a surface, a control and a status.
ESSENTIALS = ["Container", "Section", "Stack", "Grid", "Card", "Button", "Badge", "Icon"]

# What each genre actually needs, in priority order. Deliberately short: a genre that needs more than
# seven extras is a sign the page is being over-built (see PB-CMP-005).
BY_SITE = {
    "ecommerce": ["ProductGrid", "ProductCard", "PriceDisplay", "QuantitySelector", "SearchInput",
                  "Select", "EmptyState", "Alert", "StatCard", "CartItem"],
    "dashboard": ["StatCard", "DataTable", "ChartContainer", "LineChart", "BarChart", "Sidebar",
                  "SidebarNavigation", "Progress", "SearchInput", "Tabs"],
    "lms": ["SearchInput", "Select", "Progress", "EmptyState", "Alert", "StatCard", "Tabs", "Avatar"],
    "tasks": ["Input", "Checkbox", "Badge", "Progress", "Tabs", "EmptyState", "Alert", "Switch"],
    "booking": ["Input", "Select", "FormField", "Alert", "EmptyState", "Badge", "Divider"],
    "blog": ["SearchInput", "Tabs", "EmptyState", "Avatar", "Divider", "Badge"],
    "portfolio": ["Art", "Card", "Badge", "Tabs", "Divider", "Grid"],
    "landing": ["Accordion", "StatCard", "Badge", "Divider", "Art"],
    "other": ["Input", "EmptyState", "Alert", "Badge", "Tabs"],
}

MANIFEST = Path(__file__).resolve().parents[2] / "daedalus-starter" / "COMPONENT-MANIFEST.json"


@dataclass
class Selection:
    site_type: str
    components: list[dict] = field(default_factory=list)
    sheet: str = ""
    sheet_bytes: int = 0
    # Recorded per run so the exposure is measurable: total selected, and how many the task's own
    # site type contributed beyond the essentials.
    count: int = 0
    genre_specific: int = 0
    dropped_unknown: list[str] = field(default_factory=list)

    def manifest_names(self) -> list[str]:
        return [c["name"] for c in self.components]


def load_manifest(path: Path = MANIFEST) -> dict:
    if not path.exists():
        raise FileNotFoundError(f"component manifest not found at {path}")
    return json.loads(path.read_text())


def _props_line(component: dict, limit: int = 5) -> str:
    """Documented props with their defaults, plus variants — no code, no examples."""
    props = component.get("props", {}) or {}
    bits = []
    for name, spec in list(props.items())[:limit]:
        default = spec.get("default")
        if default not in (None, ""):
            bits.append(f"{name}={default}")
        else:
            bits.append(name)
    variants = component.get("variants") or []
    sizes = component.get("sizes") or []
    parts = []
    if bits:
        parts.append("props: " + ", ".join(bits))
    if variants:
        parts.append("variants: " + "|".join(variants))
    if sizes:
        parts.append("sizes: " + "|".join(sizes))
    return "; ".join(parts)


def select(site_type: str = "other", *, manifest: dict | None = None,
           max_components: int = MAX_COMPONENTS) -> Selection:
    """Choose at most `max_components` components for a site type, and render the usage sheet."""
    manifest = manifest or load_manifest()
    by_name = {c["name"]: c for c in manifest.get("components", [])}

    order: list[str] = []
    for name in ESSENTIALS + BY_SITE.get(site_type, BY_SITE["other"]):
        if name not in order:
            order.append(name)

    selected, dropped = [], []
    for name in order:
        component = by_name.get(name)
        if component is None:
            dropped.append(name)          # never advertise something the library does not export
            continue
        selected.append(component)
        if len(selected) >= max_components:
            break

    essentials = set(ESSENTIALS)
    genre_specific = sum(1 for c in selected if c["name"] not in essentials)

    lines = [
        f"COMPONENT LIBRARY — {len(selected)} components are available for this task.",
        "Import them from '@/components/ui'. Use the documented props and variants; the library is",
        "protected (do not edit it). Build anything else you need under src/components/generated/.",
        "",
    ]
    for c in selected:
        # One separator per line: a description's own em dash would otherwise read as structure.
        desc = (c.get("description") or "").strip().rstrip(".").replace("—", "-")
        if len(desc) > 100:
            desc = desc[:97].rstrip() + "..."
        line = f"- {c['name']}: {desc}" if desc else f"- {c['name']}"
        extras = _props_line(c)
        if extras:
            line += f" — {extras}"
        lines.append(line)

    sheet = "\n".join(lines) + "\n"
    # Hard cap: drop trailing component lines (never the header) until the sheet fits the budget.
    while len(sheet.encode()) > MAX_SHEET_BYTES and selected:
        removed = selected.pop()
        prefix = f"- {removed['name']}:"
        lines = [ln for ln in lines if not ln.startswith(prefix)]
        sheet = "\n".join(lines) + "\n"

    return Selection(site_type=site_type, components=selected, sheet=sheet,
                     sheet_bytes=len(sheet.encode()), count=len(selected),
                     genre_specific=genre_specific, dropped_unknown=dropped)


def summarize(selection: Selection) -> dict:
    """The record stored on the run: what was exposed, and how much text it cost."""
    return {
        "site_type": selection.site_type,
        "components_shown": selection.count,
        "genre_specific": selection.genre_specific,
        "sheet_bytes": selection.sheet_bytes,
        "names": selection.manifest_names(),
        "dropped_unknown": selection.dropped_unknown,
        "max_components": MAX_COMPONENTS,
        "max_sheet_bytes": MAX_SHEET_BYTES,
        "example_included": False,
    }
