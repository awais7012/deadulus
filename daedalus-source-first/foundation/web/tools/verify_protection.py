#!/usr/bin/env python3
"""Verify the frozen UI primitives are unmodified and the committed manifest is truthful."""
import argparse
import json
import shutil
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import generate_manifest as gm  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]


def verify(root: Path) -> list[str]:
    errors: list[str] = []
    protected, manifest = gm.build(root)
    committed_p = json.loads((root / "PROTECTED-FILES.json").read_text())
    committed_m = json.loads((root / "component-manifest.json").read_text())

    added = sorted(set(protected["files"]) - set(committed_p["files"]))
    removed = sorted(set(committed_p["files"]) - set(protected["files"]))
    if added:
        errors.append("unexpected new protected files: " + ", ".join(added))
    if removed:
        errors.append("missing protected files: " + ", ".join(removed))
    for name, sha in committed_p["files"].items():
        actual = protected["files"].get(name)
        if actual is not None and actual != sha:
            errors.append(f"modified protected file: {name}")
    if manifest != committed_m:
        errors.append("component manifest does not match source exports")
    return errors


def self_test() -> int:
    with tempfile.TemporaryDirectory() as tmp:
        stage = Path(tmp) / "web"
        (stage / "src").mkdir(parents=True)
        shutil.copytree(ROOT / "src" / "components" / "ui", stage / "src" / "components" / "ui")
        shutil.copyfile(ROOT / "PROTECTED-FILES.json", stage / "PROTECTED-FILES.json")
        shutil.copyfile(ROOT / "component-manifest.json", stage / "component-manifest.json")
        target = next(iter(sorted((stage / "src" / "components" / "ui").glob("*.tsx"))))
        target.write_text(target.read_text() + "\n// tampered\n")
        errors = verify(stage)
        if errors:
            print(f"self-test PASS: tampering detected ({errors[0]})")
            return 0
        print("self-test FAIL: tampering was not detected", file=sys.stderr)
        return 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", default=str(ROOT))
    parser.add_argument("--self-test", action="store_true")
    args = parser.parse_args()

    if args.self_test:
        return self_test()

    root = Path(args.root)
    errors = verify(root)
    if errors:
        print("protection check FAILED:")
        for error in errors:
            print(" -", error)
        return 1
    count = len(json.loads((root / "PROTECTED-FILES.json").read_text())["files"])
    print(f"protection check PASS: {count} protected files intact, manifest truthful")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
