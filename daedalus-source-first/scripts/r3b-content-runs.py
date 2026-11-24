#!/usr/bin/env python3
"""Stage 6b — decomposed R3 content. Code orchestrates 14 small model calls per run (meta, intro, 12 products).
Local Ollama only. No network."""
import hashlib, importlib.util, json, pathlib, sys, time
from datetime import datetime, timezone
ROOT = pathlib.Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("r3", ROOT / "scripts/r3-content-runs.py")
r3 = importlib.util.module_from_spec(spec); spec.loader.exec_module(r3)
RUNS = ROOT / "evidence/ladder-runs"
WORDINGS = {"A": "Make an e-commerce website for a shirt shop.",
            "B": "Build a front-end online store that sells shirts.",
            "C": "Create a shirt shop website with a home page, a shop grid, product pages and a cart."}
CATS = ["oxford","tee","flannel","poplin","chambray","linen","overshirt","henley","camp","knit","oxford","flannel"]
META_SYS = "You are a content writer for an online shirt shop. Reply with ONE JSON object only, no prose, no markdown fences."
META = 'Return exactly {"brand": string, "headline": string, "footer_tagline": string} for a shirt shop.\nRules: brand <= 24 chars; headline <= 60; footer_tagline <= 80; no reviews, stock, shipping or discounts.'
INTRO = 'Return exactly {"intro": string} — 20 to 40 words introducing a shirt shop.'
PROD = ('Product {i} of 12. Category to use: "{cat}". Names already used (must not repeat): {used}.\n'
        'Return exactly {{"name": string, "price": number, "copy": string, "category": "{cat}"}}.\n'
        'Rules: name <= 40 chars and not in the used list; price is a number in USD > 0 (no symbol); copy <= 90 chars; '
        'category must be "{cat}"; no reviews, stock, shipping or discounts.')

def parse(raw):
    t = (raw or "").strip()
    if t.startswith("```"):
        t = t.split("\n", 1)[1] if "\n" in t else t; t = t.rsplit("```", 1)[0]
    return json.loads(t)

def piece(name, user, validate, call_fn, trace, seed=1):
    err = None; parsed = None; attempts = 0
    for attempt in (1, 2):
        attempts = attempt
        text = user + ("" if attempt == 1 else "\n\nVALIDATION ERROR: " + err)
        r = call_fn(text, seed)
        try: d = parse(r["raw"])
        except Exception as exc: d = None; err = f"not valid JSON: {exc}"
        if d is not None:
            parsed, err = validate(d)
        trace["stages"].append({"id": f"stage-{len(trace['stages'])+1:03d}", "name": f"content.{name} (attempt {attempt})",
            "mode": "model", "input": {"prompt_sha256": hashlib.sha256(r["prompt"].encode()).hexdigest()[:16], "attempt": attempt},
            "output": {"valid": parsed is not None, "error": err}, "raw_text": r["raw"],
            "tokens": r["tokens"], "duration_ms": int(r["seconds"]*1000),
            "extraction": {"ok": parsed is not None}, "build": None, "repairs": []})
        if parsed is not None: break
    return parsed, attempts

def v_meta(d):
    e = []
    if set(d) != {"brand","headline","footer_tagline"}: e.append(f"keys must be brand/headline/footer_tagline, got {sorted(d)}")
    for k, lim in (("brand",24),("headline",60),("footer_tagline",80)):
        v = d.get(k)
        if not isinstance(v, str) or not v.strip(): e.append(f"{k} must be a non-empty string")
        elif len(v) > lim: e.append(f"{k} exceeds {lim} characters")
    blob = json.dumps(d).lower()
    e += [f"banned string reused: {b}" for b in r3.BANNED if b in blob]
    return (d if not e else None), ("; ".join(e) if e else None)

def v_intro(d):
    e = []
    if set(d) != {"intro"}: e.append("keys must be exactly intro")
    intro = d.get("intro")
    if not isinstance(intro, str): e.append("intro must be a string")
    else:
        n = len(intro.split())
        if n < 20 or n > 40: e.append(f"intro must be 20-40 words, got {n}")
    blob = json.dumps(d).lower()
    e += [f"banned string reused: {b}" for b in r3.BANNED if b in blob]
    return (d if not e else None), ("; ".join(e) if e else None)

def v_product(cat, used):
    def check(d):
        e = []
        if set(d) != {"name","price","copy","category"}: e.append("keys must be name/price/copy/category")
        n = d.get("name")
        if not isinstance(n, str) or not n.strip(): e.append("name must be a non-empty string")
        elif len(n) > 40: e.append("name exceeds 40 characters")
        elif n.strip().lower() in used: e.append(f'name "{n}" is already used')
        c = d.get("copy")
        if not isinstance(c, str) or not c.strip(): e.append("copy must be a non-empty string")
        elif len(c) > 90: e.append("copy exceeds 90 characters")
        if d.get("category") != cat: e.append(f'category must be "{cat}"')
        try: price = float(d.get("price"))
        except Exception: e.append("price must be numeric"); price = None
        if price is not None and price <= 0: e.append("price must be > 0")
        blob = json.dumps(d).lower()
        e += [f"banned string reused: {b}" for b in r3.BANNED if b in blob]
        if not e: d["price"] = price
        return (d if not e else None), ("; ".join(e) if e else None)
    return check

def main():
    started = datetime.now(timezone.utc).isoformat(timespec="seconds")
    manifest_sha = json.loads((ROOT/"docs/LADDER-PROTOCOL.sha256").read_text())["docs/ladder-manifest.json"]
    summary = {"started": started, "amendment": "docs/R3B-AMENDMENT.md", "runs": {}}
    for label, req in WORDINGS.items():
        run_id = f"r3b-content-{label}"; d = RUNS / run_id; d.mkdir(parents=True, exist_ok=True)
        trace = {"run": run_id, "rung": "R3b", "mode": "decomposed model content", "task": req, "model": r3.MODEL,
                 "started_utc": started, "request": req, "request_sha256": hashlib.sha256(req.encode()).hexdigest(),
                 "manifest_sha256": manifest_sha, "stages": [], "checks": [], "repairs": []}
        meta, a1 = piece("meta", META + "\n\nREQUEST: " + req, v_meta, r3.call, trace)
        intro, a2 = piece("intro", INTRO + "\n\nREQUEST: " + req, v_intro, r3.call, trace)
        products, used, piece_labels = [], set(), {}
        if meta and intro:
            for i, cat in enumerate(CATS, start=1):
                used_txt = ", ".join(sorted(used)) or "(none)"
                p, a = piece(f"product.{i:02d}", PROD.format(i=i, cat=cat, used=used_txt), v_product(cat, used), r3.call, trace)
                piece_labels[f"product.{i:02d}"] = "ACCEPTED" if (p and a == 1) else ("ACCEPTED_AFTER_REPAIR" if p else "REJECTED")
                if p: used.add(p["name"].strip().lower()); products.append(p)
                else: break
        pieces = {"meta": "ACCEPTED" if (meta and a1 == 1) else ("ACCEPTED_AFTER_REPAIR" if meta else "REJECTED"),
                  "intro": "ACCEPTED" if (intro and a2 == 1) else ("ACCEPTED_AFTER_REPAIR" if intro else "REJECTED"),
                  **piece_labels}
        run_label = ("REJECTED" if any(v == "REJECTED" for v in pieces.values()) or len(products) != 12
                     else ("ACCEPTED_AFTER_REPAIR" if any(v == "ACCEPTED_AFTER_REPAIR" for v in pieces.values()) else "ACCEPTED"))
        trace["label"] = run_label; trace["pieces"] = pieces
        content = None
        if run_label != "REJECTED":
            content = {"brand": meta["brand"], "headline": meta["headline"], "footer_tagline": meta["footer_tagline"],
                       "intro": intro["intro"], "products": products}
            (d / "content.json").write_text(json.dumps(content, indent=1) + "\n")
            build, checks = r3.build_and_check(content, f"6b-{label}")
            trace["stages"].append({"id": f"stage-{len(trace['stages'])+1:03d}", "name": "shop.build", "mode": "code",
                "input": {"content": "content.json"}, "output": {"exit": build["exit"]}, "raw_text": build["log_tail"],
                "tokens": None, "duration_ms": build["duration_ms"], "extraction": None,
                "build": {"ok": build["ok"], "kind": "vite"}, "repairs": []})
            trace["checks"] = [{"id": k, "group": "R3b", "pass": v["pass"], "detail": v.get("detail"), "error": v.get("error")} for k, v in checks.items()]
        (d / "trace.json").write_text(json.dumps(trace, indent=1) + "\n")
        calls = len([s for s in trace["stages"] if s["mode"] == "model"])
        summary["runs"][run_id] = {"label": run_label, "calls": calls,
            "tokens": sum((s["tokens"] or 0) for s in trace["stages"] if s["mode"] == "model"),
            "pieces": pieces, "checks_pass": sum(1 for c in trace["checks"] if c["pass"]), "checks_total": len(trace["checks"])}
        print(run_id, summary["runs"][run_id])
    (RUNS / "r3b-summary.json").write_text(json.dumps(summary, indent=1) + "\n")
    print("SUMMARY", json.dumps(summary["runs"], indent=1))

main()
