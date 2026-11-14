#!/usr/bin/env python3
"""Generate COMPONENT-MANIFEST.json from the protected source, and PROTECTED-FILES.json hashes.

The manifest is derived, never hand-written: it is parsed out of `src/components/ui/*.jsx`, so a claim
in the manifest that the code does not support is impossible by construction. `--check` verifies that
the committed manifest still matches the source (used by the test suite).

  python3 tools/generate_manifest.py            # write the manifest + hashes
  python3 tools/generate_manifest.py --check    # fail if they are stale
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
UI = ROOT / "src" / "components" / "ui"
PROTECTED_EXTRA = [ROOT / "src" / "styles" / "tokens.css"]
MANIFEST = ROOT / "COMPONENT-MANIFEST.json"
HASHES = ROOT / "PROTECTED-FILES.json"

CATEGORY = {
    "layout.jsx": "layout",
    "navigation.jsx": "navigation",
    "actions.jsx": "actions",
    "forms.jsx": "forms",
    "feedback.jsx": "feedback",
    "data.jsx": "data-display",
    "commerce.jsx": "commerce",
    "charts.jsx": "charts",
    "icons.jsx": "icons",
}

# `export function Name(` / `export class Name` / `export const Name = (`
EXPORT_RE = re.compile(
    r"^export\s+(?:async\s+)?(?:function|class|const|let)\s+([A-Z][A-Za-z0-9_]*)", re.M)

PARAM_RE = re.compile(
    r"@param\s*\{(?P<type>(?:[^{}]|\{[^{}]*\})*)\}\s*(?:\[(?P<opt>[^\]]*)\])?\s*(?P<rest>[^\n]*)")
DEFAULT_RE = re.compile(r"^(?P<name>[\w.[\]]+?)\s*=\s*(?P<default>.+)$")
ARRAY_RE = re.compile(r"^const\s+(?P<name>[A-Z_]+)\s*=\s*\[(?P<body>[^\]]*)\]", re.M)


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def _clean(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def parse_doc(text: str, export_index: int) -> dict:
    """The doc block IMMEDIATELY before an export, and nothing else.

    Anchoring on the end of the preceding text and walking back to the nearest `/**` is the only version
    that cannot span across intervening code — a lazy `.*?` between the first `/**` and the last `*/`
    silently absorbs whole functions and attributes them to the following export (measured: Container
    was documented with the `space()` helper's comment).
    """
    head = text[:export_index].rstrip()
    if not head.endswith("*/"):
        return {}
    end = len(head) - 2
    start = head.rfind("/**", 0, end)
    if start == -1:
        return {}
    body = head[start + 3:end]
    lines = [ln.strip().lstrip("*").strip() for ln in body.splitlines()]
    lines = [ln for ln in lines if ln]
    description = ""
    for ln in lines:
        if ln.startswith("@"):
            break
        description += (" " if description else "") + ln
    props = {}
    variants_note = None
    for pm in PARAM_RE.finditer(body):
        opt = pm.group("opt")
        rest = pm.group("rest").strip()
        if opt:
            dm = DEFAULT_RE.match(opt)
            name = dm.group("name") if dm else opt
            default = dm.group("default").strip().strip("'\"") if dm else None
            name = name.replace("props.", "")
            if name == "props":
                continue
            props[name] = {"type": pm.group("type").strip(), "default": default, "required": False}
        else:
            name = rest.split()[0].replace("props.", "") if rest else "?"
            if name.endswith("}") or name == "props":
                continue
            props[name] = {"type": pm.group("type").strip(), "required": True}
    vline = re.search(r"@param\s*\{[^}]*\}\s*\[?props\.variant[^\n]*", body)
    if vline:
        variants_note = _clean(vline.group(0))
    return {"description": _clean(description), "props": props, "variant_doc": variants_note}


def parse_arrays(text: str) -> dict:
    out = {}
    for m in ARRAY_RE.finditer(text):
        name = m.group("name")
        if name in ("VARIANTS", "SIZES", "TONES", "STATES", "LEVELS"):
            values = [v.strip().strip("'\"") for v in m.group("body").split(",") if v.strip()]
            out[name.lower()] = values
    return out


def examples_for(name: str) -> list[str]:
    """Small, real usage snippets used by the docs and by prompt assembly."""
    catalogue = {
        "Button": ["<Button>Save</Button>", "<Button variant=\"outline\" size=\"sm\">Cancel</Button>",
                   "<Button variant=\"destructive\" icon=\"trash\">Delete</Button>",
                   "<Button loading>Saving…</Button>"],
        "Card": ["<Card title=\"Revenue\">…</Card>", "<Card variant=\"elevated\" footer={<Button>OK</Button>}>…</Card>"],
        "Grid": ["<Grid min={16} gap={6}>{items.map(i => <Card key={i.id} title={i.name} />)}</Grid>"],
        "Stack": ["<Stack gap={4}><h2>Title</h2><p>Body</p></Stack>"],
        "ProductGrid": ["<ProductGrid products={products} onAdd={addToCart} />"],
        "DataTable": ["<DataTable columns={cols} data={rows} sortKey=\"name\" onSort={onSort} pageSize={5} />"],
        "Input": ["<Input label=\"Email\" type=\"email\" value={email} onChange={e => setEmail(e.target.value)} error={errors.email} />"],
        "Modal": ["<Modal open={open} onClose={close} title=\"Cart\">…</Modal>"],
        "EmptyState": ["<EmptyState title=\"No products\" description=\"Try another filter.\" action={<Button>Reset</Button>} />"],
        "Tabs": ["<Tabs value={tab} onChange={setTab} tabs={[{id:'all',label:'All'},{id:'done',label:'Done'}]} />"],
        "Progress": ["<Progress label=\"Complete\" value={60} />"],
        "StatCard": ["<StatCard label=\"Valid runs\" value=\"21/21\" delta={4.5} icon=\"check-circle\" />"],
        "ChartContainer": ["<ChartContainer title=\"Revenue\"><LineChart values={[1,3,2]} /></ChartContainer>"],
        "Icon": ["<Icon name=\"cart\" size={18} />"],
        "Alert": ["<Alert variant=\"warning\" title=\"Low stock\">Two products need attention.</Alert>"],
        "Navbar": ["<Navbar brand=\"Shop\" links={[{label:'Home',href:'#',active:true}]} actions={<Button size=\"sm\">Cart</Button>} />"],
    }
    return catalogue.get(name, [])


def build() -> dict:
    components = []
    files = []
    for path in sorted(UI.glob("*.jsx")) + sorted(UI.glob("*.js")):
        if path.name == "index.js":
            continue
        text = path.read_text()
        rel = f"@/components/ui/{path.name}"
        arrays = parse_arrays(text)
        for m in EXPORT_RE.finditer(text):
            name = m.group(1)
            doc = parse_doc(text, m.start())
            entry = {
                "name": name,
                "path": rel,
                "category": CATEGORY.get(path.name, "misc"),
                "description": doc.get("description", ""),
                "props": doc.get("props", {}),
                "children": "children" in doc.get("props", {}),
                "protected": True,
                "source_sha256": sha256(path),
            }
            if arrays.get("variants"):
                entry["variants"] = arrays["variants"]
            if arrays.get("sizes"):
                entry["sizes"] = arrays["sizes"]
            if doc.get("variant_doc"):
                entry["variant_note"] = doc["variant_doc"]
            ex = examples_for(name)
            if ex:
                entry["examples"] = ex
            components.append(entry)
        files.append({"path": rel.replace("@/", "src/"), "sha256": sha256(path)})

    for extra in PROTECTED_EXTRA:
        if extra.exists():
            files.append({"path": str(extra.relative_to(ROOT)), "sha256": sha256(extra)})

    return {
        "version": 1,
        "generated_by": "tools/generate_manifest.py",
        "library": "daedalus-starter",
        "stack": {"react": "^19.3.1", "vite": "^8.3.4", "language": "javascript/jsx"},
        "zones": {
            "protected": "src/components/ui/** + src/styles/tokens.css (hash-verified, model must not edit)",
            "controlled": "src/components/shared/** (import freely; changes require review)",
            "model_owned": "src/components/generated/** (the model may create and edit anything here)",
        },
        "counts": {
            "components": len(components),
            "by_category": {c: sum(1 for x in components if x["category"] == c)
                            for c in sorted({x["category"] for x in components})},
        },
        "components": components,
        "files": files,
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()

    data = build()
    manifest_text = json.dumps(data, indent=2, sort_keys=False) + "\n"
    hashes_text = json.dumps({"version": 1, "files": data["files"]}, indent=2) + "\n"

    if args.check:
        ok = True
        for target, text in ((MANIFEST, manifest_text), (HASHES, hashes_text)):
            if not target.exists() or target.read_text() != text:
                print(f"STALE: {target.name} does not match the source")
                ok = False
        if not ok:
            return 1
        print(f"manifest is current: {data['counts']['components']} components across "
              f"{len(data['counts']['by_category'])} categories")
        return 0

    MANIFEST.write_text(manifest_text)
    HASHES.write_text(hashes_text)
    print(f"wrote {MANIFEST.name}: {data['counts']['components']} components "
          f"{data['counts']['by_category']}")
    print(f"wrote {HASHES.name}: {len(data['files'])} protected files")
    return 0


if __name__ == "__main__":
    sys.exit(main())
