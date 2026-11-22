#!/usr/bin/env python3
"""Generate the frozen-component manifest and hash manifest from source (single source of truth)."""
import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VERSION = "sf-web-v1"

EXPORT_DECL = re.compile(r"export\s+(?:async\s+)?(?:const|function|class)\s+([A-Za-z0-9_]+)")
EXPORT_TYPE = re.compile(r"export\s+(?:type|interface)\s+([A-Za-z0-9_]+)")
EXPORT_BLOCK = re.compile(r"export\s*\{([^}]*)\}", re.S)


def exports_of(text: str) -> list[str]:
    names = set(EXPORT_DECL.findall(text))
    names.update(EXPORT_TYPE.findall(text))
    for block in EXPORT_BLOCK.findall(text):
        for part in block.split(","):
            part = re.sub(r"^type\s+", "", part.strip())
            name = part.split(" as ")[-1].strip()
            if re.fullmatch(r"[A-Za-z0-9_]+", name):
                names.add(name)
    return sorted(names)


def build(root: Path):
    ui = root / "src" / "components" / "ui"
    files = sorted(p for p in ui.rglob("*") if p.is_file())
    protected = {
        p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest() for p in files
    }
    components = []
    for p in files:
        if p.suffix not in (".tsx", ".ts"):
            continue
        components.append(
            {
                "name": p.stem,
                "path": p.relative_to(root).as_posix(),
                "exports": exports_of(p.read_text()),
            }
        )
    return {"version": VERSION, "files": protected}, {"version": VERSION, "components": components}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="fail if the committed manifest is stale")
    args = parser.parse_args()

    protected, manifest = build(ROOT)
    if args.check:
        committed_p = json.loads((ROOT / "PROTECTED-FILES.json").read_text())
        committed_m = json.loads((ROOT / "component-manifest.json").read_text())
        if protected != committed_p or manifest != committed_m:
            print("manifest is stale; run tools/generate_manifest.py", file=sys.stderr)
            return 1
        print("manifest up to date")
        return 0

    (ROOT / "PROTECTED-FILES.json").write_text(json.dumps(protected, indent=2) + "\n")
    (ROOT / "component-manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"wrote {len(protected['files'])} protected files, {len(manifest['components'])} components")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
