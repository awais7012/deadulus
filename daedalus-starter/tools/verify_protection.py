#!/usr/bin/env python3
"""Verify the protected library, the manifest, and the ownership boundary.

Three checks, all evidence-based (no claims about what "should" be true):

1. PROTECTED FILES — every file in PROTECTED-FILES.json must hash to the recorded value. A generated
   run that rewrites a protected component is detected here, not discovered later.
2. MANIFEST TRUTH — every component named in COMPONENT-MANIFEST.json must exist as an export in the
   file the manifest points at, and every prop the manifest lists must appear in that file's source.
   A manifest that promises a prop the code does not read is a bug in the manifest.
3. OWNERSHIP — nothing outside `src/components/generated/**` may import FROM the generated zone (that
   would make a protected or shared module depend on model-owned code), and `src/components/ui/**` may
   not import from `src/components/shared/**` (the dependency direction is shared -> ui only).

  python3 tools/verify_protection.py [--quiet] [--restore]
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
HASHES = ROOT / "PROTECTED-FILES.json"
MANIFEST = ROOT / "COMPONENT-MANIFEST.json"


def sha256(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def check_hashes() -> list[str]:
    problems = []
    if not HASHES.exists():
        return ["PROTECTED-FILES.json is missing (run tools/generate_manifest.py)"]
    data = json.loads(HASHES.read_text())
    for entry in data.get("files", []):
        path = ROOT / entry["path"]
        if not path.exists():
            problems.append(f"missing protected file: {entry['path']}")
        elif sha256(path) != entry["sha256"]:
            problems.append(f"PROTECTED FILE MODIFIED: {entry['path']}")
    return problems


def check_manifest() -> list[str]:
    problems = []
    if not MANIFEST.exists():
        return ["COMPONENT-MANIFEST.json is missing"]
    data = json.loads(MANIFEST.read_text())
    for comp in data.get("components", []):
        source = ROOT / comp["path"].replace("@/", "src/")
        if not source.exists():
            problems.append(f"{comp['name']}: manifest path does not exist ({comp['path']})")
            continue
        text = source.read_text()
        if not re.search(rf"^export\s+(?:async\s+)?(?:function|class|const)\s+{re.escape(comp['name'])}\b",
                         text, re.M):
            problems.append(f"{comp['name']}: not exported by {comp['path']}")
        for prop in comp.get("props", {}):
            if prop in ("children", "rest"):
                continue
            if not re.search(rf"\b{re.escape(prop)}\b", text):
                problems.append(f"{comp['name']}: manifest documents prop '{prop}' that the source never uses")
        for variant in comp.get("variants", []):
            if not re.search(rf"['\"]{re.escape(variant)}['\"]", text):
                problems.append(f"{comp['name']}: manifest lists variant '{variant}' not present in the source")
    return problems


def check_ownership() -> list[str]:
    problems = []
    src = ROOT / "src"
    for path in src.rglob("*.js*"):
        rel = path.relative_to(ROOT).as_posix()
        text = path.read_text(errors="replace")
        if "components/ui/" in rel and re.search(r"from\s+['\"][^'\"]*components/shared", text):
            problems.append(f"{rel}: protected code must not import from the controlled zone")
        if "components/generated/" not in rel and re.search(r"from\s+['\"][^'\"]*components/generated", text):
            problems.append(f"{rel}: only the generated zone may import from the generated zone")
    return problems


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--quiet", action="store_true")
    ap.add_argument("--restore", action="store_true",
                    help="report only; restoring a tampered file is the harness's job, not the verifier's")
    args = ap.parse_args()

    problems = check_hashes() + check_manifest() + check_ownership()
    if problems:
        print("PROTECTION VERIFICATION FAILED")
        for p in problems:
            print(f"  - {p}")
        return 1

    data = json.loads(MANIFEST.read_text())
    if not args.quiet:
        print(f"protected files intact: {len(json.loads(HASHES.read_text())['files'])}")
        print(f"manifest truthful: {data['counts']['components']} components "
              f"{data['counts']['by_category']}")
        print("ownership boundary respected: ui -> shared is not imported; only generated may use generated")
    return 0


if __name__ == "__main__":
    sys.exit(main())
