#!/usr/bin/env python3
"""Generate REPORT.md for both the P1 stage and the React stage.

Draws on:
  results/<slug>/<prompt>/trial-<n>/trial.json      generation outcome
  results/.../verdict.json                          human verdicts (never written here)
  evaluation/results/<trial_key>.tests.json         feature tests
  evaluation/judge/<blind-id>.json                  judge scores (supplementary, uncalibrated)
  evaluation/blind-map.json                         blind id -> trial key
"""

from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

RUNNER = Path(__file__).resolve().parent
ROOT = RUNNER.parent
EVAL = ROOT / "evaluation"
RESULTS = ROOT / "results"
TEMPLATE_DIR = ROOT / "runner" / ".cache" / "vite-react"

sys.path.insert(0, str(RUNNER))
import check as checkmod  # noqa: E402


def trial_view(tr) -> dict:
    """Trial view with the TEMPLATE_DEFAULT gate applied to attempt-1 and the final attempt.

    The gate is re-evaluated from the artifacts on disk; nothing on disk is changed.
    """
    tdir, rec = tr["tdir"], tr["rec"]
    atts = rec["attempts"]
    try:
        g1 = checkmod.template_default_gate(tdir / "attempt-1", TEMPLATE_DIR)
        gf = checkmod.template_default_gate(
            tdir / f"attempt-{rec['attempts_used']}", TEMPLATE_DIR)
    except Exception:
        g1, gf = {"flagged": False}, {"flagged": False}
    flagged = bool(gf.get("flagged"))
    relabel = flagged and rec.get("outcome") == "passed"
    return {
        "first_ok": bool(atts and atts[0].get("check_ok")) and not g1.get("flagged"),
        "final_ok": bool(rec.get("passed")) and not flagged,
        "flagged": flagged,
        "relabel": relabel,
        "outcome": ("FAIL (template default)" if relabel else rec["outcome"]),
        "note": (f"original label: {rec['outcome']}" if relabel else
                 ("template default (was already unresolved)" if flagged else "")),
        "reason": gf.get("reason", ""),
    }

PROMPT_DIRS = {"p1": "p1-todo-vanilla", "p2": "p2-todo-react",
               "p3": "p3-storefront", "p4": "p4-portfolio"}
SUITE_BY_PROMPT = {"p1": "todo", "p2": "todo", "p3": "ecommerce", "p4": "portfolio"}
CONFIG_ORDER = ["qwen2.5-coder-7b", "qwen3-8b", "qwen3-8b-nothink",
                "llama3.1-8b", "deepseek-coder-6.7b"]


def load(p: Path, default=None):
    try:
        return json.loads(Path(p).read_text())
    except Exception:
        return default


def _code(name: str) -> str:
    m = re.search(r"E\d+", name or "")
    return m.group(0) if m else name


def trials_for(prompt_id: str):
    """Merged view: results/ plus results-fixed/ overrides.

    A trial rebuilt with the fixed extractor supersedes the original; an original
    trial that carries INVALID.json is kept and flagged, never hidden.
    """
    pdir_name = PROMPT_DIRS[prompt_id]
    out = {}

    def scan(base: Path, source: str, mark_invalid: bool):
        if not base.exists():
            return
        for slug_dir in sorted(base.iterdir()):
            if not slug_dir.is_dir():
                continue
            for tdir in sorted((slug_dir / pdir_name).glob("trial-*"),
                               key=lambda p: int(p.name.split("-")[1])):
                rec = load(tdir / "trial.json")
                if not rec:
                    continue
                t = int(tdir.name.split("-")[1])
                out[(slug_dir.name, t)] = {
                    "slug": slug_dir.name, "trial": t, "rec": rec, "tdir": tdir,
                    "source": source,
                    "invalid": mark_invalid and (tdir / "INVALID.json").exists(),
                }

    scan(RESULTS, "results", True)
    scan(ROOT / "results-fixed", "results-fixed", False)
    return [out[k] for k in sorted(out)]


def gen() -> Path:
    blind = load(EVAL / "blind-map.json", {}) or {}
    by_trial_key = {v["trial_key"]: k for k, v in blind.items()}

    lines = ["# langchain-baseline — REPORT", "",
             f"_Regenerated {datetime.now(timezone.utc).isoformat(timespec='seconds')} "
             f"from results/ and evaluation/._", "",
             "Raw-prompt baseline, two stages. One HumanMessage per attempt plus conversation "
             "history on repairs; no system prompt, no agent, no tools, no chain, no retrieval. "
             "The model's output is never edited, patched or completed; extraction only splits "
             "what the model produced.", ""]

    lines += ["## Profiles", "",
              "| profile | temperature | num_ctx | num_predict | seed | used by |",
              "|---|---|---|---|---|---|",
              "| p1 | 0.2 | 8192 | 4096 | trial no. | P1 and the qwen3-8b-nothink P1 runs |",
              "| react | 0.2 | 12288 | 8192 | trial no. | React prompts |", "",
              "The React profile was specified as num_ctx=16384 and lowered to **12288** because "
              "deepseek-coder:6.7b loaded at 90% GPU at 16384 on this 16 GB machine "
              "(operator-approved). See logs/methodology-changes.md.", ""]

    lines += ["## Setup", "",
              "- **Ollama server version: 0.40.8 (pinned).** The server restarted and upgraded "
              "from 0.40.6 to 0.40.8 on 2026-10-22 16:39 (Ollama.app auto-update), which crashed "
              "one R1 attempt mid-generation. A hard CLI pin is **not possible** on this machine: "
              "the server is the self-updating GUI app and it refuses a scripted quit, and running "
              "the Homebrew binary instead yields an older 0.21.1 server. Mitigation: the version "
              "is recorded in **every attempt's meta file**, and the stage runner checks "
              "`/api/version` before the stage and after every trial, stopping the run if it "
              "drifts from 0.40.8. To restore the app afterwards: `open -a Ollama`.",
              "- Runtime: Python 3.11 venv, node/npm, Playwright Chromium. Machine: 16 GB RAM, "
              "161 GB free disk.", ""]

    lines += ["## Analysis and interpretation limits", "",
              "**Do not draw conclusions from the judge scores.** Calibration against the "
              "operator's P1 UI/UX scores was never completed, so the judge has not met the fixed "
              "thresholds (Spearman >= 0.7, MAE <= 1.5) for either scale. The judge numbers in "
              "this report are supplementary only.", "",
              "**Floor effect.** If most configs come out UNRESOLVED on the e-commerce (R3) and "
              "portfolio (R4) prompts, the baseline has a **floor effect**: the tasks are simply "
              "beyond these models, and the distribution of outcomes carries little information. "
              "On those prompts the **number of builds is therefore the main result**, not the "
              "feature pass rates -- a config that never builds has no feature result to compare, "
              "and averaging over the few that do would overstate capability.", "",
              "**qwen3 React extraction failures are format failures, not truncation** (R1, all six "
              "attempts across both variants -- done_reason and token counts from each attempt's "
              "meta file):", "",
              "| config | attempt | done_reason | eval_count | chars | fence markers | reading |",
              "|---|---|---|---|---|---|---|",
              "| qwen3-8b | 1 | stop | 2386 | 6133 | 0 | real format failure |",
              "| qwen3-8b | 2 | stop | 2918 | 4898 | 0 | real format failure |",
              "| qwen3-8b | 3 | stop | 3152 | 5911 | 0 | real format failure |",
              "| qwen3-8b-nothink | 1 | stop | 1368 | 4775 | 0 | real format failure |",
              "| qwen3-8b-nothink | 2 | stop | 1368 | 4775 | 0 | real format failure |",
              "| qwen3-8b-nothink | 3 | stop | 1378 | 4807 | 0 | real format failure |",
              "",
              "Every one stopped of its own accord (`done_reason=stop`) well under the 8192-token "
              "budget and emitted **zero** fence markers, so none of these is a truncation. "
              "Outcome labels are unchanged from R1.", ""]

    anomalies = []
    for prompt_id in ("p1", "p2", "p3", "p4"):
        trials = trials_for(prompt_id)
        if not trials:
            continue
        lines += [f"## Prompt {prompt_id} ({PROMPT_DIRS[prompt_id]})", "",
                  "| config | trial | outcome | attempt-1 pass | final-attempt pass | attempts | "
                  "TRUNC/CONTEXT-NEAR | required features | NOT_FOUND | fully functional | "
                  "judge UI/UX (runs, mean) | human UI/UX | tokens in/out | time s | notes |",
                  "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
        for tr in trials:
            slug, trial, rec, tdir = tr["slug"], tr["trial"], tr["rec"], tr["tdir"]
            bad_flag = " **INVALID**" if tr["invalid"] else ""
            view = trial_view(tr)
            src_flag = "" if tr["source"] == "results-fixed" else ""
            key = f"{slug}__{prompt_id}__trial-{trial}"
            tests = load(EVAL / "results" / f"{key}.tests.json")
            req = [f for f in (tests or {}).get("features", []) if f.get("required")]
            npass = sum(1 for f in req if f["status"] == "PASS")
            nfail = sum(1 for f in req if f["status"] == "FAIL")
            nnf = sum(1 for f in req if f["status"] == "NOT_FOUND")
            fully = view["final_ok"] and len(req) > 0 and nfail == 0 and nnf == 0
            ntrunc = sum(1 for a in rec["attempts"] if a.get("truncated"))
            nctx = sum(1 for a in rec["attempts"] if a.get("context_near_limit"))
            bid = by_trial_key.get(key)
            judge = load(EVAL / "judge" / f"{bid}.json") if bid else None
            jcell = "—"
            if judge:
                ui = judge.get("ui_runs") or []
                ux = judge.get("ux_runs") or []
                jcell = (f"UI {ui}→{judge.get('ui_mean')} / UX {ux}→{judge.get('ux_mean')}")
            v = load(tdir / "verdict.json", {}) or {}
            hcell = "—"
            if v.get("ui_score") is not None:
                hcell = f"{v.get('ui_score')}/{v.get('ux_score')}"
            atts = rec["attempts"]
            first_ok = view["first_ok"]
            final_ok = view["final_ok"]
            tok_recorded = any(a.get("eval_count") is not None for a in atts)
            time_recorded = any(a.get("wall_seconds") is not None for a in atts)
            if tok_recorded:
                tin = sum(a.get("prompt_eval_count") or 0 for a in atts)
                tout = sum(a.get("eval_count") or 0 for a in atts)
                tok_cell = f"{tin}/{tout}"
            else:
                tok_cell = "not recorded"
            ttime = (round(sum(a.get("wall_seconds") or 0 for a in atts), 1)
                     if time_recorded else "not recorded")
            lines.append(f"| {slug} | {trial} | {view['outcome']}{bad_flag} | "
                         f"{'PASS' if first_ok else 'FAIL'} | {'PASS' if final_ok else 'FAIL'} | "
                         f"{rec['attempts_used']} | {ntrunc}/{nctx} | "
                         f"{npass}/{len(req) if req else 0} | {nnf} | "
                         f"{'YES' if fully else 'no'} | {jcell} | {hcell} | {tok_cell} | {ttime} | "
                         f"{view['note']} |")
            for a in rec["attempts"]:
                base = f"results/{slug}/{PROMPT_DIRS[prompt_id]}/trial-{trial}/attempt-{a['attempt']}"
                if a.get("truncated"):
                    anomalies.append(f"TRUNCATED: {slug} {prompt_id} trial {trial} "
                                     f"attempt {a['attempt']} — {base}.meta.json")
                if a.get("timeout"):
                    anomalies.append(f"TIMEOUT: {slug} {prompt_id} trial {trial} "
                                     f"attempt {a['attempt']} — {base}.meta.json")
                if a.get("infra_error"):
                    anomalies.append(f"INFRASTRUCTURE ERROR: {slug} {prompt_id} trial {trial} "
                                     f"attempt {a['attempt']} — {base}.check.log")
                if a.get("context_near_limit"):
                    anomalies.append(f"CONTEXT-NEAR-LIMIT: {slug} {prompt_id} trial {trial} "
                                     f"attempt {a['attempt']} — {base}.meta.json")
                if a.get("extraction_ok") is False:
                    anomalies.append(f"EXTRACTION FAILURE: {slug} {prompt_id} trial {trial} "
                                     f"attempt {a['attempt']} — {base}.check.log")
                if a.get("stage") == "build":
                    anomalies.append(f"BUILD FAILURE: {slug} {prompt_id} trial {trial} "
                                     f"attempt {a['attempt']} — {base}.check.log")
        lines.append("")

        lines += [f"### {prompt_id} summary across configs", "",
                  "| config | trials | mechanical pass | not passed | fully functional |",
                  "|---|---|---|---|---|"]
        for slug in CONFIG_ORDER:
            mt = [t for t in trials if t["slug"] == slug]
            if not mt:
                continue
            views = [trial_view(t) for t in mt]
            passed = sum(1 for v in views if v["final_ok"])
            bad = len(mt) - passed
            full = 0
            for t, v in zip(mt, views):
                trial = t["trial"]
                tests = load(EVAL / "results" / f"{slug}__{prompt_id}__trial-{trial}.tests.json")
                req = [f for f in (tests or {}).get("features", []) if f.get("required")]
                if v["final_ok"] and req and all(f["status"] == "PASS" for f in req):
                    full += 1
            lines.append(f"| {slug} | {len(mt)} | {passed} | {bad} | {full}/{len(mt)} |")
        lines.append("")

    lines += ["## Extraction bug and what was invalidated (2026-10-23)", "",
              "A bug in `runner/extract.py` deleted the **first line of every React code block** whose "
              "`// filepath:` label sat on the line *before* the opening fence, because it stripped "
              "the block's first line unconditionally. The deleted line was real code — for example "
              "the CSS selector `.App {`, which made `App.css` start with a bare declaration and made "
              "the build fail in lightningcss with "
              "`Invalid token in pseudo element: WhiteSpace(\" \")`. **The build failures were ours, "
              "not the models'.**", "",
              "- Scope: 72 of 94 extracted React files. `deepseek-coder-6.7b` was unaffected (all "
              "labels inside the fence); the P1 stage is unaffected (vanilla mode strips no line).",
              "- Fix: `_parse_path` now reports whether the label was inside or outside the block, "
              "and the first line is stripped only for an inside label. Regression test: "
              "`runner/test_extract.py`, 7/7 passing.",
              "- Consequence: the **attempt 2–3 repairs were driven by a false error**, so they are "
              "invalid as well. Repairs were regenerated from the corrected error only where "
              "attempt 1 still failed.",
              "- The old trials are kept on disk, never deleted or overwritten, and each carries "
              "`INVALID.json`. Rebuilt trials live under `results-fixed/` and supersede them in the "
              "tables; anything still marked **INVALID** is an original that has no rebuild.",
              "- Effect on the conclusions: with the fix, several React results move from failure to "
              "success, and one config moves from *build* failure to *runtime* failure. The earlier "
              "React numbers must not be cited.", "",
              "## Scope", "",
              "The **portfolio prompt (R4) was not run**: the operator stopped the study after the "
              "e-commerce prompt because of laptop heat. No portfolio results exist and none are "
              "implied.", ""]

    GATED = [("deepseek-coder-6.7b", "p3", 1), ("deepseek-coder-6.7b", "p3", 2),
             ("deepseek-coder-6.7b", "p3", 3),
             ("llama3.1-8b", "p2", 2), ("llama3.1-8b", "p2", 3),
             ("qwen2.5-coder-7b", "p2", 1), ("qwen2.5-coder-7b", "p2", 2)]
    gated_rows, changed_vs_recorded, changed_vs_relabel = [], 0, 0
    for slug, pid, trial in GATED:
        pdir = PROMPT_DIRS[pid]
        old, old_dir, old_base = None, None, None
        for base in ("results-fixed", "results"):
            f = ROOT / base / slug / pdir / f"trial-{trial}" / "trial.json"
            if f.exists():
                old = load(f); old_dir = f.parent; old_base = base
                break
        gf = ROOT / "results-gated" / slug / pdir / f"trial-{trial}" / "trial.json"
        g = load(gf)
        if not old or not g:
            continue
        v = trial_view({"tdir": old_dir, "rec": old, "slug": slug,
                        "trial": trial, "invalid": False, "source": old_base})
        new_pass = bool(g.get("passed"))
        if (old.get("outcome") == "passed") != new_pass:
            changed_vs_recorded += 1
        if v["final_ok"] != new_pass:
            changed_vs_relabel += 1
        gated_rows.append((slug, pid, trial, old.get("outcome"), v["outcome"],
                           g.get("outcome"), g.get("attempts_used"),
                           "yes" if (old.get("outcome") == "passed") != new_pass else "no"))
    lines += ["## Gated re-run (2026-10-23)", "",
              "The seven template-default trials re-run from their saved attempt-1 output, with the "
              "TEMPLATE_DEFAULT gate active, into `results-gated/`. Old results untouched. Max 3 "
              "attempts; attempts 2-3 regenerated from the real error.", "",
              "| config | prompt | trial | outcome as recorded | outcome after gate relabel | "
              "gated re-run | attempts | changed vs recorded |",
              "|---|---|---|---|---|---|---|---|"]
    for r in gated_rows:
        lines.append(f"| {r[0]} | {r[1]} | {r[2]} | {r[3]} | {r[4]} | {r[5]} | {r[6]} | {r[7]} |")
    lines += ["",
              f"**Changed vs the outcome as recorded: {changed_vs_recorded} of {len(gated_rows)}.** "
              f"The five false `passed` labels all became `UNRESOLVED at cap` — with the gate on, the "
              f"starter page no longer terminates the loop, and none of the five produced a real app "
              f"in the two remaining attempts. The two trials that were already `UNRESOLVED` stayed "
              f"`UNRESOLVED`.",
              f"**Changed vs the relabelled table: {changed_vs_relabel}. ** Both sets were already "
              f"failures; what changed is the *reason* — the five no longer fail as "
              f"`FAIL (template default)` but as genuine cap-exhausted failures. No new passing "
              f"artifact was produced, so the frozen feature suite had nothing to run on.", ""]

    # ---------------- paid model + v2 comparison ----------------
    PAID = ROOT / "results-paid" / "openai-gpt-6-luna" / "p3-ecommerce-react"
    V2R = EVAL / "v2" / "results"
    if PAID.exists():
        lines += ["## Paid model — openai/gpt-6-luna (OpenRouter)", "",
                  "Primary rows are the **matched condition** (max_tokens 8192, temperature 0.2, "
                  "seed = trial number, no system prompt). The **SUPPLEMENTARY** row uses "
                  "max_tokens 32768 — a different condition, never pooled with the primary rows.",
                  "", "| condition | prompt | trial | outcome | attempts | finish (last) | in/out/reasoning | cost | frozen | v2 | E7 |",
                  "|---|---|---|---|---|---|---|---|---|---|---|"]
        for prompt, pdir in (("p2", "p2-todo-react"), ("p3", "p3-ecommerce-react")):
            for tj in sorted((PAID.parent.parent / "openai-gpt-6-luna" / pdir).glob("**/trial.json")):
                rec = load(tj)
                rel = tj.parent.relative_to(PAID.parent.parent / "openai-gpt-6-luna" / pdir)
                kind = "**SUPPLEMENTARY**" if "supplementary" in str(rel) else "primary (matched)"
                a = (rec.get("attempts") or [{}])[-1]
                if a.get("api_error"):
                    lines.append(f"| {kind} | {prompt} | {rec.get('trial')} | BLOCKED (402) | 0 | - | - | $0 | - | - | - |")
                    continue
                feats = load(tj.parent / "features.json") or {}
                req = [f for f in feats.get("features", []) if f.get("required")]
                e7 = (load(tj.parent / "e7.json") or {}).get("status", "—")
                key = "paid__" + str(rel).replace("/", "__")
                v2f = (load(EVAL / "v2" / "results-paid" / f"{key}.json") or {}) if prompt == "p3" else {}
                v2c = {_code(n): v.get("status") for n, v in (v2f.get("checks") or {}).items()}
                v2s = (f"{sum(1 for c,s in v2c.items() if c!='E7' and s=='PASS')}/6"
                       if v2c else "n/a")
                lines.append(
                    f"| {kind} | {prompt} | {rec.get('trial')} | {rec.get('outcome')} | "
                    f"{rec.get('attempts_used')} | {a.get('finish_reason')} | "
                    f"{a.get('input_tokens')}/{a.get('output_tokens')}/{a.get('reasoning_tokens')} | "
                    f"${rec.get('total_cost_usd')} | "
                    f"{sum(1 for f in req if f['status']=='PASS')}/{len(req)} | {v2s} | {e7} |")
        lines.append("")

    if V2R.exists():
        lines += ["## Frozen (E1-E6, E7) vs v2 — every e-commerce artifact with real model code", "",
                  "| artifact | frozen E1-E6 | frozen E7 | v2 E1-E6 | v2 E7 | changes |",
                  "|---|---|---|---|---|---|"]
        up = down = 0
        for f in sorted(V2R.glob("*.json")):
            r = load(f) or {}
            key = r.get("key", f.stem)
            v2c = {_code(n): v.get("status") for n, v in (r.get("checks") or {}).items()}
            if key.startswith("openai-gpt-6-luna"):
                d = PAID / "trial-1"
                feats = load(d / "features.json") or {}
                f7 = (load(d / "e7.json") or {}).get("status")
            else:
                feats = load(EVAL / "results" / f"{key}.tests.json") or {}
                f7 = (load(EVAL / "results-e7" / f"{key}.json") or {}).get("status")
            froz = {_code(x["feature"]): x["status"]
                    for x in feats.get("features", []) if x.get("required")}
            ch = []
            for code, st in v2c.items():
                old = f7 if code == "E7" else froz.get(code)
                if old is None or old == st:
                    continue
                ch.append(f"{code}:{old}->{st}")
                if st == "PASS" and old in ("FAIL", "NOT_FOUND"):
                    up += 1
                elif old == "PASS":
                    down += 1
            fp = sum(1 for s in froz.values() if s == "PASS")
            vp = sum(1 for c, s in v2c.items() if c != "E7" and s == "PASS")
            lines.append(f"| {key} | {fp}/{len(froz) or 0} | {f7} | {vp}/6 | {v2c.get('E7')} | "
                         f"{', '.join(ch) or '—'} |")
        lines += ["", f"**{up} checks improved, {down} regressed.** The single regression "
                  f"(qwen2.5 p3 trial 1 E4) is an app that exposes no increase control at all, so v2 "
                  f"cannot set up a decrease and returns NOT_FOUND where the frozen check passed by "
                  f"a text diff.", ""]

    lines += ["## Measurement validity", "",
              "### A mechanical PASS can be the untouched Vite template",
              "",
              "Some outcomes originally labelled `passed` are builds of the **pristine starter "
              "page**: the model's answer never replaced `src/App.jsx` (it wrote orphan components "
              "that nothing imports, or only CSS), so the project still builds and the browser "
              "check found no errors. Detected on 2026-10-23 by comparing each built "
              "`src/App.jsx` with the template's. **Five trials are affected** and now read "
              "`FAIL (template default)`, with the original label kept in the `notes` column: "
              "deepseek-coder-6.7b p3 trials 1-2, llama3.1-8b p2 trial 3, qwen2.5-coder-7b p2 "
              "trials 1-2. The on-disk results were NOT modified; the re-label is in this report "
              "only.", "",
              "**The repair loop is why these slipped through.** In all five, attempt 1 failed, "
              "attempt 2 returned nothing but the starter page, and the loop stopped there because "
              "the template passed the mechanical check (clean build, clean console). The loop was "
              "never told the model had produced nothing.", "",
              "**Gate added:** `runner/check.py` now fails an artifact as `template_default` when "
              "either (a) `src/App.jsx` is byte-identical to the template, or (b) model-written "
              "sources exist and none is reachable from `src/main.jsx` via relative imports. Unit "
              "tests `runner/test_template_gate.py`, 3/3. New runs only; no existing result was "
              "rewritten.", "",
              "Consequence: `mechanical pass` counts overstate capability. Read `required features` "
              "and the NOT_FOUND column together with it, not the pass column alone.", "",
              "### Judge status", "",
              "The blinded judge has **not** been run on the rebuilt artifacts, so the judge column "
              "is empty throughout. Feature tests were run; UI/UX was not. Any earlier judge numbers "
              "refer only to deepseek-coder-6.7b p2 trial 1 and remain supplementary (calibration "
              "was never completed).", ""]

    lines += ["### Other limits", "",
              "- **Judge model**: the Command Code agent model `deepseek/deepseek-v4-flash`, used "
              "through its vision tool. It shares the **DeepSeek family with deepseek-coder:6.7b**, "
              "a model under test — a bias risk toward DeepSeek outputs. The same bias would apply "
              "to any DeepSeek-family paid model later.",
              "- **Judge scores are SUPPLEMENTARY, not authoritative.** Calibration against the "
              "operator's P1 UI/UX scores was left incomplete (operator scoped it out) and the "
              "fixed thresholds (Spearman >= 0.7 and MAE <= 1.5) were not evaluated, so by the "
              "spec's own rule the judge cannot carry the UI/UX measure. The operator's "
              "spot-check scores take precedence.",
              "- **Blinding is procedural**: artifacts are judged under random blind ids and the "
              "judge reads only screenshots, prompt text and rubric. The judge is the same agent "
              "that wrote the tests; it does not read evaluation/blind-map.json.",
              "- **Judge mechanics**: the vision path accepts ONE image per call, and one call "
              "aborted mid-run, so scoring is slow and needs retry handling.",
              "- The judge sees **static screenshots only** and cannot interact.",
              "- Feature results depend on **locator heuristics**; NOT_FOUND is never counted as "
              "FAIL and is always routed to the operator's spot-check.",
              "- The operator's P1 scores are **unblinded and subjective**, and n is small.",
              "- **Parameters differ from P1** (React profile), and **qwen3-8b default and "
              "qwen3-8b-nothink are separate rows**, never merged.",
              "- An **Ollama upgrade (0.40.6 -> 0.40.8) happened mid-experiment**; every attempt "
              "records the version it ran under.",
              "- Some trials failed **before** any test or screenshot could run (build or "
              "extraction failure), so they have no feature counts. That is recorded, not "
              "hidden.", ""]

    lines += ["## Anomalies", ""]
    lines += [f"- {a}" for a in anomalies] if anomalies else ["- none recorded"]
    lines.append("")

    out = ROOT / "REPORT.md"
    out.write_text("\n".join(lines) + "\n")
    print(f"wrote {out}")
    return out


if __name__ == "__main__":
    gen()
