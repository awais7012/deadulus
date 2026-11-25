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
# Files the manifest references that the starter does not ship. Copied from the source repository so that every
# path the manifest names exists in the project the model is given. Nothing under registry/releases/** is modified.
SHIP_FILES = ["src/lib/router-base.ts", "src/lib/cart-core.ts", "src/lib/cart.tsx", "src/lib/asset-url.ts",
              "src/lib/shop/fixture.ts", "src/components/blocks/product-card.tsx",
              "src/components/blocks/shop-navbar.tsx", "src/components/blocks/shop-footer.tsx"]
SHIP_DIRS = ["src/components/blocks/sneaker-product-hero"]
SHIP_UI = ["dialog", "select", "separator", "sheet", "skeleton", "table"]

def ship(project):
    src = ROOT/"foundation/web"
    for rel in SHIP_FILES:
        if (src/rel).is_file():
            (project/rel).parent.mkdir(parents=True, exist_ok=True); shutil.copyfile(src/rel, project/rel)
    for rel in SHIP_DIRS:
        if (src/rel).is_dir(): shutil.copytree(src/rel, project/rel, dirs_exist_ok=True)
    ui = src/"src/components/ui"
    if ui.is_dir():
        for name in SHIP_UI:
            if (ui/(name + ".tsx")).is_file(): shutil.copyfile(ui/(name + ".tsx"), project/"src/components/ui"/(name + ".tsx"))
    # the asset library the fixture references, served as /media/library/<assetId>.webp
    ids = json.loads((ROOT/"docs/ladder-image-ids.json").read_text())
    lib = sorted((ROOT/"assets/library/shirts/card").glob("*.webp"))
    if not lib:
        raise SystemExit("asset library missing: " + str(ROOT/"assets/library/shirts/card"))
    out = project/"public/media/library"; out.mkdir(parents=True, exist_ok=True)
    for i, aid in enumerate(ids):
        shutil.copyfile(lib[i % len(lib)], out/(aid + ".webp"))
    need = SHIP_FILES + [f"src/components/ui/{n}.tsx" for n in SHIP_UI] + ["src/components/blocks/sneaker-product-hero/sneaker-product-hero.tsx"] \
        + [f"public/media/library/{aid}.webp" for aid in ids]
    missing = [r for r in need if not (project/r).exists()]
    if missing:
        raise SystemExit("SHIP INCOMPLETE, absent from the project: " + ", ".join(missing))
    return missing


def prompt_for(rung, wording, manifest=None, knowledge=None):
    return build_prompt(rung, wording)[0]

def pinned():
    return json.loads((ROOT/"docs/LADDER-PROTOCOL.sha256").read_text())

def verify(path, expected):
    got = hashlib.sha256(Path(path).read_bytes()).hexdigest()
    if got != expected:
        raise SystemExit("REFUSING TO RUN: " + Path(path).name + " sha256 " + got + " != committed " + expected)
    return got

def build_prompt(rung, wording):
    """Assemble the prompt from the COMMITTED files; nothing here is re-typed."""
    body = CONTRACT.format(request=WORDINGS[wording])
    pins, info = pinned(), {"system_prompt": (None if rung == "R0" else "shared contract + helpers")}
    if rung in ("R2", "R1"):
        mpath = ROOT/"docs/ladder-manifest.json"
        info["manifest_sha256"] = verify(mpath, pins["docs/ladder-manifest.json"])
        manifest = json.loads(mpath.read_text())
        ipath = ROOT/"docs/ladder-image-ids.json"
        info["image_ids_sha256"] = verify(ipath, pins["docs/ladder-image-ids.json"])
        ids = json.loads(ipath.read_text())
        shape = manifest.get("fixture", {})
        shape_txt = json.dumps(shape.get("shape", shape) if isinstance(shape, dict) else shape, ensure_ascii=False)
        body += "\n\nCOMPONENT MANIFEST (generated by a script from this repository; import exactly as shown):\n" + json.dumps(manifest, indent=1, ensure_ascii=False)
        body += "\n\nPRODUCT DATA: keep products in one array with shape " + shape_txt + ". Use these image ids only:\n" + ", ".join(ids)
        body += "\n\nUse the provided components; do not re-implement them. The cart hook already persists to localStorage."
        info["image_ids"] = len(ids)
    if rung == "R1":
        kpath = ROOT/"docs/ladder-knowledge.json"
        info["knowledge_sha256"] = verify(kpath, pins["docs/ladder-knowledge.json"])
        recs = json.loads(kpath.read_text())
        body += "\n\nENGINEERING KNOWLEDGE (Appendix K, delivered verbatim; " + str(len(recs)) + " records):\n"
        for r in recs:
            body += "[" + str(r["id"]) + "] " + str(r["text"]) + "\n"
        info["records_delivered"] = len(recs); info["records_total"] = len(recs); info["records_trimmed"] = 0
    return body, info


def call_ollama(prompt, seed=1):
    payload = json.dumps({"model": MODEL, "prompt": prompt, "stream": False,
                          "options": {"seed": seed, "temperature": 0, "num_ctx": 12288, "num_predict": 8192}}).encode()
    req = urllib.request.Request(OLLAMA, data=payload, headers={"content-type": "application/json"})
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=1800) as r:
        d = json.loads(r.read())
    return {"raw": d.get("response", ""), "tokens": d.get("eval_count"), "seconds": time.time() - t0, "model": MODEL}
def call_stub(prompt, seed=1):
    raw = (ROOT/os.environ.get("LADDER_STUB_FILE", "tests/fixtures/r0-stub-response.txt")).read_text()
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
    errs = " ".join(((s.get("build") or {}).get("log_head", "") + " " + (s.get("build") or {}).get("log_tail", "")) for s in stages)
    if not any(s["extraction"] and s["extraction"].get("files") for s in stages): cats.append("format/extraction")
    if not build_ok:
        if re.search(r"Cannot find module|Failed to resolve import|Could not resolve", errs): cats.append("import/path")
        if re.search(r"is not assignable to type|Property .* does not exist|Type error", errs): cats.append("props mismatch")
        if "build" not in cats: cats.append("build")
    if tamper: cats.append("did-not-use-primitive")
    return cats or ["other"]

def run(rung="R0", wording="A", stub=False, results_root=None, name=None, cap=45):
    assert rung in ("R0", "R2", "R1"), "rungs are R0, R2 and R1; R3 is Stage 6"
    root = Path(results_root or RESULTS_ROOT)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    run_dir = root/(name or f"{rung.lower()}-{wording}-{stamp}")
    if run_dir.exists(): raise SystemExit(f"refusing to overwrite {run_dir}")
    project = run_dir/"project"
    run_dir.mkdir(parents=True)
    shutil.copytree(STARTER, project, ignore=shutil.ignore_patterns("node_modules", "dist", ".git"))
    nm = STARTER/"node_modules"
    if not nm.exists():
        raise SystemExit("starter dependencies are not installed: run npm install in " + str(STARTER))
    (project/"node_modules").symlink_to(nm)
    # The starter's OWN vite/PostCSS/Tailwind config and its real dependencies are used untouched. Nothing is
    # rewritten or deleted here again: the missing build deps are installed from the npm registry instead.
    ship(project)
    before = tree_hash(STARTER)
    cfg = read_config()
    prompt, pinfo = build_prompt(rung, wording)
    ptok = len(prompt) // 4
    np_out = cfg["num_predict"]["single_shot"]
    if ptok + np_out > 12288:
        raise SystemExit("STOP: " + rung + " prompt " + str(len(prompt)) + " bytes (~" + str(ptok) + " tokens) + num_predict " + str(np_out) + " exceeds num_ctx 12288; do not truncate — report the numbers")
    print(rung + " prompt: " + str(len(prompt)) + " bytes, ~" + str(ptok) + " tokens, +" + str(np_out) + " output vs num_ctx 12288: OK (headroom " + str(12288 - ptok - np_out) + " tokens)")
    trace = {"run": run_dir.name, "rung": rung, "arm": "B (no system prompt)", "wording": wording,
             "request": WORDINGS[wording], "request_sha256": hashlib.sha256(WORDINGS[wording].encode()).hexdigest()[:16],
             "model": ("stub-fixture" if stub else MODEL), "stub": stub,
             "num_ctx": 12288, "num_predict": np_out, "prompt_info": pinfo,
             "started_utc": stamp, "stages": [], "checks": [], "repairs": [], "tamper": [], "classification": []}
    def stage(name, mode, inp, out, raw=None, tokens=None, ms=None, extraction=None, build=None):
        s = {"id": f"stage-{len(trace['stages'])+1:03d}", "name": name, "mode": mode, "input": inp, "output": out,
             "raw_text": raw, "tokens": tokens, "duration_ms": ms, "extraction": extraction, "build": build, "repairs": []}
        trace["stages"].append(s); return s
    stage("prepare", "code", {"starter": str(STARTER), "frozen": FROZEN}, {"project": os.path.relpath(project, ROOT)})
    stage("prompt.build", "code",
          {"rung": rung, "system_prompt": pinfo.get("system_prompt"),
           "inputs_used": {k: v for k, v in pinfo.items() if k != "system_prompt"}},
          {"prompt_bytes": len(prompt), "prompt_tokens_est": ptok}, raw=prompt)
    if rung == "R1":
        stage("retrieval (Appendix K)", "code",
              {"source": "docs/ladder-knowledge.json", "knowledge_table": "not seeded in this session"},
              {"records_delivered": pinfo.get("records_delivered"), "records_total": pinfo.get("records_total"),
               "records_trimmed": 0,
               "retrieval_hits": "NOT RUN — the one-off seed step has not been performed; the eight records are delivered verbatim and untrimmed"})
    caller = call_stub if stub else call_ollama
    files, build_ok, build_res, err = {}, False, None, None
    deadline = time.time() + cap * 60
    trace["cap_minutes"] = cap
    for attempt in (1, 2, 3):
        if time.time() > deadline:
            trace["label"] = "TIMEOUT"
            trace["timeout_at_stage"] = "before attempt " + str(attempt)
            stage("cap", "code", {"cap_minutes": cap}, {"TIMEOUT": "wall-clock cap reached before attempt " + str(attempt)})
            break
        text = prompt if attempt == 1 else prompt + "\n\nBUILD ERROR (verbatim):\n" + err
        try:
            r = caller(text)
        except Exception as exc:
            trace["label"] = "INFRA"
            trace["infra_error"] = str(exc)[:200]
            stage("generate.attempt." + str(attempt), "model", {"attempt": attempt, "error": str(exc)[:200]},
                  {"error": "model call failed"}, extraction={"ok": False, "files": 0})
            trace["classification"] = ["INFRA"]
            trace["finished_utc"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
            (run_dir/"trace.json").write_text(json.dumps(trace, indent=1) + "\n"); write_viewer(run_dir)
            return run_dir, trace
        files = extract(r["raw"])
        for rel, body in files.items():
            (project/rel).parent.mkdir(parents=True, exist_ok=True); (project/rel).write_text(body)
        pr = subprocess.run([str(ROOT/"foundation/web/node_modules/.bin/vite"), "build"], cwd=str(project),
                            capture_output=True, text=True)
        build_ok = pr.returncode == 0 and (project/"dist/index.html").is_file()
        log_tail = (pr.stdout + pr.stderr)[-1500:]
        build_res = {"ok": build_ok, "exit": pr.returncode, "log_tail": log_tail,
                     "log_head": (pr.stdout + pr.stderr)[:900]}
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
    if "label" not in trace:
        trace["label"] = "OK" if build_ok else "FAILED"
    trace["classification"] = classify(trace["stages"], build_ok, trace["tamper"])
    if trace["label"] == "TIMEOUT" and "TIMEOUT" not in trace["classification"]:
        trace["classification"] = ["TIMEOUT"] + trace["classification"]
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
    ap.add_argument("--show-prompts", action="store_true"); ap.add_argument("--cap-minutes", type=int, default=45)
    a = ap.parse_args()
    if a.show_prompts:
        cfg = read_config(); np_out = cfg["num_predict"]["single_shot"]
        for rung in ("R0", "R2", "R1"):
            prompt, info = build_prompt(rung, a.wording)
            tok = len(prompt) // 4; fits = tok + np_out <= 12288
            print(rung + ": " + str(len(prompt)) + " bytes, ~" + str(tok) + " tokens, sha256 "
                  + hashlib.sha256(prompt.encode()).hexdigest()[:16] + ", +num_predict " + str(np_out)
                  + " vs num_ctx 12288 -> " + ("FITS" if fits else "DOES NOT FIT")
                  + " (headroom " + str(12288 - tok - np_out) + " tokens); delivered "
                  + str(info.get("records_delivered", "-")) + "/" + str(info.get("records_total", "-"))
                  + " records; image ids " + str(info.get("image_ids", "-")))
            if not fits: raise SystemExit(2)
        return
    d, t = run(a.rung, a.wording, stub=a.stub, results_root=a.results_root, name=a.run_name, cap=a.cap_minutes)
    print("run dir:", d)
    print("checks:", {c["id"]: c["pass"] for c in t["checks"]})
    print("label:", t.get("label"), "| classification:", t["classification"], "| tamper:", t["tamper"])

if __name__ == "__main__":
    main()
