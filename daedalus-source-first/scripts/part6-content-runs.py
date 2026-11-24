#!/usr/bin/env python3
"""Part 6 — can the local 7B produce the slot content object? Local Ollama only, no other host.
Writes results once under evidence/part6-runs/<request>-seed<N>/ and never overwrites them."""
import hashlib, importlib.util, json, shutil, sys, time, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("p5", ROOT / "scripts/part5-render.py")
p5 = importlib.util.module_from_spec(spec); spec.loader.exec_module(p5)

OLLAMA = "http://127.0.0.1:11434/api/generate"
MODEL = "qwen2.5-coder:7b"
RUNS = ROOT / "evidence/part6-runs"; SHOTS = ROOT / "evidence/part6-shots"
SHOTS.mkdir(parents=True, exist_ok=True)
REQUESTS = {
 "shirt": "Make an e-commerce website for a shirt shop.",
 "sneaker": "Build a premium sneaker product website with a large animated product hero, product colourway selection, pricing, details and responsive layout.",
}
SYSTEM = "You are a content writer for a small online shop. Reply with ONE JSON object only, no prose, no markdown fences."
BANNED = ["kestrel","vapor pace","onyx","trail","cloud","cobalt","pottery","seed-footwear",
          "xyz","everyday oxford","weekend tee","field shirt"]
USER = """Write the storefront content for this request:
{req}

Return exactly this JSON shape:
{{"brand": string, "headline": string, "intro": string,
 "products": [{{"name": string, "price": number, "copy": string}}]}}

Rules:
- exactly 3 products, each with a name, a numeric price in USD (no currency symbol), and a one-line copy (max 90 characters);
- all strings non-empty; headline max 60 characters; intro 20-40 words;
- do not reuse any of these strings: Kestrel, Vapor Pace, Onyx, Trail, Cloud, Cobalt, pottery, seed-footwear, XYZ, Everyday Oxford, Weekend Tee, Field Shirt;
- no reviews, ratings, stock counts, shipping promises or discounts."""

def call(prompt, seed, num_predict=600):
    body = json.dumps({"model": MODEL, "prompt": prompt, "stream": False,
                       "options": {"temperature": 0, "seed": seed, "num_ctx": 4096, "num_predict": num_predict}}).encode()
    t0 = time.time()
    req = urllib.request.Request(OLLAMA, data=body, headers={"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=900) as r:
        d = json.loads(r.read())
    return {"raw": d.get("response", ""), "eval_count": d.get("eval_count"), "done_reason": d.get("done_reason"),
            "seconds": round(time.time() - t0, 1)}

def validate(raw):
    try:
        text = raw.strip()
        if text.startswith("```"):
            text = text.split("\n", 1)[1] if "\n" in text else text
            text = text.rsplit("```", 1)[0]
        d = json.loads(text)
    except Exception as e:
        return None, f"not valid JSON: {e}"
    errors = []
    if set(d) != {"brand", "headline", "intro", "products"}: errors.append(f"top-level keys must be exactly brand/headline/intro/products, got {sorted(d)}")
    for k in ("brand", "headline", "intro"):
        if not isinstance(d.get(k), str) or not d[k].strip(): errors.append(f"{k} must be a non-empty string")
    if isinstance(d.get("headline"), str) and len(d["headline"]) > 60: errors.append("headline exceeds 60 characters")
    ps = d.get("products")
    if not isinstance(ps, list) or len(ps) != 3: errors.append("products must be an array of exactly 3 entries")
    else:
        for i, p in enumerate(ps):
            if not isinstance(p, dict): errors.append(f"products[{i}] must be an object"); continue
            if set(p) != {"name", "price", "copy"}: errors.append(f"products[{i}] keys must be name/price/copy")
            if not isinstance(p.get("name"), str) or not p["name"].strip(): errors.append(f"products[{i}].name must be a non-empty string")
            if not isinstance(p.get("copy"), str) or not p["copy"].strip(): errors.append(f"products[{i}].copy must be a non-empty string")
            if isinstance(p.get("copy"), str) and len(p["copy"]) > 90: errors.append(f"products[{i}].copy exceeds 90 characters")
            pr = p.get("price")
            try: pr = float(pr)
            except Exception: errors.append(f"products[{i}].price must be numeric"); continue
            if pr <= 0: errors.append(f"products[{i}].price must be > 0")
            else: ps[i]["price"] = pr
    blob = json.dumps(d).lower()
    hits = [b for b in BANNED if b in blob]
    if hits: errors.append(f"banned strings reused: {hits}")
    return (d if not errors else None), ("; ".join(errors) if errors else None)

def content_object(d, kind):
    """Code supplies domain/eyebrow/note/story/currency/details and the asset ids (asset-search)."""
    ids, audit = p5.content_for(kind)  # asset-search selection only
    assets = p5.ASSETS
    picked = [a for a in ids["products"] if a.get("assetId")] or []
    asset_ids = [p["assetId"] for p in picked][:3] if isinstance(picked, list) else []
    # p5.content_for returns (content, audit); recover the chosen ids from the audit
    chosen = [i for i in audit["chosen"]][:3]
    if len(chosen) < 3: chosen = [i for i in p5.LIB_IDS if assets[i]["category"] == audit["chosen"] and False] or chosen
    chosen = (chosen * 3)[:3]
    return {
        "domain": "shirts" if kind == "shirt" else "footwear",
        "brand": d["brand"], "eyebrow": "Shirts" if kind == "shirt" else "Footwear",
        "heading": d["headline"], "intro": d["intro"],
        "note": "Demonstration catalogue; no live stock or checkout.",
        "story": d["intro"], "storyHeading": "Story", "currency": "$",
        "details": [{"label": "Category", "value": "Apparel" if kind == "shirt" else "Footwear"}],
        "products": [{"name": p["name"], "price": p["price"], "copy": p["copy"], "assetId": chosen[i]}
                     for i, p in enumerate(d["products"])],
    }

def main():
    only = sys.argv[1] if len(sys.argv) > 1 else None
    rows = []
    for kind, req in REQUESTS.items():
        for seed in (1, 2, 3):
            run_id = f"{kind}-seed{seed}"
            if only and only != run_id: continue
            d = RUNS / run_id
            if (d / "run.json").exists():
                rows.append(json.loads((d / "run.json").read_text())); continue   # write-once
            d.mkdir(parents=True, exist_ok=True)
            user = USER.format(req=req)
            result = {"run": run_id, "request": req, "seed": seed, "attempts": 0, "tokens": 0, "seconds": 0}
            parsed = None
            for attempt in (1, 2):
                prompt = f"<|im_start|>system\n{SYSTEM}\n<|im_end|>\n<|im_start|>user\n{user + ('' if attempt == 1 else chr(10) + chr(10) + 'VALIDATION ERROR: ' + err)}\n<|im_end|>\n<|im_start|>assistant\n"
                (d / f"attempt-{attempt}.prompt.txt").write_text(prompt)
                r = call(prompt, seed)
                (d / f"attempt-{attempt}.response.txt").write_text(r["raw"])
                parsed, err = validate(r["raw"])
                result["attempts"] = attempt; result["tokens"] += (r["eval_count"] or 0); result["seconds"] += r["seconds"]
                (d / "validation.json").write_text(json.dumps({"attempt": attempt, "valid": parsed is not None,
                                                               "error": err}, indent=1) + "\n")
                if parsed: break
            result["label"] = ("ACCEPTED" if parsed and result["attempts"] == 1 else
                               "ACCEPTED_AFTER_REPAIR" if parsed else "REJECTED")
            if parsed:
                content = content_object(parsed, kind)
                result["model_fields"] = {k: parsed[k] for k in ("brand", "headline", "intro")}
                result["model_products"] = parsed["products"]
                try:
                    tmp, dest = p5.make_copy(kind)
                    try:
                        filled = p5.fill(dest, content)
                        code_t, out_t = p5.run([str(p5.TSC), "-p", "tsconfig.json", "--noEmit"], dest)
                        code_v, out_v = p5.run([str(p5.VITE), "build"], dest)
                        result.update(identity=filled["identity"]["ok"], tsc=code_t, vite=code_v)
                        if code_v == 0:
                            rowsapi = [{"id": 700 + i, "name": p["name"], "description": p["copy"],
                                        "price": p["price"], "currency": "USD", "category": "apparel",
                                        "imageUrl": f"/media/library/{p['assetId']}.webp",
                                        "image_url": f"/media/library/{p['assetId']}.webp"}
                                       for i, p in enumerate(content["products"])]
                            httpd, port = p5.serve(dest / "dist", rowsapi)
                            try:
                                p5.OUT = SHOTS
                                m = p5.measure(f"http://127.0.0.1:{port}/generated-product",
                                               hashlib.sha256(run_id.encode()).hexdigest()[:10], True)
                            finally:
                                httpd.shutdown()
                            used = []
                            for u in m.get("images", []):
                                for aid in p5.ASSETS:
                                    if f"/media/library/{aid}." in u and aid not in used: used.append(aid)
                            cats = {aid: p5.ASSETS[aid]["category"] for aid in used}
                            result.update(assetIds=used,
                                          shirtPhotos=sum(1 for c in cats.values() if c == "shirts"),
                                          nonShirtPhotos=sum(1 for c in cats.values() if c != "shirts"),
                                          silhouettes=sum(1 for u in m.get("images", []) if "silhouette" in u),
                                          diagnostics=m.get("diagnostics_found", []),
                                          type=m.get("type"), shots=m.get("screenshots"))
                            # (g) leak check on this page
                            leak = [b for b in BANNED if b in (m.get("text") or "").lower()]
                            result["leak_hits"] = leak; result["g_pass"] = not leak
                    finally:
                        shutil.rmtree(tmp, ignore_errors=True)
                except Exception as e:
                    result["render_error"] = str(e)[:400]
            (d / "run.json").write_text(json.dumps(result, indent=1) + "\n")
            rows.append(result)
            print(f"  {run_id:16s} {result['label']:24s} attempts={result['attempts']} tokens={result['tokens']} "
                  f"{result['seconds']}s " + (f"g={'PASS' if result.get('g_pass') else 'FAIL'}" if 'g_pass' in result else ""))
    (ROOT / "docs/part6-runs.json").write_text(json.dumps(rows, indent=1) + "\n")
    mapping = {hashlib.sha256(r["run"].encode()).hexdigest()[:10]: r["run"] for r in rows if r.get("shots")}
    (SHOTS / "MAPPING.json").write_text(json.dumps(mapping, indent=1) + "\n")
    print("wrote docs/part6-runs.json")

if __name__ == "__main__":
    main()
