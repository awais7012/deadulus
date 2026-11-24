#!/usr/bin/env python3
"""Stage 7b — ladder runner for R0 (arm B: the request only, no system prompt).
One-shot whole-project generation into the standard starter, starter extractor, up to 3 attempts with the VERBATIM
error only, build, the 12 behaviour checks, tamper detection, per-stage trace + viewer, failure classification.
Results are write-once under a new results root. `--stub` uses a fixed fixture response and must not touch any network.
"""
import argparse, hashlib, importlib.util, json, os, re, shutil, socket, subprocess, sys, time, urllib.request
from datetime import datetime, timezone
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
STARTER = Path.home()/"coding/fyp-research/daedalus-template"
RESULTS_ROOT = ROOT/"evidence/ladder-runs"
OLLAMA = "http://127.0.0.1:11434/api/generate"
MODEL = "qwen2.5-coder:7b"
WORDINGS = {"A": "Make an e-commerce website for a shirt shop.",
            "B": "Build a front-end online store that sells shirts.",
            "C": "Create a shirt shop website with a home page, a shop grid, product pages and a cart."}
CONTRACT = """You are working in a fresh Vite + React + TypeScript project (already created; react-router-dom installed;
Tailwind available). Build the requested front-end shop.

REQUEST: {request}

Return the full contents of every file you want to create or replace, each in its own fenced code block whose
first line is a comment with the path, for example // filepath: src/App.tsx. Use only react, react-dom and
react-router-dom plus plain CSS or Tailwind classes. No other packages. Do not give setup commands."""
FROZEN = ["src/lib/cart-core.ts", "src/lib/cart.tsx", "src/components/blocks/product-card.tsx"]

def read_config():
    cfg = json.loads((ROOT.parent/"agent-system/config/agent_config.json").read_text())
    return cfg
def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def tree_hash(root):
    out = {}
    for f in sorted(Path(root).rglob("*")):
        if f.is_file() and "node_modules" not in f.parts and "dist" not in f.parts:
            out[str(f.relative_to(root))] = sha(f)
    return out
def prompt_for(rung, wording, manifest=None, knowledge=None):
    body = CONTRACT.format(request=WORDINGS[wording])
    if rung == "R0": return body                      # arm B: no system prompt at all
    raise SystemExit(f"rung {rung} is not part of Stage 7b")

def call_ollama(prompt, seed=1):
    payload = json.dumps({"model": MODEL, "prompt": prompt, "stream": False,
                          "options": {"seed": seed, "temperature": 0, "num_ctx": 12288, "num_predict": 8192}}).encode()
    req = urllib.request.Request(OLLAMA, data=payload, headers={"content-type": "application/json"})
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=1800) as r:
        d = json.loads(r.read())
    return {"raw": d.get("response", ""), "tokens": d.get("eval_count"), "seconds": time.time() - t0, "model": MODEL}
def call_stub(prompt, seed=1):
    raw = (ROOT/"tests/fixtures/r0-stub-response.txt").read_text()
    return {"raw": raw, "tokens": None, "seconds": 0.0, "model": "stub-fixture"}

def extract(raw):
    """Starter extractor: fenced blocks whose first line is a path comment."""
    files = {}
    for m in re.finditer(r"```[a-zA-Z]*\s*\n\s*(?://|#|/\*)\s*filepath:\s*(\S+)\s*\n(.*?)```", raw, re.S):
        path, body = m.group(1).strip(), m.group(2)
        if path.startswith("/") or ".." in path.split("/"): continue
        files[path] = body
    return files

def classify(stages, build_ok, tamper):
    if build_ok and not tamper: return []          # nothing failed, so nothing to classify
    cats = []
    errs = " ".join((s.get("build") or {}).get("log_tail", "") for s in stages)
    if not any(s["extraction"] and s["extraction"].get("files") for s in stages): cats.append("format/extraction")
    if not build_ok:
        if re.search(r"Cannot find module|Failed to resolve import|Could not resolve", errs): cats.append("import/path")
        if re.search(r"is not assignable to type|Property .* does not exist|Type error", errs): cats.append("props mismatch")
        if "build" not in cats: cats.append("build")
    if tamper: cats.append("did-not-use-primitive")
    return cats or ["other"]

def run(rung="R0", wording="A", stub=False, results_root=None, name=None):
    assert rung == "R0", "Stage 7b implements R0 only"
    root = Path(results_root or RESULTS_ROOT)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    run_dir = root/(name or f"{rung.lower()}-{wording}-{stamp}")
    if run_dir.exists(): raise SystemExit(f"refusing to overwrite {run_dir}")
    project = run_dir/"project"
    run_dir.mkdir(parents=True)
    shutil.copytree(STARTER, project, ignore=shutil.ignore_patterns("node_modules", "dist", ".git"))
    nm = ROOT/"foundation/web/node_modules"
    (project/"node_modules").symlink_to(nm)
    # The starter's vite.config.ts imports @vitejs/plugin-react-swc, which is not installed in this offline
    # environment and cannot be fetched (no network). esbuild transforms JSX on its own, so the dry run uses a
    # plugin-free config; Tailwind/PostCSS files are removed only when their packages are absent.
    (project/"vite.config.ts").write_text(
        '// offline-safe build config written by scripts/ladder-run.py: the starter asks for @vitejs/plugin-react-swc,\n'
        '// which is not installed and cannot be fetched offline; @vitejs/plugin-react is installed, so it is used.\n'
        'import react from "@vitejs/plugin-react";\n'
        'export default { plugins: [react()], build: { outDir: "dist" } };\n')
    # Tailwind/PostCSS are dropped only when their packages are absent (autoprefixer is not installed offline);
    # the app then relies on plain CSS and inline styles, which is enough for a build.
    if not ((nm/"tailwindcss").exists() and (nm/"autoprefixer").exists()):
        for f in ("postcss.config.js", "tailwind.config.ts"):
            (project/f).unlink(missing_ok=True)
    before = tree_hash(STARTER)
    prompt = prompt_for(rung, wording)
    cfg = read_config()
    trace = {"run": run_dir.name, "rung": rung, "arm": "B (no system prompt)", "wording": wording,
             "request": WORDINGS[wording], "request_sha256": hashlib.sha256(WORDINGS[wording].encode()).hexdigest()[:16],
             "model": ("stub-fixture" if stub else MODEL), "stub": stub,
             "num_ctx": cfg.get("num_ctx"), "num_predict": cfg.get("num_predict"),
             "started_utc": stamp, "stages": [], "checks": [], "repairs": [], "tamper": [], "classification": []}
    def stage(name, mode, inp, out, raw=None, tokens=None, ms=None, extraction=None, build=None):
        s = {"id": f"stage-{len(trace['stages'])+1:03d}", "name": name, "mode": mode, "input": inp, "output": out,
             "raw_text": raw, "tokens": tokens, "duration_ms": ms, "extraction": extraction, "build": build, "repairs": []}
        trace["stages"].append(s); return s
    stage("prepare", "code", {"starter": str(STARTER), "frozen": FROZEN}, {"project": os.path.relpath(project, ROOT)})
    stage("prompt.build", "code", {"rung": rung, "system_prompt": None}, {"prompt": prompt}, raw=prompt)
    caller = call_stub if stub else call_ollama
    files, build_ok, build_res, err = {}, False, None, None
    for attempt in (1, 2, 3):
        text = prompt if attempt == 1 else prompt + "\n\nBUILD ERROR (verbatim):\n" + err
        r = caller(text)
        files = extract(r["raw"])
        for rel, body in files.items():
            (project/rel).parent.mkdir(parents=True, exist_ok=True); (project/rel).write_text(body)
        pr = subprocess.run([str(ROOT/"foundation/web/node_modules/.bin/vite"), "build"], cwd=str(project),
                            capture_output=True, text=True)
        build_ok = pr.returncode == 0 and (project/"dist/index.html").is_file()
        log_tail = (pr.stdout + pr.stderr)[-1500:]
        build_res = {"ok": build_ok, "exit": pr.returncode, "log_tail": log_tail}
        err = log_tail if not build_ok else None
        stage(f"generate.attempt.{attempt}", "model", {"prompt_sha256": hashlib.sha256(text.encode()).hexdigest()[:16],
              "attempt": attempt, "error_fed_back": None if attempt == 1 else err},
              {"files_written": sorted(files), "build_ok": build_ok}, raw=r["raw"], tokens=r["tokens"],
              ms=int(r["seconds"] * 1000), extraction={"ok": bool(files), "files": len(files)}, build=build_res)
        if build_ok: break
    after = tree_hash(STARTER)
    trace["tamper"] = [k for k in before if after.get(k) != before[k]]
    if build_ok:
        spec = importlib.util.spec_from_file_location("lc", ROOT/"tests/ladder-checks.py")
        lc = importlib.util.module_from_spec(spec); spec.loader.exec_module(lc)
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            b = pw.chromium.launch(args=["--disable-gpu"])
            res = lc.check_dist(b, project/"dist", build_ok)
            b.close()
        trace["checks"] = [{"id": k, "pass": v[0], "detail": v[1]} for k, v in res.items()]
    trace["classification"] = classify(trace["stages"], build_ok, trace["tamper"])
    trace["finished_utc"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    (run_dir/"trace.json").write_text(json.dumps(trace, indent=1) + "\n")
    write_viewer(run_dir)
    return run_dir, trace

def write_viewer(run_dir):
    t = json.loads((run_dir/"trace.json").read_text())
    def esc(x): return (str(x).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;"))
    rows = []
    for s in t["stages"]:
        rows.append(f"""<tr><td>{esc(s['id'])}</td><td><b>{esc(s['name'])}</b></td><td>{esc(s['mode'])}</td>
<td><pre>{esc(json.dumps(s['input'])[:400])}</pre></td><td><pre>{esc(json.dumps(s['output'])[:400])}</pre></td>
<td>{esc(s['tokens'])}</td><td>{esc(s['duration_ms'])}</td><td>{esc(json.dumps(s['extraction']))}</td>
<td>{esc(json.dumps(s['build'])[:200] if s['build'] else '-')}</td></tr>""")
    chk = "".join(f"<tr><td>{esc(c['id'])}</td><td class='{'ok' if c['pass'] in ('PASS','NOT_FOUND') else 'bad'}'>{esc(c['pass'])}</td><td><pre>{esc(json.dumps(c['detail'])[:200])}</pre></td></tr>" for c in t["checks"])
    raws = "".join(f"<h3>{esc(s['name'])}</h3><pre class='raw'>{esc(s['raw_text'] or '')}</pre>" for s in t["stages"] if s["raw_text"])
    html = f"""<!doctype html><meta charset="utf-8"><title>{esc(t['run'])}</title>
<style>body{{font:14px/1.5 system-ui;margin:24px;max-width:1400px}}table{{border-collapse:collapse;width:100%;margin:12px 0}}
td,th{{border:1px solid #bbb;padding:4px 6px;vertical-align:top}}pre{{margin:0;white-space:pre-wrap;max-height:220px;overflow:auto}}
.raw{{max-height:320px;background:#f6f6f6;padding:8px}}.ok{{color:#0a6}}.bad{{color:#b00;font-weight:600}}
.tag{{display:inline-block;background:#eee;border-radius:4px;padding:2px 6px;margin-right:6px}}</style>
<h1>{esc(t['run'])}</h1><p><b>rung</b> {esc(t['rung'])} · <b>arm</b> {esc(t['arm'])} · <b>wording</b> {esc(t['wording'])} ·
<b>model</b> {esc(t['model'])} · <b>stub</b> {esc(t['stub'])}</p>
<p><b>request</b> {esc(t['request'])} ({esc(t['request_sha256'])})</p>
<p>{''.join(f"<span class='tag'>{esc(c)}</span>" for c in t['classification'])} tamper: {esc(t['tamper'] or 'none')}</p>
<h2>Stages</h2><table><tr><th>id</th><th>stage</th><th>model/code</th><th>input</th><th>output</th><th>tokens</th><th>ms</th><th>extraction</th><th>build</th></tr>{''.join(rows)}</table>
<h2>Checks (C01-C12)</h2><table><tr><th>id</th><th>result</th><th>detail</th></tr>{chk}</table>
<h2>Raw model text</h2>{raws}</body>"""
    (run_dir/"viewer.html").write_text(html)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--rung", default="R0"); ap.add_argument("--wording", default="A")
    ap.add_argument("--stub", action="store_true"); ap.add_argument("--results-root"); ap.add_argument("--run-name")
    a = ap.parse_args()
    d, t = run(a.rung, a.wording, stub=a.stub, results_root=a.results_root, name=a.run_name)
    print("run dir:", d)
    print("checks:", {c["id"]: c["pass"] for c in t["checks"]})
    print("classification:", t["classification"], "| tamper:", t["tamper"])

if __name__ == "__main__":
    main()
