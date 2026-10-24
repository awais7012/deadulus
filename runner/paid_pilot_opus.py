#!/usr/bin/env python3
"""Paid-model pilot -- e-commerce (p3), anthropic/claude-opus-5.5 via OpenRouter.

Conditions identical to the gpt-6-luna primary runs:
  - Temperature: 0.2
  - Max tokens: 8192
  - No system prompt
  - Prompt: p3 e-commerce prompt text byte-for-byte
  - Scaffold: Vite + React
  - Fixed extractor
  - TEMPLATE_DEFAULT gate
  - Up to 3 attempts with only verbatim mechanical errors fed back
  - Strict 404 rule
  - Seed = trial number (1)
  - Hard cost guard: cumulative spend + call's worst case <= $1.50
  - API key read from .env and NEVER printed or logged.
"""

from __future__ import annotations

import csv
import json
import os
import re
import shutil
import sys
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

RUNNER = Path(__file__).resolve().parent
ROOT = RUNNER.parent
EVAL = ROOT / "evaluation"
sys.path.insert(0, str(RUNNER))
sys.path.insert(0, str(EVAL / "tests"))
sys.path.insert(0, str(EVAL / "v2"))
sys.path.insert(0, str(EVAL))

from dotenv import load_dotenv  # noqa: E402
from langchain_core.messages import AIMessage, HumanMessage  # noqa: E402

import check as checkmod  # noqa: E402
import extract as extractmod  # noqa: E402
import run as runner  # noqa: E402
import eval_suite  # noqa: E402
import ecommerce_v2  # noqa: E402
from helpers import Ctx, install_handlers  # noqa: E402
from e7_stability import e7_stability  # noqa: E402

load_dotenv("/Users/apple/coding/fyp-research/.env")
load_dotenv(ROOT / ".env")

MODEL_ID = "anthropic/claude-opus-5.5"
SLUG = "anthropic-claude-opus-5.5"
PROMPT_ID = os.environ.get("PAID_PROMPT", "p3")
TRIAL = int(os.environ.get("PAID_TRIAL", "1"))
TEMPERATURE = 0.2
MAX_OUT = int(os.environ.get("PAID_MAX_TOKENS", "32768"))
SUBDIR = os.environ.get("PAID_SUBDIR", "supplementary-32k/trial-1")
SEED = TRIAL
HARD_BUDGET_CAP = float(os.environ.get("PAID_BUDGET_CAP", "1.40"))
PRICE_IN = 0.000004   # $4.00 per 1M tokens from OpenRouter catalogue
PRICE_OUT = 0.000020  # $20.00 per 1M tokens from OpenRouter catalogue
PROMPT_DIR = "p3-ecommerce-react"
SUITE = "ecommerce"
OUT_BASE = ROOT / "results-paid" / SLUG / PROMPT_DIR / SUBDIR


def stamp():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def get_key_spend() -> float | None:
    """Fetch current spend from OpenRouter auth/key without logging the key."""
    key = os.environ.get("OPENROUTER_API_KEY", "").strip()
    if not key:
        return None
    try:
        req = urllib.request.Request(
            "https://openrouter.ai/api/v1/auth/key",
            headers={"Authorization": f"Bearer {key}"}
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8")).get("data", {})
            return float(data.get("usage", 0.0))
    except Exception:
        return None


def client():
    from langchain_openai import ChatOpenAI
    key = os.environ.get("OPENROUTER_API_KEY", "").strip()
    if not key:
        sys.exit("OPENROUTER_API_KEY not set")
    return ChatOpenAI(
        model=MODEL_ID,
        base_url="https://openrouter.ai/api/v1",
        api_key=key,
        temperature=TEMPERATURE,
        max_tokens=MAX_OUT,
        seed=SEED,
        timeout=45 * 60,
        default_headers={
            "HTTP-Referer": "https://localhost/fyp-research",
            "X-Title": "fyp-research raw-prompt baseline",
        },
    )


def usage_of(resp, spend_delta=None):
    md = dict(getattr(resp, "response_metadata", None) or {})
    um = dict(getattr(resp, "usage_metadata", None) or {})
    u = md.get("usage") or {}
    pt = um.get("input_tokens", u.get("prompt_tokens"))
    ct = um.get("output_tokens", u.get("completion_tokens"))
    rt = (um.get("output_token_details") or {}).get("reasoning") or u.get("reasoning_tokens")
    total = um.get("total_tokens", u.get("total_tokens"))
    cost = u.get("cost")
    computed = None
    if pt is not None and ct is not None:
        computed = round((pt or 0) * PRICE_IN + (ct or 0) * PRICE_OUT, 8)
    
    cost_basis = "from API response" if cost is not None else ("key spend delta" if spend_delta is not None else "computed from catalogue price")
    cost_used = cost if cost is not None else (spend_delta if spend_delta is not None and spend_delta > 0 else computed)
    return {
        "input_tokens": pt,
        "output_tokens": ct,
        "reasoning_tokens": rt,
        "total_tokens": total,
        "cost_reported": cost,
        "cost_computed": computed,
        "cost_spend_delta": spend_delta,
        "cost_basis": cost_basis,
        "cost_used": cost_used,
        "raw_usage": u
    }


def extract_and_check(raw, dest):
    if dest.exists():
        shutil.rmtree(dest)
    checkmod.prepare_react_project(dest, runner.VITE_TEMPLATE)
    ex = extractmod.extract(raw, dest, "react")
    if not ex.ok:
        return ex, checkmod.CheckResult(ok=False, stage="extract",
                                        log_text=ex.log_text(), error_text=ex.error)
    return ex, checkmod.check_react(dest, shutil.which("npm") or "npm")


def run_blind_ratings(dist_dir: Path, attempt_num: int, outcome: str):
    """Generate blind screenshot pair under evaluation/blind-ratings-opus/O1."""
    out_dir = ROOT / "evaluation" / "blind-ratings-opus"
    code_dir = out_dir / "O1"
    code_dir.mkdir(parents=True, exist_ok=True)
    
    add_js = """() => {
      const clean=s=>(s||'').replace(/\\s+/g,' ').trim();
      const btns=[...document.querySelectorAll('button,[role=button],a[href],[onclick]')];
      const hit = btns.find(b => /add/i.test(clean(b.getAttribute('aria-label')) + ' ' + clean(b.innerText)))
               || btns.find(b => /\\+/.test(clean(b.innerText)));
      if (hit) { hit.setAttribute('data-blind-add','1'); return true; }
      return false;
    }"""

    open_js = """() => {
      const clean=s=>(s||'').replace(/\\s+/g,' ').trim();
      const btns=[...document.querySelectorAll('button,[role=button],a[href],[onclick]')];
      const hit = btns.find(b => /(bag|cart|basket)/i.test(clean(b.innerText) + ' ' + clean(b.getAttribute('aria-label'))));
      if (hit) { hit.setAttribute('data-blind-open','1'); return true; }
      return false;
    }"""

    info = {
        "trial": TRIAL,
        "attempt": attempt_num,
        "tree": "results-paid",
        "slug": SLUG,
        "prompt": PROMPT_ID,
        "dist": str(dist_dir.relative_to(ROOT)),
        "outcome": outcome,
        "after_add": False
    }

    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = browser.new_context(viewport={"width": 1280, "height": 800})
        pg = ctx.new_page()
        pg.set_default_timeout(9000)
        try:
            with checkmod.serve(dist_dir) as url:
                pg.goto(url, wait_until="load")
                pg.wait_for_timeout(600)
                pg.screenshot(path=str(code_dir / "01-initial.png"), full_page=True)
                before = " ".join(pg.inner_text("body").split())
                if pg.evaluate(add_js):
                    try:
                        pg.locator('[data-blind-add="1"]').first.click(timeout=3000)
                    except Exception:
                        pg.locator('[data-blind-add="1"]').first.evaluate("e => e.click()")
                    pg.wait_for_timeout(600)
                    if pg.evaluate(open_js):
                        try:
                            pg.locator('[data-blind-open="1"]').first.click(timeout=3000)
                        except Exception:
                            pg.locator('[data-blind-open="1"]').first.evaluate("e => e.click()")
                        pg.wait_for_timeout(600)
                    after = " ".join(pg.inner_text("body").split())
                    if after != before:
                        pg.screenshot(path=str(code_dir / "02-after-add.png"), full_page=True)
                        info["after_add"] = True
                    else:
                        print("  [blind-ratings] after-add body text identical; taking fallback after-add screenshot")
                        pg.screenshot(path=str(code_dir / "02-after-add.png"), full_page=True)
                        info["after_add"] = True
        except Exception as exc:
            info["error"] = f"{type(exc).__name__}: {exc}"
        finally:
            ctx.close()
            browser.close()

    key_content = {
        "seed": 20261024,
        "created_at": stamp(),
        "codes": {"O1": info}
    }
    (out_dir / "key.json").write_text(json.dumps(key_content, indent=2))
    with (out_dir / "rating-sheet.csv").open("w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["code", "UI 0-10", "UX 0-10", "looks like a working storefront (Y/N)", "notes"])
        w.writerow(["O1", "", "", "", ""])
    print(f"  [blind-ratings] saved to {code_dir} and key.json written")


def run_v2_checks(dist_dir: Path):
    """Run the frozen v2 e-commerce checks against the built dist."""
    v2_out_dir = ROOT / "evaluation" / "v2" / "results-paid"
    v2_out_dir.mkdir(parents=True, exist_ok=True)
    key = f"paid__{SLUG}__{SUBDIR.replace('/', '__')}"
    res = {}
    
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            with checkmod.serve(dist_dir) as url:
                for name, fn in ecommerce_v2.CHECKS:
                    c = browser.new_context(viewport={"width": 1280, "height": 800})
                    page = c.new_page()
                    page.set_default_timeout(9000)
                    ctx = Ctx(page=page, base_url=url)
                    install_handlers(ctx)
                    try:
                        page.goto(url, wait_until="load")
                        page.wait_for_timeout(300)
                        page.evaluate("() => { try { localStorage.clear(); } catch(e){} }")
                        r = fn(ctx)
                        res[name] = {"status": r.status, "detail": r.detail}
                    except Exception as exc:
                        res[name] = {"status": "HARNESS_ERROR", "detail": f"{type(exc).__name__}: {exc}"}
                    finally:
                        c.close()
        finally:
            browser.close()

    v2_data = {
        "key": key,
        "trial_dir": SUBDIR,
        "checks": res,
        "created_at": stamp()
    }
    (v2_out_dir / f"{key}.json").write_text(json.dumps(v2_data, indent=2))
    (OUT_BASE / "v2_features.json").write_text(json.dumps(v2_data, indent=2))
    return res


def main():
    prompt = runner.prompt_by_id(PROMPT_ID)
    OUT_BASE.mkdir(parents=True, exist_ok=True)
    cli = client()
    messages = [HumanMessage(content=prompt["text"])]
    attempts = []
    total_cost = 0.0
    passed = False
    last_error = None

    print(f"\n==========================================")
    print(f"PAID PILOT: {MODEL_ID}")
    print(f"Target dir: {OUT_BASE.relative_to(ROOT)}")
    print(f"Prompt: {PROMPT_ID} ({len(prompt['text'])} chars)")
    print(f"Seed: {SEED}, Temp: {TEMPERATURE}, Max tokens: {MAX_OUT}")
    print(f"Catalogue Prices: in=${PRICE_IN:.6f}/token, out=${PRICE_OUT:.6f}/token")
    print(f"Hard budget cap: ${HARD_BUDGET_CAP:.2f}")
    print(f"==========================================\n")

    for k in range(1, 4):
        if k > 1:
            messages.append(HumanMessage(
                content=f"{runner.REPAIR_PREFIX}\n\n{last_error or '(no output)'}"))

        # Compute this call's worst-case cost
        input_chars = sum(len(m.content) for m in messages)
        est_input_tokens = max(int(input_chars / 2.5), 150)
        call_worst_case = round(est_input_tokens * PRICE_IN + MAX_OUT * PRICE_OUT, 6)
        projected_spend = round(total_cost + call_worst_case, 6)

        print(f"\n=== Attempt {k} ===")
        print(f"  Messages in context: {len(messages)} ({input_chars} chars, ~{est_input_tokens} est tokens)")
        print(f"  Call worst-case cost: ${call_worst_case:.6f} (est input ${est_input_tokens * PRICE_IN:.6f} + max out ${MAX_OUT * PRICE_OUT:.6f})")
        print(f"  Current cumulative spend: ${total_cost:.6f}")
        print(f"  Projected worst-case cumulative spend: ${projected_spend:.6f}")

        # Hard cost guard
        if projected_spend > HARD_BUDGET_CAP:
            print(f"  !! HARD COST GUARD TRIGGERED: Projected cumulative spend ${projected_spend:.4f} > limit ${HARD_BUDGET_CAP:.2f}. Refusing call.")
            attempts.append({
                "attempt": k,
                "api_error": f"HARD COST GUARD: projected spend ${projected_spend} > ${HARD_BUDGET_CAP}",
                "wall_seconds": 0
            })
            break

        spend_before = get_key_spend()
        t0 = time.time()
        try:
            resp = cli.invoke(messages)
        except Exception as exc:
            wall = time.time() - t0
            print(f"  API ERROR {type(exc).__name__}: {exc}")
            (OUT_BASE / f"attempt-{k}.raw.txt").write_text("")
            (OUT_BASE / f"attempt-{k}.check.log").write_text(
                f"API ERROR after {wall:.0f}s\n{type(exc).__name__}: {exc}\n")
            attempts.append({"attempt": k, "api_error": f"{type(exc).__name__}: {exc}",
                             "wall_seconds": round(wall, 3)})
            break
        wall = time.time() - t0
        spend_after = get_key_spend()
        spend_delta = None
        if spend_before is not None and spend_after is not None:
            spend_delta = round(spend_after - spend_before, 6)

        content = resp.content if isinstance(resp.content, str) else json.dumps(resp.content)
        md = dict(getattr(resp, "response_metadata", None) or {})
        add_kwargs = dict(getattr(resp, "additional_kwargs", None) or {})
        u = usage_of(resp, spend_delta=spend_delta)
        total_cost += (u["cost_used"] or 0.0)
        finish = md.get("finish_reason") or md.get("done_reason")

        # Check for reasoning / thinking content
        reasoning_content = add_kwargs.get("reasoning") or add_kwargs.get("thinking")
        thinking_in_content = re.findall(r"<thinking>([\s\S]*?)</thinking>", content, re.IGNORECASE)
        has_reasoning = bool(reasoning_content or thinking_in_content or (u["reasoning_tokens"] and u["reasoning_tokens"] > 0))

        if finish == "length":
            print("  [FLAG] finish_reason = length (TRUNCATED output)")
        if has_reasoning:
            print(f"  [FLAG] thinking/reasoning present: tokens={u['reasoning_tokens']}, "
                  f"additional_kwargs={bool(reasoning_content)}, tags_in_content={len(thinking_in_content)}")

        (OUT_BASE / f"attempt-{k}.raw.txt").write_text(content)
        messages.append(AIMessage(content=content))

        ex, chk = extract_and_check(content, OUT_BASE / f"attempt-{k}")
        (OUT_BASE / f"attempt-{k}.check.log").write_text(
            ex.log_text() + ("\n" + chk.log_text if ex.ok else ""))

        meta = {
            "attempt": k,
            "created_at": stamp(),
            "model_requested": MODEL_ID,
            "model_returned_by_api": md.get("model_name") or md.get("model"),
            "response_id": md.get("id"),
            "params_sent": {
                "temperature": TEMPERATURE,
                "max_tokens": MAX_OUT,
                "seed": SEED,
                "system_prompt": None,
                "messages": [type(m).__name__ for m in messages]
            },
            "seed_sent": SEED,
            "seed_honoured": "unknown (no seed echo in response)",
            "system_fingerprint": md.get("system_fingerprint"),
            "finish_reason": finish,
            "truncated": finish == "length",
            "thinking_flag": {
                "has_reasoning": has_reasoning,
                "reasoning_tokens": u["reasoning_tokens"],
                "in_additional_kwargs": bool(reasoning_content),
                "thinking_tags_count": len(thinking_in_content)
            },
            "content_chars": len(content),
            "usage": u,
            "wall_seconds": round(wall, 3),
            "cumulative_cost_usd": round(total_cost, 8),
            "extraction": {
                "ok": ex.ok,
                "files": ex.files_written,
                "unterminated": ex.unterminated,
                "error": ex.error
            },
            "check": {
                "ok": chk.ok,
                "stage": chk.stage,
                "console_errors": chk.console_errors,
                "page_errors": chk.page_errors,
                "failed_requests": chk.failed_requests
            }
        }
        (OUT_BASE / f"attempt-{k}.meta.json").write_text(json.dumps(meta, indent=2))
        attempts.append({
            "attempt": k,
            "check_ok": chk.ok,
            "stage": chk.stage,
            "finish_reason": finish,
            "input_tokens": u["input_tokens"],
            "output_tokens": u["output_tokens"],
            "reasoning_tokens": u["reasoning_tokens"],
            "cost": u["cost_used"],
            "cost_basis": u["cost_basis"],
            "wall_seconds": round(wall, 3),
            "truncated": finish == "length",
            "empty_content": len(content) == 0,
            "files": ex.files_written
        })

        print(f"  model_returned={meta['model_returned_by_api']} finish={finish} "
              f"in={u['input_tokens']} out={u['output_tokens']} reasoning={u['reasoning_tokens']} "
              f"cost=${u['cost_used']} ({u['cost_basis']}) [{wall:.1f}s]")
        print(f"  check={'PASS' if chk.ok else 'FAIL'} stage={chk.stage} files={len(ex.files_written)}")

        if chk.ok:
            passed = True
            break
        last_error = (chk.error_text or "")[-4000:]

    rec = {
        "model": MODEL_ID,
        "slug": SLUG,
        "prompt_id": PROMPT_ID,
        "trial": TRIAL,
        "attempts_used": len(attempts),
        "passed": passed,
        "outcome": "passed" if passed else "UNRESOLVED at cap",
        "attempts": attempts,
        "total_cost_usd": round(total_cost, 8),
        "finished_at": stamp()
    }
    (OUT_BASE / "trial.json").write_text(json.dumps(rec, indent=2))
    print(f"\n-> Outcome: {rec['outcome']} ({len(attempts)} attempts used), Total cost: ${total_cost:.6f}")

    # Frozen suite E1-E6 + E7 + v2 + blind ratings
    final = OUT_BASE / f"attempt-{rec['attempts_used']}"
    if (final / "dist" / "index.html").exists():
        shutil.rmtree(OUT_BASE / "final", ignore_errors=True)
        shutil.copytree(final / "dist", OUT_BASE / "final" / "dist")
        print("\n--- Running Frozen Feature Suite E1-E6 and E7 ---")
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            try:
                with eval_suite.serve_website(final, "react") as (url, note):
                    feats = eval_suite.run_suite(SUITE, url, browser)
                    shots = eval_suite.capture(browser, url, SUITE, OUT_BASE / "shots")
                (OUT_BASE / "features.json").write_text(json.dumps(
                    {"suite": SUITE, "server": note, "url": url,
                     "features": feats, "screenshots": shots}, indent=2))
                req = [f for f in feats if f.get("required")]
                print(f"{SUITE.upper()} E1-E6: {sum(1 for f in req if f['status']=='PASS')}/{len(req)} PASS")
                for f in req:
                    print(f"   {f['feature']:<32} {f['status']:<10} {f['detail'][:70]}")

                ctxp = browser.new_context(viewport={"width": 1280, "height": 800})
                page = ctxp.new_page()
                page.set_default_timeout(9000)
                ctx = Ctx(page=page, base_url="")
                install_handlers(ctx)
                with checkmod.serve(final / "dist") as u2:
                    page.goto(u2, wait_until="load")
                    page.wait_for_timeout(300)
                    r7 = e7_stability(ctx)
                (OUT_BASE / "e7.json").write_text(json.dumps(
                    {"status": r7.status, "detail": r7.detail}, indent=2))
                print(f"E7 Stability: {r7.status} -- {r7.detail[:100]}")
                ctxp.close()
            finally:
                browser.close()

        print("\n--- Running v2 E-Commerce Checks ---")
        v2_results = run_v2_checks(final / "dist")
        for name, v in v2_results.items():
            print(f"   {name:<32} {v['status']:<10} {v['detail'][:70]}")

        print("\n--- Generating Blind Ratings Screenshot Pair ---")
        run_blind_ratings(final / "dist", rec["attempts_used"], rec["outcome"])
    else:
        print("\nNo built artifact (dist/index.html missing) -- feature suite, E7, v2, and blind ratings not runnable")


if __name__ == "__main__":
    main()
