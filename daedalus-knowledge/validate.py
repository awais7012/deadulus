#!/usr/bin/env python3
"""Validate the knowledge base: schema, taxonomy membership, provenance and content quality.

No third-party dependency (the project's Python environment has none for JSON Schema), so the checks
below are written out explicitly — which also makes them readable as the *specification* of a good
entry. A failing check is a content bug, not a formatting preference.

  python3 validate.py                 # validate every entry
  python3 validate.py --coverage      # validate, then show coverage against the taxonomy plan
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ENTRIES = ROOT / "entries"
ID_RE = re.compile(r"^PB-[A-Z0-9]{2,8}-[0-9]{3}$")
URL_RE = re.compile(r"^https://[a-z0-9.-]+(\.[a-z]{2,})+(/[^\s]*)?$")

REQUIRED = ["id", "title", "category", "subcategory", "principle", "rationale", "when_to_apply",
            "implementation", "anti_patterns", "verification", "framework", "website_types",
            "trigger_keywords", "evidence_status", "version"]


def load_all() -> list[dict]:
    items = []
    for path in sorted(ENTRIES.glob("*.jsonl")):
        for lineno, line in enumerate(path.read_text().splitlines(), 1):
            line = line.strip()
            if not line or line.startswith("//"):
                continue
            try:
                entry = json.loads(line)
            except json.JSONDecodeError as exc:
                raise SystemExit(f"{path.name}:{lineno}: invalid JSON — {exc}") from exc
            entry["_file"] = f"{path.name}:{lineno}"
            items.append(entry)
    return items


def check_entry(entry: dict, taxonomy: dict) -> list[str]:
    where = entry.get("_file", entry.get("id", "?"))
    problems: list[str] = []

    for field in REQUIRED:
        if field not in entry:
            problems.append(f"{where}: missing required field '{field}'")
    if problems:
        return problems

    if not ID_RE.match(entry["id"]):
        problems.append(f"{where}: id '{entry['id']}' must match PB-<AREA>-<nnn>")
    if not (8 <= len(entry["title"]) <= 90):
        problems.append(f"{where}: title length {len(entry['title'])} outside 8..90")

    cats = {c["key"]: c for c in taxonomy["categories"]}
    if entry["category"] not in cats:
        problems.append(f"{where}: unknown category '{entry['category']}'")
    else:
        allowed = cats[entry["category"]]["subcategories"]
        if entry["subcategory"] not in allowed:
            problems.append(f"{where}: subcategory '{entry['subcategory']}' not in "
                            f"{cats[entry['category']]['key']} -> {allowed}")

    for key, minimum in (("when_to_apply", 2), ("implementation", 2), ("anti_patterns", 2),
                         ("verification", 1), ("trigger_keywords", 3), ("website_types", 1)):
        value = entry.get(key)
        if not isinstance(value, list) or len(value) < minimum:
            problems.append(f"{where}: '{key}' needs at least {minimum} item(s)")

    for i, step in enumerate(entry.get("implementation", [])):
        if len(step) < 10:
            problems.append(f"{where}: implementation[{i}] is too short to act on")

    for word in entry.get("trigger_keywords", []):
        if word != word.lower():
            problems.append(f"{where}: trigger keyword '{word}' must be lower-case")

    if entry["framework"] not in taxonomy["frameworks"]:
        problems.append(f"{where}: unknown framework '{entry['framework']}'")
    for site in entry.get("website_types", []):
        if site not in taxonomy["website_types"]:
            problems.append(f"{where}: unknown website type '{site}'")

    status = entry["evidence_status"]
    if status not in taxonomy["evidence_status"]:
        problems.append(f"{where}: unknown evidence_status '{status}'")
    urls = entry.get("source_urls", [])
    if status == "verified" and not urls:
        problems.append(f"{where}: evidence_status 'verified' requires at least one source_url")
    for url in urls:
        if not URL_RE.match(url):
            problems.append(f"{where}: source_url '{url}' is not a plain https URL")
        if url.rstrip("/").split("/")[-1].endswith(("?", "&")):
            problems.append(f"{where}: source_url '{url}' looks truncated")
    if status == "measured" and not entry.get("evidence"):
        problems.append(f"{where}: evidence_status 'measured' requires an 'evidence' field naming "
                        f"what in this project supports it")

    for i, ex in enumerate(entry.get("examples", [])):
        for field in ("caption", "language", "wrong", "right"):
            if not ex.get(field):
                problems.append(f"{where}: examples[{i}] missing '{field}'")
        if ex.get("wrong", "").strip() == ex.get("right", "").strip():
            problems.append(f"{where}: examples[{i}] 'wrong' and 'right' are identical")

    if "dev_tuned" in entry and not isinstance(entry["dev_tuned"], bool):
        problems.append(f"{where}: 'dev_tuned' must be true or false")

    for i, sig in enumerate(entry.get("error_signatures", [])):
        if len(sig) < 8:
            problems.append(f"{where}: error_signature[{i}] is too short to match reliably")

    if entry.get("version", 1) < 1:
        problems.append(f"{where}: version must be >= 1")
    return problems


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--coverage", action="store_true")
    args = ap.parse_args()

    taxonomy = json.loads((ROOT / "taxonomy.json").read_text())
    entries = load_all()
    problems: list[str] = []

    if not entries:
        print("no entries found")
        return 1

    seen_ids: dict[str, str] = {}
    seen_signatures: dict[str, str] = {}
    seen_keys: dict[str, str] = {}

    for entry in entries:
        problems += check_entry(entry, taxonomy)
        if not ID_RE.match(entry.get("id", "")):
            continue
        if entry["id"] in seen_ids:
            problems.append(f"duplicate id {entry['id']} ({seen_ids[entry['id']]} and {entry['_file']})")
        seen_ids[entry["id"]] = entry["_file"]

        for sig in entry.get("error_signatures", []):
            key = sig.strip().lower()
            if key in seen_signatures:
                problems.append(f"error signature duplicated between {entry['id']} and "
                                f"{seen_signatures[key]}: {sig!r}")
            seen_signatures[key] = entry["id"]

        key = entry["principle"].strip().lower()
        if key in seen_keys:
            problems.append(f"principle duplicated between {entry['id']} and {seen_keys[key]}")
        seen_keys[key] = entry["id"]

    by_cat = Counter(e["category"] for e in entries)
    by_status = Counter(e["evidence_status"] for e in entries)
    per_sub: dict[str, set] = defaultdict(set)
    for e in entries:
        per_sub[e["category"]].add(e["subcategory"])
    empty_sub = [c["key"] for c in taxonomy["categories"] if not per_sub.get(c["key"])]

    print(f"entries: {len(entries)}")
    print(f"by category: {json.dumps(dict(sorted(by_cat.items())), indent=None)}")
    print(f"by evidence_status: {dict(by_status)}")
    print(f"error signatures: {len(seen_signatures)} | examples: "
          f"{sum(len(e.get('examples', [])) for e in entries)}")

    if args.coverage:
        covered = sum(len(per_sub.get(c["key"], ())) for c in taxonomy["categories"])
        total = sum(len(c["subcategories"]) for c in taxonomy["categories"])
        print(f"subcategory coverage: {covered}/{total}")
        print(f"categories with no entries yet: {empty_sub or 'none'}")

    if problems:
        print(f"\n{len(problems)} problem(s):")
        for p in problems:
            print(f"  - {p}")
        return 1
    print("\nall entries valid")
    return 0


if __name__ == "__main__":
    sys.exit(main())
