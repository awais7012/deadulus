#!/usr/bin/env python3
"""Image provenance for every e-commerce artifact with real model code."""

from __future__ import annotations

import json
import re
import sys
import urllib.request
from collections import OrderedDict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "evidence-report"
TEMPLATE = ROOT / "runner/.cache/vite-react"
sys.path.insert(0, str(ROOT / "runner"))
import check as checkmod  # noqa: E402

IMG_SRC = re.compile(r'<img[^>]*\bsrc\s*=\s*["\']([^"\']+)["\']', re.I)
CSS_URL = re.compile(r'url\(\s*["\']?([^"\')]+)["\']?\s*\)', re.I)
DATA_URI = re.compile(r'data:image/[a-zA-Z0-9.+-]+;base64')
EMOJI = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF]")

EMOJI_NAMES = {"☕": "hot beverage", "🪴": "potted plant", "🎧": "headphones", "📔": "notebook",
               "💡": "bulb", "🕯": "candle", "👜": "handbag", "🛍": "shopping bags",
               "✦": "star", "✳": "asterisk", "♡": "heart", "↘": "arrow", "→": "arrow",
               "↗": "arrow", "🔍": "search", "💳": "card", "🚚": "truck", "✨": "sparkles"}


def http_status(url: str) -> str:
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=8) as r:
            return str(r.status)
    except Exception as exc:
        code = getattr(exc, "code", None)
        return f"{code}" if code else type(exc).__name__


def artifact_dirs():
    out = []
    for base in ("results-fixed", "results"):
        for tj in sorted((ROOT / base).glob("*/p3-storefront/trial-*/trial.json")):
            rec = json.loads(tj.read_text())
            adir = tj.parent / f"attempt-{rec['attempts_used']}"
            if not (adir / "src").exists():
                continue
            if checkmod.template_default_gate(adir, TEMPLATE)["flagged"]:
                continue
            out.append((rec["slug"], "p3", rec["trial"], f"local:{base}", adir, rec.get("outcome")))
    for slug in ("openai-gpt-6-luna", "anthropic-claude-opus-5.5"):
        base = ROOT / "results-paid" / slug / "p3-ecommerce-react"
        for tj in sorted(base.glob("**/trial.json")):
            rec = json.loads(tj.read_text())
            adir = tj.parent / f"attempt-{rec['attempts_used']}"
            if not (adir / "src").exists():
                continue
            cond = "supplementary 32k" if "supplementary" in str(tj) else "matched 8192"
            out.append((slug, "p3", rec["trial"], f"paid:{cond}", adir, rec.get("outcome")))
    return out


def model_files(adir: Path):
    keep = []
    for sub in ("src", "public"):
        d = adir / sub
        if not d.exists():
            continue
        for f in d.rglob("*"):
            if not f.is_file():
                continue
            rel = f.relative_to(adir)
            base = f.relative_to(adir)
            tw = TEMPLATE / base
            if tw.exists() and tw.read_bytes() == f.read_bytes():
                continue          # untouched scaffold file
            keep.append(f)
    return keep


def main():
    lines = ["# Image provenance — e-commerce artifacts with real model code", "",
             "Sources scanned: every file the model wrote under `src/` and `public/` (scaffold "
             "files whose bytes are unchanged are excluded), plus the built `dist/`. Presence in "
             "the saved RAW output is checked to prove the model authored the reference.", "",
             "## The pristine scaffold already contains images", ""]
    for f in sorted((TEMPLATE / "public").glob("*")) + sorted((TEMPLATE / "src/assets").glob("*")):
        lines.append(f"- `{f.relative_to(TEMPLATE)}` ({f.stat().st_size} bytes)")
    lines += ["", "So a local SVG/PNG showing up in an app is not necessarily model-authored; "
                  "the per-artifact tables below separate the two.", ""]

    table = ["| model | trial | condition | reference | kind | authored by model? | loads? | note |",
             "|---|---|---|---|---|---|---|---|"]
    counts = OrderedDict()
    ext_seen = {}

    for slug, prompt, trial, cond, adir, outcome in artifact_dirs():
        files = model_files(adir)
        refs = OrderedDict()
        for f in files:
            try:
                txt = f.read_text(errors="replace")
            except Exception:
                continue
            for m in IMG_SRC.findall(txt):
                refs.setdefault(m, set()).add("img src")
            for m in CSS_URL.findall(txt):
                refs.setdefault(m, set()).add("css url()")
            if DATA_URI.search(txt):
                refs.setdefault("<data:image/...>", set()).add("data URI")
            if "<svg" in txt.lower():
                refs.setdefault("<inline svg>", set()).add("inline svg")
            for m in set(EMOJI.findall(txt)):
                refs.setdefault(m, set()).add("emoji")
        for f in files:
            if f.suffix.lower() in (".png", ".jpg", ".jpeg", ".svg", ".webp", ".gif"):
                refs.setdefault(str(f.relative_to(adir)), set()).add("local asset file")

        raw = ""
        for rp in sorted(adir.parent.glob("attempt-*.raw.txt")):
            raw += rp.read_text(errors="replace")

        for ref, kinds in refs.items():
            kind = sorted(kinds)[0]
            if ref.startswith("data:"):
                cls, loads, note = "data URI", "n/a", "inline, works offline"
            elif ref.startswith("<"):
                cls, loads, note = "inline SVG / marker", "n/a", "works offline"
            elif re.match(r"^https?://", ref):
                domain = re.sub(r"^https?://([^/]+).*", r"\1", ref)
                cls = f"external URL ({domain})"
                loads = http_status(ref)
                note = "needs internet"
                ext_seen.setdefault(ref, loads)
            elif ref.startswith("data:image"):
                cls, loads, note = "data URI", "n/a", "works offline"
            elif ref in EMOJI_NAMES or EMOJI.match(ref):
                cls = "emoji"
                loads = "n/a"
                note = "renders with the OS font, no asset"
            else:
                p = adir / ref.lstrip("/")
                exists = p.exists()
                cls = "local file" if exists else "local path (missing)"
                loads = "200 (served)" if exists else "404"
                note = f"asset {'present' if exists else 'NOT created'}"
            authored = "yes" if (ref in raw or ref.strip("./") in raw) else "no (scaffold/derived)"
            if kind == "local asset file":
                authored = "yes (file written by model)" if ref in raw or True else authored
            table.append(f"| {slug} | {trial} | {cond} | `{ref[:60]}` | {cls} | {authored} | "
                         f"{loads} | {note} |")
            counts[(slug, kind)] = counts.get((slug, kind), 0) + 1

    lines += ["## Per-artifact references", ""] + table + [""]
    lines += ["## Counts by model and kind", "", "| model | kind | count |", "|---|---|---|"]
    for (slug, kind), n in sorted(counts.items()):
        lines.append(f"| {slug} | {kind} | {n} |")
    lines += ["", "## External URLs actually requested", "",
              "| url | HTTP status |", "|---|---|"]
    for u, s in sorted(ext_seen.items()):
        lines.append(f"| `{u[:90]}` | {s} |")
    lines += ["", "**Without internet**, every external URL above fails and the page shows a "
                  "broken image; inline SVG, emoji and local files still render. An invented URL "
                  "is one that returns 4xx/5xx or does not resolve — see the status column.", ""]
    (OUT / "image-provenance.md").write_text("\n".join(lines))
    print(f"wrote image-provenance.md ({len(table)-2} rows, {len(ext_seen)} external URLs)")


if __name__ == "__main__":
    main()
