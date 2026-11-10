#!/usr/bin/env python3
"""Build the static Stage 10 sweep gallery (no model calls).

One card per COMPLETED sweep run (set=dev): arm / task / trial, valid, smoke_fraction,
plus a screenshot and a link to open the built app.

  python tools_cli/gallery.py [--no-shots] [--runs DIR] [--out DIR]

Screenshots need playwright's chromium (already installed) and take a few seconds each;
`--no-shots` reuses whatever shots already exist. The apps must be opened through
`tools_cli/serve_apps.py` because a Vite build references its assets with absolute paths
(`/assets/...`), which file:// cannot resolve.
"""

from __future__ import annotations

import argparse
import html
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent.parent          # agent-system/
sys.path.insert(0, str(HERE))
from daedalus_agent import config as cfg               # noqa: E402

sys.path.insert(0, str(cfg.EVALUATION_AGENT_DIR))

SWEEP_ARMS = ["B", "D", "A1", "A2"]
TRIAL_DIR_RE = __import__("re").compile(r"^trial-(\d+)$")


def completed_runs(runs_root: Path) -> list[dict]:
    """Every finished sweep run: a plain trial-<N> dir with summary.json and a run_end event."""
    out = []
    for tj in sorted(Path(runs_root).glob("*/*/trial-*/trial.json")):
        m = TRIAL_DIR_RE.match(tj.parent.name)
        if not m:
            continue
        rec = json.loads(tj.read_text())
        if rec.get("set") != "dev":
            continue
        if not (tj.parent / "summary.json").exists():
            continue
        trace = tj.parent / "trace.jsonl"
        if not (trace.exists() and '"run_end"' in trace.read_text(errors="replace")):
            continue
        frac = rec.get("smoke_fraction")
        out.append({
            "arm": rec.get("arm"), "task": rec.get("task_id") or rec.get("prompt_id"),
            "trial": int(rec.get("trial") or m.group(1)),
            "site_type": rec.get("site_type"), "status": rec.get("status"),
            "valid": bool(rec.get("valid")), "smoke_fraction": frac,
            "smoke_score": rec.get("smoke_score"), "smoke_applicable": rec.get("smoke_applicable"),
            "smoke_not_found": rec.get("smoke_not_found"),
            "failure_stage": rec.get("failure_stage"),
            "model_calls": rec.get("model_calls"),
            "minutes": round((rec.get("wall_seconds") or 0) / 60.0, 2),
            "dir": tj.parent, "dist": tj.parent / "final" / "dist",
        })
    out.sort(key=lambda r: (r["task"], r["trial"], SWEEP_ARMS.index(r["arm"])
                            if r["arm"] in SWEEP_ARMS else 9))
    return out


def shoot(dist: Path, png: Path) -> str:
    """Screenshot an app's dist (served from its own root, so /assets/... resolve)."""
    import smoke_v2
    from playwright.sync_api import sync_playwright
    png.parent.mkdir(parents=True, exist_ok=True)
    with smoke_v2.serve(dist) as url:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            try:
                page = browser.new_page(viewport={"width": 1280, "height": 800})
                page.goto(url, wait_until="load", timeout=20000)
                page.wait_for_timeout(500)
                page.screenshot(path=str(png))
            finally:
                browser.close()
    return "ok"


def render(runs: list[dict], shots_dir: Path, *, relative_shots: str) -> str:
    cards = []
    for r in runs:
        slug = f"{r['arm']}-{r['task']}-t{r['trial']}"
        shot = shots_dir / f"{slug}.png"
        frac = r["smoke_fraction"]
        frac_txt = "n/a" if frac is None else f"{frac:.3f} ({r['smoke_score']}/{r['smoke_applicable']})"
        valid_badge = ("badge ok", "valid") if r["valid"] else ("badge bad", "invalid")
        img = (f'<a href="{relative_shots}/{slug}.png"><img src="{relative_shots}/{slug}.png" '
               f'alt="{slug} screenshot" loading="lazy"></a>') if shot.exists() else \
              '<div class="noimg">no screenshot</div>'
        app = f"app/{r['arm']}/{r['task']}/t{r['trial']}/index.html"
        extra = "" if r["valid"] else f'<div class="fail">failure_stage: {html.escape(str(r["failure_stage"]))}</div>'
        cards.append(f"""<article class="card">
  <header><span class="arm">{html.escape(r['arm'])}</span>
    <span class="task">{html.escape(str(r['task']))}</span>
    <span class="trial">trial {r['trial']}</span></header>
  {img}
  <div class="meta">
    <span class="{valid_badge[0]}">{valid_badge[1]}</span>
    <span class="frac">smoke_fraction {frac_txt}</span>
    <span class="dim">{html.escape(str(r['site_type']))} · {r['model_calls']} calls · {r['minutes']} min
      · NOT_FOUND {r['smoke_not_found']}</span>
    {extra}
  </div>
  <footer><a href="{app}">open app</a>
    <code>{html.escape(str(r['dist']))}</code></footer>
</article>""")
    n_valid = sum(1 for r in runs if r["valid"])
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<title>Daedalus dev sweep — gallery ({len(runs)} runs)</title>
<style>
  :root {{ color-scheme: dark; }}
  body {{ margin:0; padding:24px; background:#111318; color:#e7e9ee;
         font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif; }}
  h1 {{ font-size:18px; margin:0 0 4px; }}
  .sub {{ color:#9aa3b2; margin-bottom:20px; }}
  .grid {{ display:grid; gap:16px; grid-template-columns:repeat(auto-fill,minmax(300px,1fr)); }}
  .card {{ background:#181b22; border:1px solid #262a33; border-radius:10px; overflow:hidden;
          display:flex; flex-direction:column; }}
  .card header {{ display:flex; gap:8px; align-items:baseline; padding:10px 12px;
                 border-bottom:1px solid #262a33; }}
  .arm {{ font-weight:700; letter-spacing:.02em; }}
  .task {{ color:#c8cdd8; }}
  .trial {{ color:#8a93a3; margin-left:auto; font-variant-numeric:tabular-nums; }}
  .card img {{ display:block; width:100%; height:auto; background:#0b0d11; }}
  .noimg {{ padding:40px 12px; text-align:center; color:#69707d; background:#0b0d11; }}
  .meta {{ display:flex; flex-wrap:wrap; gap:8px; padding:10px 12px; align-items:center; }}
  .badge {{ padding:2px 8px; border-radius:999px; font-weight:600; font-size:12px; }}
  .badge.ok {{ background:#12351f; color:#7ee2a8; border:1px solid #1e5c37; }}
  .badge.bad {{ background:#3a1518; color:#ff9aa2; border:1px solid #6b2229; }}
  .frac {{ font-variant-numeric:tabular-nums; }}
  .dim {{ color:#8a93a3; font-size:12px; width:100%; }}
  .fail {{ color:#ff9aa2; font-size:12px; }}
  footer {{ padding:10px 12px; border-top:1px solid #262a33; display:flex; gap:10px;
           align-items:center; flex-wrap:wrap; }}
  a {{ color:#8ab4ff; }}
  code {{ color:#8a93a3; font-size:11px; word-break:break-all; }}
</style></head>
<body>
<h1>Daedalus dev sweep — {len(runs)} completed runs</h1>
<div class="sub">arms B, D, A1, A2 · set=dev · Ollama {html.escape(cfg.load_config().ollama_version_pin)}
 · {n_valid} valid / {len(runs) - n_valid} invalid · smoke_fraction counts an invalid run as 0 in
 the aggregate means.<br>
Open the whole gallery with the bundled server (the apps need it — their build references
<code>/assets/…</code>): <code>python tools_cli/serve_apps.py</code></div>
<div class="grid">
{chr(10).join(cards)}
</div>
</body></html>
"""


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--runs", default=str(HERE / "runs"))
    ap.add_argument("--out", default=str(HERE / "gallery"))
    ap.add_argument("--no-shots", action="store_true")
    args = ap.parse_args(argv)

    out = Path(args.out)
    shots = out / "shots"
    runs = completed_runs(Path(args.runs))
    if not runs:
        print("no completed set=dev runs found")
        return 1

    made = skipped = failed = 0
    for r in runs:
        slug = f"{r['arm']}-{r['task']}-t{r['trial']}"
        png = shots / f"{slug}.png"
        if args.no_shots:
            continue
        if not r["dist"].joinpath("index.html").exists():
            skipped += 1
            continue
        try:
            shoot(r["dist"], png)
            made += 1
            print(f"  shot {slug}")
        except Exception as exc:
            failed += 1
            print(f"  shot {slug} FAILED: {type(exc).__name__}: {exc}")

    out.mkdir(parents=True, exist_ok=True)
    (out / "index.html").write_text(render(runs, shots, relative_shots="shots"))
    print(f"\nwrote {out/'index.html'} ({len(runs)} cards); shots: {made} new, "
          f"{skipped} skipped (no dist), {failed} failed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
