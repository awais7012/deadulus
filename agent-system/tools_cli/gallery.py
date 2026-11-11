#!/usr/bin/env python3
"""Build the static Stage 10 sweep gallery (no model calls).

One card per COMPLETED sweep run (set=dev): arm / task / trial, valid, smoke_fraction, a
screenshot and an "open app" link. The link is `http://127.0.0.1:<APP_PORT_BASE + index>/`,
i.e. the app's own server started by tools_cli/serve_apps.py — a Vite build references
`/assets/...` absolutely, so the app MUST be served with its `final/dist` as the root (see
tools_cli/app_server.py for why).

  python tools_cli/gallery.py [--no-shots] [--runs DIR] [--out DIR]

Screenshots are taken THROUGH that same served URL (one temporary server per app, on the same
port the card links to), so a shot is proof the served app renders. Needs playwright's
chromium. `--no-shots` re-renders the HTML only.
"""

from __future__ import annotations

import argparse
import html
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.path.insert(0, str(HERE.parent))                    # agent-system/ for daedalus_agent

from app_server import (GALLERY_DIR, RUNS_ROOT, app_url,  # noqa: E402
                        completed_runs, port_for, start_app_server)

from daedalus_agent import config as cfg                # noqa: E402


def shoot(url: str, dist: Path, png: Path, port: int) -> str:
    """Screenshot `url` — served, on `port`, with `dist` as the root (exactly what a card links to)."""
    from playwright.sync_api import sync_playwright
    png.parent.mkdir(parents=True, exist_ok=True)
    httpd = None
    try:
        httpd = start_app_server(dist, port)
    except OSError:
        httpd = None            # a server is already listening there; use it
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            try:
                page = browser.new_page(viewport={"width": 1280, "height": 800})
                errors = []
                page.on("console", lambda m: errors.append(m.text[:120]) if m.type == "error" else None)
                page.goto(url, wait_until="load", timeout=20000)
                page.wait_for_timeout(500)
                page.screenshot(path=str(png))
                return "ok" if not errors else f"ok ({len(errors)} console error(s))"
            finally:
                browser.close()
    finally:
        if httpd is not None:
            httpd.shutdown()
            httpd.server_close()


def render(runs: list[dict], shots_dir: Path, *, relative_shots: str, gallery_port: int) -> str:
    cards = []
    for i, r in enumerate(runs):
        cond_name = r.get("condition")
        slug = (f"{r['arm']}-{r['task']}-t{r['trial']}" if not cond_name
                else f"hosted-{r['arm']}-{r['task']}-t{r['trial']}")
        cond = (f'<span class="cond">{html.escape(cond_name)}</span>' if cond_name else "")
        shot = shots_dir / f"{slug}.png"
        frac = r["smoke_fraction"]
        frac_txt = "n/a" if frac is None else f"{frac:.3f} ({r['smoke_score']}/{r['smoke_applicable']})"
        valid_badge = ("badge ok", "valid") if r["valid"] else ("badge bad", "invalid")
        img = (f'<a href="{relative_shots}/{slug}.png"><img src="{relative_shots}/{slug}.png" '
               f'alt="{slug} screenshot" loading="lazy"></a>') if shot.exists() else \
              '<div class="noimg">no screenshot</div>'
        app = app_url(i)
        extra = "" if r["valid"] else f'<div class="fail">failure_stage: {html.escape(str(r["failure_stage"]))}</div>'
        cards.append(f"""<article class="card">
  <header><span class="arm">{html.escape(r['arm'])}</span>{cond}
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
  <footer><a href="{app}">open app</a><span class="dim">port {port_for(i)}</span>
    <code>{html.escape(str(r['dist']))}</code></footer>
</article>""")
    n_valid = sum(1 for r in runs if r["valid"])
    served = sum(1 for r in runs if (r["dist"] / "index.html").exists())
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
  .dim {{ color:#8a93a3; font-size:12px; }}
  .cond {{ background:#2a2140; color:#c9b6ff; border:1px solid #4b3a75; border-radius:999px;
          padding:1px 7px; font-size:11px; }}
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
<b>The "open app" links need the server running</b> ({served} of {len(runs)} runs have a built app):
<code>python tools_cli/serve_apps.py</code> → this gallery at
<code>http://127.0.0.1:{gallery_port}/</code>, each app on its own port (8100 + index, printed on
every card). The screenshots below were taken through those served URLs.</div>
<div class="grid">
{chr(10).join(cards)}
</div>
</body></html>
"""


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--runs", default=str(RUNS_ROOT))
    ap.add_argument("--out", default=str(GALLERY_DIR))
    ap.add_argument("--no-shots", action="store_true")
    ap.add_argument("--gallery-port", type=int, default=None)
    ap.add_argument("--include-hosted", action="store_true",
                    help="also show the Stage 12 hosted runs, labelled as a separate condition")
    ap.add_argument("--hosted-root", default=None)
    args = ap.parse_args(argv)

    from app_server import GALLERY_PORT as DEFAULT_GALLERY_PORT
    gallery_port = args.gallery_port or DEFAULT_GALLERY_PORT

    out = Path(args.out)
    shots = out / "shots"
    runs = completed_runs(Path(args.runs))
    if args.include_hosted:
        from app_server import HOSTED_BASE, HOSTED_CONDITION, HOSTED_ROOT, hosted_conditions
        if args.hosted_root:                       # one explicit root
            hroot = Path(args.hosted_root)
            runs = runs + completed_runs(hroot, condition=f"hosted-{hroot.name}")
        else:                                      # every hosted condition, each labelled
            conds = hosted_conditions() or [(HOSTED_ROOT, HOSTED_CONDITION)]
            for root, label in conds:
                runs = runs + completed_runs(root, condition=label)
    if not runs:
        print("no completed set=dev runs found")
        return 1

    made = skipped = failed = 0
    for i, r in enumerate(runs):
        # the hosted condition must not overwrite a local screenshot: prefix its slug
        slug = (f"{r['arm']}-{r['task']}-t{r['trial']}" if not r.get("condition")
                else f"hosted-{r['arm']}-{r['task']}-t{r['trial']}")
        if args.no_shots:
            continue
        if not (r["dist"] / "index.html").exists():
            skipped += 1
            continue
        try:
            note = shoot(app_url(i), r["dist"], shots / f"{slug}.png", port_for(i))
            made += 1
            print(f"  shot {slug} via {app_url(i)}  {note}")
        except Exception as exc:
            failed += 1
            print(f"  shot {slug} FAILED: {type(exc).__name__}: {exc}")

    out.mkdir(parents=True, exist_ok=True)
    (out / "index.html").write_text(render(runs, shots, relative_shots="shots",
                                           gallery_port=gallery_port))
    print(f"\nwrote {out/'index.html'} ({len(runs)} cards); shots: {made} new, "
          f"{skipped} skipped (no dist), {failed} failed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
