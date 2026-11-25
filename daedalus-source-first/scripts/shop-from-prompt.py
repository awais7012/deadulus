#!/usr/bin/env python3
"""Plain prompt in → harness out: template selection, knowledge delivery, model content, code-assembled shop,
build, the 12 behaviour checks. Prompt is given as ordinary prose, not JSON.
This path's content rule: up to 3 attempts per piece, attempt N+1 receives the VERBATIM error only."""
import hashlib, importlib.util, json, os, re, shutil, subprocess, sys, time, urllib.request
from datetime import datetime, timezone
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]; WEB = ROOT/"foundation/web"
def load(n, p):
    s = importlib.util.spec_from_file_location(n, p); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
r3 = load("r3", ROOT/"scripts/r3-content-runs.py"); lc = load("lc", ROOT/"tests/ladder-checks.py")
CTA = load("cta", ROOT/"scripts/ladder-run.py")
PROMPT = sys.argv[1] if len(sys.argv) > 1 else "Build me an e-commerce website for a shirt shop."
CATS = ["oxford","tee","flannel","poplin","chambray","linen","overshirt","henley","camp","knit","oxford","flannel"]
def parse_json(raw):
    """Extractor: the model may wrap the object in prose and/or a fence; find the JSON object."""
    t = (raw or "").strip()
    if "```" in t:
        t = t.split("```")[1] if t.count("```") >= 2 else t
        t = t.split("\n", 1)[1] if t.lower().startswith(("json", "tsx", "ts")) and "\n" in t else t
    t = t.strip()
    try: return json.loads(t)
    except Exception:
        m = re.search(r"\{[\s\S]*\}", t)
        if m: return json.loads(m.group(0))
        raise


def call_t(prompt, temperature=0.0, seed=1, num_predict=400):
    payload = json.dumps({"model": r3.MODEL, "prompt": prompt, "stream": False,
        "options": {"seed": seed, "temperature": temperature, "num_ctx": 12288, "num_predict": num_predict}}).encode()
    req = urllib.request.Request("http://127.0.0.1:11434/api/generate", data=payload, headers={"content-type": "application/json"})
    t0 = time.time()
    with urllib.request.urlopen(req, timeout=900) as resp: d = json.loads(resp.read())
    return {"raw": d.get("response", ""), "tokens": d.get("eval_count"), "seconds": time.time() - t0}

def truncate_copy(d, limit=90):
    """Deterministic CODE repair for a pure length rule: cut at a word boundary and say so."""
    c = d.get("copy")
    if not isinstance(c, str) or len(c) <= limit: return d, None
    cut = c[:limit]
    cut = cut[:cut.rfind(" ")].rstrip(" ,.;:") if " " in cut else cut
    before = len(c); d = dict(d); d["copy"] = cut
    return d, f"copy truncated by code {before} -> {len(cut)} chars"

TEMPS = [0.0, 0.4, 0.4, 0.6]          # CONTENT-RULE-AMENDMENT-1

def piece(name, user, validate, trace, tries=4):
    err, prev_raw = None, None
    for attempt in range(1, tries + 1):
        temp = TEMPS[min(attempt - 1, len(TEMPS) - 1)]          # a repair that cannot change cannot repair
        text = user if attempt == 1 else user + "\n\nVALIDATION ERROR: " + err
        r = call_t(text, temperature=temp); parsed = None; code_repair = None
        try: d = parse_json(r["raw"])
        except Exception as exc: d = None; err = f"not valid JSON: {exc}"
        if d is not None:
            parsed, err = validate(d)
            if parsed is None and err and "copy exceeds 90 characters" in err and isinstance(d, dict):
                d2, code_repair = truncate_copy(d)
                if code_repair: parsed, err = validate(d2)
        inert = prev_raw is not None and r["raw"].strip() == prev_raw.strip()
        prev_raw = r["raw"]
        trace["stages"].append({"id": f"stage-{len(trace['stages'])+1:03d}", "name": f"content.{name} (attempt {attempt})",
            "mode": "model", "input": {"prompt_sha256": hashlib.sha256(text.encode()).hexdigest()[:16], "attempt": attempt,
                                       "temperature": temp}, "output": {"valid": parsed is not None, "error": err,
                                       "code_repair": code_repair, "repair_inert": inert}, "raw_text": r["raw"],
            "tokens": r["tokens"], "duration_ms": int(r["seconds"]*1000), "extraction": {"ok": parsed is not None},
            "build": None, "repairs": [x for x in [code_repair] if x]})
        if parsed is not None: return parsed, attempt, code_repair
    return None, tries, None

def main():
    run_dir = ROOT/"evidence/shop-from-prompt"; shutil.rmtree(run_dir, ignore_errors=True); run_dir.mkdir(parents=True)
    trace = {"run": "shop-from-prompt", "rung": "plain prompt", "arm": "selector + knowledge + model content + code pages",
             "wording": "user prose", "request": PROMPT, "request_sha256": hashlib.sha256(PROMPT.encode()).hexdigest()[:16],
             "model": r3.MODEL, "stub": False, "content_rule": "CONTENT-RULE-AMENDMENT-1: up to 4 attempts (temps 0/0.4/0.4/0.6), verbatim error only; code repair only for the 90-char copy rule",
             "started_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"), "stages": [], "checks": [],
             "tamper": [], "classification": []}
    def stage(name, mode, inp, out, raw=None, tokens=None, ms=None, build=None):
        s = {"id": f"stage-{len(trace['stages'])+1:03d}", "name": name, "mode": mode, "input": inp, "output": out,
             "raw_text": raw, "tokens": tokens, "duration_ms": ms, "extraction": None, "build": build, "repairs": []}
        trace["stages"].append(s); return s
    stage("prompt.in", "code", {"source": "user prose"}, {"prompt": PROMPT}, raw=PROMPT)
    sel = json.loads(subprocess.run(["node", "scripts/select-template.mjs", PROMPT], cwd=str(ROOT),
                                    capture_output=True, text=True).stdout)
    stage("template.select", "code", {"registry": "registry/templates/index.json", "prompt_sha256": trace["request_sha256"]},
          {"store": sel["chosen"]["store"], "admin": sel["chosen"]["admin"], "features": sel["parsed"]["features"],
           "parts_plan": sel["parts_plan"], "refused": sel["refused"], "reason": sel["reason"]})
    kn = {k["id"]: k for k in json.loads((ROOT/"docs/harness-knowledge.json").read_text())}
    ids = sel["knowledge_ids"]; policy = "POLICY (harness knowledge, follow it):\n" + "\n".join(f"[{i}] {kn[i]['text']}" for i in ids)
    stage("knowledge.deliver", "code", {"retrieval": "NOT RUN — no seeded knowledge DB", "candidates": list(kn)},
          {"delivered": len(ids), "delivered_ids": ids})
    ABOUT = ('Return exactly {"about": string, "contact": {"email": string, "phone": string, "address": string, "hours": string}}.\n'
             'about is 2 to 4 sentences (<= 400 chars) describing the shop; contact values are clearly fictional. '
             'Rules: no reviews, stock, shipping or discounts.')
    META = 'Return exactly {"brand": string, "headline": string, "footer_tagline": string} for a shirt shop.\nRules: brand <= 24 chars; headline <= 60; footer_tagline <= 80; no reviews, stock, shipping or discounts.'
    INTRO = 'Return exactly {"intro": string} — 20 to 40 words introducing a shirt shop.'
    PROD = ('Product {i} of 12. Category to use: "{cat}". Names already used (must not repeat): {used}.\n'
            'The name must not contain any of these words already used: {forbidden}.\n'
            'Return exactly {{"name": string, "price": number, "copy": string, "category": "{cat}"}}.\n'
            'Rules: name <= 40 chars and not in the used list; price is a number in USD > 0 (no symbol); copy <= 90 chars; '
            'category must be "{cat}"; no reviews, stock, shipping or discounts.')
    meta, a1, r1 = piece("meta", policy + "\n\nREQUEST: " + PROMPT + "\n\n" + META, r3b_v("meta"), trace)
    intro, a2, r2 = piece("intro", policy + "\n\nREQUEST: " + PROMPT + "\n\n" + INTRO, r3b_v("intro"), trace)
    products, used = [], set()
    if meta and intro:
        for i, cat in enumerate(CATS, start=1):
            forbidden = ", ".join(sorted({w.lower() for n in used for w in n.split()})) or "(none)"
            p, a, rp = piece(f"product.{i:02d}", policy + "\n\n" + PROD.format(i=i, cat=cat, used=", ".join(sorted(used)) or "(none)", forbidden=forbidden),
                         r3b_v("product", cat, used), trace)
            if not p: break
            used.add(p["name"].strip().lower()); products.append(p)
    about, a3, r3v = piece("about", policy + "\n\nREQUEST: " + PROMPT + "\n\n" + ABOUT, r3b_v_about(), trace)
    if not (meta and intro) or len(products) != 12:
        trace["label"] = "REJECTED"; trace["classification"] = ["format/extraction"]
        (run_dir/"trace.json").write_text(json.dumps(trace, indent=1) + "\n"); CTA.write_viewer(run_dir)
        print("REJECTED — content not accepted; see the trace for the verbatim errors"); return
    picked, taken = [], []
    for p in products:
        r = json.loads(subprocess.run(["node", "scripts/asset-pick.mjs",
              json.dumps([{"query": f"{p['name']} {p['category']} {p['copy']}", "category": "shirts", "exclude": taken}])],
              cwd=str(ROOT), capture_output=True, text=True).stdout)[0]
        picked.append(r); taken.append(r["id"]) if r["id"] else None
    noped = sum(1 for r in picked if r["no_match"]); stage("assets.select", "code", {"library": 46},
        {"chosen": [r["id"] for r in picked], "no_match": noped})
    for p, r in zip(products, picked): p["assetId"] = r["id"]
    tmp = Path("/tmp/shop-from-prompt"); shutil.rmtree(tmp, ignore_errors=True)
    shutil.copytree(WEB, tmp, ignore=shutil.ignore_patterns("node_modules","dist",".vite"))
    (tmp/"node_modules").symlink_to(WEB/"node_modules")
    prods = [{"id": f"shirt-{i+1:02d}", "name": p["name"], "category": p["category"], "price": p["price"], "copy": p["copy"],
              "assetId": p["assetId"], "sizes": ["S","M","L","XL"]} for i, p in enumerate(products)]
    (tmp/"src/lib/shop/fixture.ts").write_text(
      "// MODEL-GENERATED CONTENT (plain-prompt path). Ids, images and sizes are assigned by code.\n"
      "export interface FixtureProduct { id: string; name: string; category: string; price: number; copy: string; assetId: string; sizes: string[] }\n"
      "export const FIXTURE_PRODUCTS: FixtureProduct[] = " + json.dumps(prods, indent=2) + ";\n"
      "export const FIXTURE_CATEGORIES = [...new Set(FIXTURE_PRODUCTS.map((p) => p.category))].sort();\n"
      "export const fixtureImage = (product: FixtureProduct, ext = \"webp\"): string => `/media/library/${product.assetId}.${ext}`;\n"
      f"export const MODEL_BRAND = {json.dumps(meta['brand'])};\n"
      f"export const MODEL_FOOTER_TAGLINE = {json.dumps(meta['footer_tagline'])};\n"
      f"export const MODEL_ABOUT = {json.dumps(about['about'] if about else '')};\n"
      f"export const MODEL_CONTACT = {json.dumps(about['contact'] if about else {})};\n"
      "export const HERO_HIDE: string[] = " + json.dumps(sel.get("hero_hide", [])) + ";\n")
    t0 = time.time(); pr = subprocess.run([str(WEB/"node_modules/.bin/vite"), "build"], cwd=str(tmp), capture_output=True, text=True)
    media = tmp/"dist/media/library"; media.mkdir(parents=True, exist_ok=True)
    lib = {a["id"]: a for a in json.loads((ROOT/"assets/library/index.json").read_text())["assets"]}
    for p in products: shutil.copyfile(ROOT/lib[p["assetId"]]["card"], media/(p["assetId"] + ".webp"))
    ok = pr.returncode == 0 and (tmp/"dist/index.html").is_file()
    stage("shop.build", "code", {"pages": "frozen page set", "content": "model"}, {"ok": ok, "exit": pr.returncode},
          ms=int((time.time()-t0)*1000), build={"ok": ok, "exit": pr.returncode,
          "log_head": (pr.stdout+pr.stderr)[:900], "log_tail": (pr.stdout+pr.stderr)[-900:]})
    if ok:
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            b = pw.chromium.launch(args=["--disable-gpu"]); res = lc.check_dist(b, tmp/"dist", True); b.close()
            code_repairs = sum(1 for st in trace["stages"] if st["output"].get("code_repair"))
        trace["code_repairs"] = code_repairs
        trace["checks"] = [{"id": k, "pass": v[0], "detail": v[1]} for k, v in res.items()]
        trace["label"] = "OK" if all(c["pass"] == "PASS" for c in trace["checks"]) else "OK (with missing features)"
    else: trace["label"] = "FAILED"; trace["classification"] = ["build"]
    (run_dir/"trace.json").write_text(json.dumps(trace, indent=1) + "\n"); CTA.write_viewer(run_dir)
    print("brand:", meta["brand"], "| products:", len(products), "| images picked:", sum(1 for r in picked if r["id"]))
    print("selected store:", sel["chosen"]["store"], "| admin:", sel["chosen"]["admin"], "| knowledge delivered:", ids)
    print("label:", trace["label"]); print("checks:", {c["id"]: c["pass"] for c in trace["checks"]})
def r3b_v_about():
    def v(d):
        e = []
        if set(d) != {"about", "contact"}: e.append("keys must be exactly about/contact")
        if not isinstance(d.get("about"), str) or not d.get("about", "").strip(): e.append("about must be a non-empty string")
        elif len(d["about"]) > 400: e.append("about exceeds 400 characters")
        c = d.get("contact")
        if not isinstance(c, dict): e.append("contact must be an object")
        else:
            for k in ("email", "phone", "address", "hours"):
                if not isinstance(c.get(k), str) or not c.get(k, "").strip(): e.append(f"contact.{k} must be a non-empty string")
        return (d if not e else None), ("; ".join(e) if e else None)
    return v


def r3b_v(kind, cat=None, used=None):
    r3b = load("r3b", ROOT/"scripts/r3b-content-runs.py")
    return {"meta": r3b.v_meta, "intro": r3b.v_intro}.get(kind) or r3b.v_product(cat, used)
main()
