"""Retrieve local React examples with directly imported, present photography."""
import argparse
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
PHOTO = re.compile(r'import\s+\w+\s+from\s+["\']([^"\']+\.(?:jpg|jpeg|webp|png))["\']')
WORDS = re.compile(r"[a-z]{3,}")


def candidates(query):
    terms = set(WORDS.findall(query.lower()))
    results = []
    for src in sorted(ROOT.glob("*/src")):
        for file in sorted(src.rglob("*.tsx")):
            code = file.read_text(errors="replace")
            matches = terms.intersection(WORDS.findall(code.lower()))
            if not matches:
                continue
            assets = []
            for ref in PHOTO.findall(code):
                path = src / ref[2:] if ref.startswith("@/") else file.parent / ref
                path = path.resolve()
                if path.is_relative_to(src) and path.is_file():
                    assets.append(str(path.relative_to(ROOT)))
            if assets:
                lines = [s.strip()[:220] for s in code.splitlines() if terms.intersection(WORDS.findall(s.lower()))]
                results.append(dict(source=str(file.relative_to(ROOT)), sha256=hashlib.sha256(file.read_bytes()).hexdigest(),
                                    terms=sorted(matches), assets=assets, excerpts=lines[:5]))
    return sorted(results, key=lambda row: (-len(row["terms"]), -len(row["assets"]), row["source"]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("query")
    print(json.dumps(candidates(parser.parse_args().query)[:5], indent=2))
