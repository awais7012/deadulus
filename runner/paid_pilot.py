#!/usr/bin/env python3
"""Paid-model pilot -- e-commerce (p3), one model (openai/gpt-6-luna via OpenRouter).

Same conditions as the local runs: the p3 prompt byte-for-byte, one HumanMessage,
no system prompt, the fixed extractor, the TEMPLATE_DEFAULT gate, the Vite
scaffold, 3 attempts max with only verbatim mechanical errors fed back, strict
404 rule.

Writes to results-paid/<slug>/p3-ecommerce-react/trial-<n>/ only.
The API key is read from the environment and never printed or logged.
"""

from __future__ import annotations

import json
import os
import shutil
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

RUNNER = Path(__file__).resolve().parent
ROOT = RUNNER.parent
EVAL = ROOT / "evaluation"
sys.path.insert(0, str(RUNNER))
sys.path.insert(0, str(EVAL / "tests"))
sys.path.insert(0, str(EVAL))

from dotenv import load_dotenv  # noqa: E402
from langchain_core.messages import AIMessage, HumanMessage  # noqa: E402

import check as checkmod  # noqa: E402
import extract as extractmod  # noqa: E402
import run as runner  # noqa: E402
import eval_suite  # noqa: E402
from helpers import Ctx, install_handlers  # noqa: E402
from e7_stability import e7_stability  # noqa: E402

load_dotenv("/Users/apple/coding/fyp-research/.env")
load_dotenv(ROOT / ".env")

MODEL_ID = "openai/gpt-6-luna"
SLUG = "openai-gpt-6-luna"
PROMPT_ID = os.environ.get("PAID_PROMPT", "p3")
TRIAL = int(os.environ.get("PAID_TRIAL", "1"))
TEMPERATURE = 0.2
MAX_OUT = int(os.environ.get("PAID_MAX_TOKENS", "8192"))
SUBDIR = os.environ.get("PAID_SUBDIR", f"trial-{TRIAL}")
SEED = TRIAL                     # seed = trial number, as for the local runs
MAX_COST = 1.00
PRICE_IN = 0.0000001      # per token, from OpenRouter catalogue (USD)
PRICE_OUT = 0.0000005
PROMPT_DIR = {"p2": "p2-todo-react", "p3": "p3-ecommerce-react"}.get(PROMPT_ID, PROMPT_ID)
SUITE = "todo" if PROMPT_ID == "p2" else "ecommerce"
OUT_BASE = ROOT / "results-paid" / SLUG / PROMPT_DIR / SUBDIR


def stamp():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def client():
    from langchain_openai import ChatOpenAI
    key = os.environ.get("OPENROUTER_API_KEY")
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
        default_headers={"HTTP-Referer": "https://localhost/fyp-research",
                         "X-Title": "fyp-research raw-prompt baseline"},
    )


def usage_of(resp):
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
    return {"input_tokens": pt, "output_tokens": ct, "reasoning_tokens": rt,
            "total_tokens": total,
            "cost_reported": cost,
            "cost_computed": computed,
            "cost_basis": "from API response" if cost is not None else "computed from catalogue price",
            "cost_used": cost if cost is not None else computed,
            "raw_usage": u}


def extract_and_check(raw, dest):
    if dest.exists():
        shutil.rmtree(dest)
    checkmod.prepare_react_project(dest, runner.VITE_TEMPLATE)
    ex = extractmod.extract(raw, dest, "react")
    if not ex.ok:
        return ex, checkmod.CheckResult(ok=False, stage="extract",
                                        log_text=ex.log_text(), error_text=ex.error)
    return ex, checkmod.check_react(dest, shutil.which("npm") or "npm")


def main():
    prompt = runner.prompt_by_id(PROMPT_ID)
    OUT_BASE.mkdir(parents=True, exist_ok=True)
    cli = client()
    messages = [HumanMessage(content=prompt["text"])]
    attempts = []
    total_cost = 0.0
    passed = False
    last_error = None

    for k in range(1, 4):
        if k > 1:
            messages.append(HumanMessage(
                content=f"{runner.REPAIR_PREFIX}\n\n{last_error or '(no output)'}"))
        print(f"\n=== attempt {k} ===")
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
        content = resp.content if isinstance(resp.content, str) else json.dumps(resp.content)
        md = dict(getattr(resp, "response_metadata", None) or {})
        u = usage_of(resp)
        total_cost += (u["cost_used"] or 0.0)
        finish = md.get("finish_reason") or md.get("done_reason")
        (OUT_BASE / f"attempt-{k}.raw.txt").write_text(content)
        messages.append(AIMessage(content=content))

        ex, chk = extract_and_check(content, OUT_BASE / f"attempt-{k}")
        (OUT_BASE / f"attempt-{k}.check.log").write_text(
            ex.log_text() + ("\n" + chk.log_text if ex.ok else ""))

        meta = {
            "attempt": k, "created_at": stamp(),
            "model_requested": MODEL_ID,
            "model_returned_by_api": md.get("model_name") or md.get("model"),
            "response_id": md.get("id"),
            "params_sent": {"temperature": TEMPERATURE, "max_tokens": MAX_OUT,
                            "seed": SEED, "system_prompt": None,
                            "messages": ["HumanMessage"] if k == 1 else ["HumanMessage", "AIMessage", "HumanMessage"]},
            "seed_sent": SEED,
            "seed_honoured": "unknown (no seed echo in response)",
            "system_fingerprint": md.get("system_fingerprint"),
            "finish_reason": finish,
            "content_chars": len(content),
            "usage": u,
            "wall_seconds": round(wall, 3),
            "cumulative_cost_usd": round(total_cost, 8),
            "extraction": {"ok": ex.ok, "files": ex.files_written,
                           "unterminated": ex.unterminated, "error": ex.error},
            "check": {"ok": chk.ok, "stage": chk.stage,
                      "console_errors": chk.console_errors,
                      "page_errors": chk.page_errors,
                      "failed_requests": chk.failed_requests},
        }
        (OUT_BASE / f"attempt-{k}.meta.json").write_text(json.dumps(meta, indent=2))
        attempts.append({"attempt": k, "check_ok": chk.ok, "stage": chk.stage,
                         "finish_reason": finish,
                         "input_tokens": u["input_tokens"], "output_tokens": u["output_tokens"],
                         "reasoning_tokens": u["reasoning_tokens"],
                         "cost": u["cost_used"], "wall_seconds": round(wall, 3),
                         "truncated": finish == "length",
                         "empty_content": len(content) == 0,
                         "files": ex.files_written})
        print(f"  model={meta['model_returned_by_api']} finish={finish} "
              f"in={u['input_tokens']} out={u['output_tokens']} "
              f"reasoning={u['reasoning_tokens']} cost=${u['cost_used']} ({wall:.0f}s)")
        print(f"  check={'PASS' if chk.ok else 'FAIL'} stage={chk.stage} files={len(ex.files_written)}")
        if finish == "length":
            print("  !! TRUNCATED (finish_reason=length) -- recording, not retrying with new limits")
        if len(content) == 0:
            print("  !! EMPTY ANSWER -- recording")
        if total_cost > MAX_COST:
            print(f"  !! COST GUARD: cumulative ${total_cost:.4f} > ${MAX_COST} -- stopping")
            break
        if chk.ok:
            passed = True
            break
        last_error = (chk.error_text or "")[-4000:]

    rec = {"model": MODEL_ID, "slug": SLUG, "prompt_id": PROMPT_ID, "trial": TRIAL,
           "attempts_used": len(attempts), "passed": passed,
           "outcome": "passed" if passed else "UNRESOLVED at cap",
           "attempts": attempts, "total_cost_usd": round(total_cost, 8),
           "finished_at": stamp()}
    (OUT_BASE / "trial.json").write_text(json.dumps(rec, indent=2))
    print(f"\n-> {rec['outcome']} ({len(attempts)} attempts), total cost ${total_cost:.6f}")

    # frozen suite E1-E6 + E7 on the final artifact
    final = OUT_BASE / f"attempt-{rec['attempts_used']}"
    if (final / "dist" / "index.html").exists():
        shutil.rmtree(OUT_BASE / "final", ignore_errors=True)
        shutil.copytree(final / "dist", OUT_BASE / "final" / "dist")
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
                print(f"\n{SUITE.upper()}: {sum(1 for f in req if f['status']=='PASS')}/{len(req)} PASS")
                for f in req:
                    print(f"   {f['feature']:<32} {f['status']:<10} {f['detail'][:70]}")
                if PROMPT_ID == "p3":
                    ctxp = browser.new_context(viewport={"width": 1280, "height": 800})
                    page = ctxp.new_page(); page.set_default_timeout(9000)
                    ctx = Ctx(page=page, base_url="")
                    install_handlers(ctx)
                    with checkmod.serve(final / "dist") as u2:
                        page.goto(u2, wait_until="load"); page.wait_for_timeout(300)
                        r7 = e7_stability(ctx)
                    (OUT_BASE / "e7.json").write_text(json.dumps(
                        {"status": r7.status, "detail": r7.detail}, indent=2))
                    print(f"E7: {r7.status} -- {r7.detail[:100]}")
                    ctxp.close()
            finally:
                browser.close()
    else:
        print("\nno built artifact -- feature suite and E7 not runnable")


if __name__ == "__main__":
    main()
