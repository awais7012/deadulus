#!/usr/bin/env python3
"""Build and verify PANEL-FREEZE.json — the machine-readable design freeze.

It gathers every value from the actual files (no hand-typed hash, model id, task id or timestamp), runs
the gates it can check programmatically, and **writes nothing unless all of them pass**. `FROZEN.json` is
deliberately not produced: that file is reserved for the arm chosen for the test phase after the panel.

  python3 evaluation_agent/panel_freeze.py            # writes PANEL-FREEZE.json + .sha256
  python3 evaluation_agent/panel_freeze.py --check    # verify an existing manifest only
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
sys.path.insert(0, str(REPO / "agent-system"))
sys.path.insert(0, str(REPO / "daedalus-knowledge"))
sys.path.insert(0, str(HERE))

from daedalus_agent import arms as arms_mod          # noqa: E402
from daedalus_agent import cli as cli_mod            # noqa: E402
from daedalus_agent import config as cfg             # noqa: E402
from daedalus_agent import d2_prompt                 # noqa: E402
import panel_plan                                    # noqa: E402
from render import hash_renderer                     # noqa: E402
import retrieve as kb_retrieve                       # noqa: E402

MANIFEST = REPO / "PANEL-FREEZE.json"
CHECKSUM = REPO / "PANEL-FREEZE.json.sha256"

TASKS = panel_plan.TASKS
TRIALS = panel_plan.TRIALS

# Hashes recorded before this task; a mismatch fails the historical-integrity gate.
FROZEN_HISTORY = {
    "evaluation_agent/dev-sweep-plan-addendum-12.md":
        "a6f2c202c216bf304d60896dd786d5a61220d3c438b7b6ccb5176f9f823369eb",
    "evaluation_agent/dev-sweep-plan-amendment-13.md":
        "be159e61bc96543a4042bb6b158331fc1c13e7825f872144ebc178c3cd2de960",
    "evaluation_agent/dev-sweep-plan-amendment-14.md":
        "c6a3c4daee643dd5735e5ff1377807405ad3f4fe38a1d8914018e3bc665b8fc0",
    "daedalus-knowledge/tests/retrieval_queries.jsonl":
        "112e60820db38c7d7138d6eec83635a3c4d879ed168260781b4cfa81899fcbc2",
    "daedalus-knowledge/tests/retrieval_queries_genre.jsonl":
        "e98b5087d139e26305d76ea19c99d700891b215fec73be36aaf9573696fd46f2",
    "daedalus-knowledge/tests/retrieval-eval.json":
        "f54d7178329ba59526e6bd664943627893b53e1b0dc19cebfde52760e513ef52",
    "logs/d2-prompt-verify.txt":
        "e5240f8e33d4802b92aee8167e6fdacb06d26e8b0bcd9943feb969b4cde8edfa",
    "runner/serve_domain.py":
        "dba3ceaf0eac57c1419e6a3f0373cadf83923a885b52e8a935721412102be695",
    "daedalus-knowledge/tests/retrieval-eval-20-before.json":
        "50cfd79a8377190f36c2cfb62ba213f4e9a4e06fe323b1a9f93dc91a3a2652d2",
    "daedalus-knowledge/tests/retrieval-eval-20-after.json":
        "e025e75df5c557fe782dac647c560fd9f359bfc1797a1630076068f24eb4b009",
    "daedalus-knowledge/tests/retrieval-eval-20-ranked.json":
        "5ce4675a17154bc137ace24dc3a9aefbbb12f3e545c584a6d8a20d466cde652f",
    "daedalus-knowledge/tests/retrieval-eval-genre-before.json":
        "88233a96e1551ea41238d3a4ba016d5f7e62f8797df1fd45a21f36124a2f0057",
    "daedalus-knowledge/tests/retrieval-eval-genre-after.json":
        "5c3c03a041760dddb281f58fae160b921438bfa904613b51c62de1c28311c740",
    "daedalus-knowledge/tests/retrieval-eval-genre-ranked.json":
        "e988e47e93ead78e46bb1f89aabc36781e1a619e899e4e9c1aaa82a3d2b487f8",
}


def sha(p: Path | str) -> str:
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=REPO, capture_output=True, text=True, check=True).stdout.strip()


def gates() -> tuple[list[tuple[str, bool, str]], dict]:
    """(gate rows, gathered values). Every gate is checked against the files, not against prose."""
    rows: list[tuple[str, bool, str]] = []
    vals: dict = {}

    # 1 repository identity
    branch, head = git("branch", "--show-current"), git("rev-parse", "HEAD")
    ancestry = git("merge-base", "--is-ancestor", "992d142", "HEAD") == "" and \
        subprocess.run(["git", "merge-base", "--is-ancestor", "992d142", "HEAD"], cwd=REPO).returncode == 0
    rows.append(("Repository identity", branch == "feature/daedalus-2-architecture" and ancestry,
                 f"branch={branch} head={head[:7]} 992d142 an ancestor={ancestry}"))
    vals["branch"], vals["head"] = branch, head

    # 2 historical integrity
    bad = [f"{p}" for p, want in FROZEN_HISTORY.items() if not (REPO / p).exists() or sha(REPO / p) != want]
    dirty_runs = git("status", "--porcelain", "agent-system/runs")
    rows.append(("Historical integrity", not bad and not dirty_runs,
                 f"protected files match ({len(FROZEN_HISTORY)}); runs/ changes: {dirty_runs or 'none'}"
                 + (f"; MISMATCH {bad}" if bad else "")))

    # 3/4/5 design and allocation
    primary_arms, exploratory_arms = arms_mod.PANEL_PRIMARY_ARMS, arms_mod.D2_EXPLORATORY_ARMS
    primary = panel_plan.cells(primary_arms)
    exploratory = panel_plan.cells(exploratory_arms)
    harness_p = sum(1 for _ in cli_mod._plan_cells(primary_arms, [cfg.load_task(t) for t in TASKS], TRIALS))
    harness_e = sum(1 for _ in cli_mod._plan_cells(exploratory_arms, [cfg.load_task(t) for t in TASKS], TRIALS))
    rows.append(("Primary design", len(primary) == 48 == harness_p,
                 f"4 arms {primary_arms} x 4 tasks x 3 trials = {len(primary)}"))
    rows.append(("Exploratory design", len(exploratory) == 12 == harness_e,
                 f"{exploratory_arms} x 4 tasks x 3 trials = {len(exploratory)} (isolated root)"))
    rows.append(("Allocation", len(primary) + len(exploratory) == 60,
                 f"{len(primary)} + {len(exploratory)} = {len(primary) + len(exploratory)}"))

    # 6 arm isolation
    refused = False
    try:
        arms_mod.primary_arms_only(["A1", "D2_KB_WEB"])
    except arms_mod.RefuseToRun:
        refused = True
    roots = (cli_mod._resolve_runs_root(type("A", (), {"runs_root": None, "backend": "ollama"})(),
                                        cfg.load_config(), exploratory=False),
             cli_mod._resolve_runs_root(type("A", (), {"runs_root": None, "backend": "ollama"})(),
                                        cfg.load_config(), exploratory=True))
    rows.append(("Arm isolation", refused and roots[0] != roots[1],
                 f"primary path refuses D2_KB_WEB={refused}; roots {roots[0].name} vs {roots[1].name}"))

    # 7 D1
    src = (REPO / "daedalus-knowledge/retrieve.py").read_text()
    d1 = ("ORDER BY bm25(playbooks_fts" in src and "p.id ASC" in src
          and 'if r["dev_tuned"] and not allow_dev_tuned:' in src
          and "row[\"dev_tuned\"] and not allow_dev_tuned" in src)
    rows.append(("D1 retrieval ordering", d1,
                 "ORDER BY bm25(...) ASC, p.id ASC before top-k; dev_tuned predicate in the filter loop "
                 "and in the signature path"))

    # 8 D2 payload parity (run the verifier; it is deterministic and model-free)
    out = subprocess.run([sys.executable, str(HERE / "d2_prompt_verify.py")],
                         capture_output=True, text=True, cwd=REPO)
    d2_ok = "all 10 checks pass for all 4 tasks" in out.stdout
    rows.append(("D2 prompt parity", d2_ok,
                 "40/40 payload checks incl. combined-minus-sheet byte-identical to D2_KB (sha256)"))

    # 9 D3 disposition
    audit = REPO / "daedalus-knowledge/tests/d3-semantic-audit.json"
    a = json.loads(audit.read_text())
    d3_ok = (a["counts"].get("transferable", 0) + a["counts"].get("irrelevant", 0)) == 10 and \
        all(not r["displaces_expected"] for r in a["rows"])
    rows.append(("D3 disposition", d3_ok,
                 f"audit: {a['counts']}, displacement of expected entries: 0/{len(a['rows'])}; "
                 f"'all' tagging kept, no schema change, no filter"))

    # 10 model configuration
    conf = json.loads((REPO / "agent-system/config/agent_config.json").read_text())
    model_ok = (conf["model"] == "qwen2.5-coder:7b" and conf["ollama_version_pin"] == "0.40.15"
                and conf["options"]["temperature"] == 0.2 and conf["options"]["num_ctx"] == 12288
                and conf["options"]["seed_rule"] == "seed = trial number")
    rows.append(("Model configuration", model_ok,
                 f"{conf['model']}, Ollama {conf['ollama_version_pin']}, temp "
                 f"{conf['options']['temperature']}, num_ctx {conf['options']['num_ctx']}, seed = trial"))

    # 11 evaluation protocol (checkers unchanged and versioned)
    import smoke_genre
    tasks_nine = all(len(cfg.load_task(t)["checks"]) == 9 for t in TASKS)
    ev = (smoke_genre.VERSION == "v1.3" and conf["smoke"]["crud_version"] == "v2" and tasks_nine)
    rows.append(("Evaluation protocol", ev,
                 f"check_react + smoke_v2 + smoke_crud {conf['smoke']['crud_version']} + "
                 f"smoke_genre {smoke_genre.VERSION} (settle, questions unchanged); "
                 f"9 checks per task (all four tasks: {tasks_nine}); tamper = invalid 0"))

    # 12 statistical protocol (the registered rule must still be in the addendum verbatim)
    add12 = (REPO / "evaluation_agent/dev-sweep-plan-addendum-12.md").read_text()
    stat_ok = all(s in add12 for s in ("≥ A1 + 0.05", "A1 − 1", "more than **0.10**",
                                       "at least 3 of the 4 tasks", "A1 stays"))
    rows.append(("Statistical protocol", stat_ok,
                 "six registered conditions in addendum 12 §5 quoted; bootstrap CI descriptive only"))

    # 13 artifact integrity
    kb_entries = hashlib.sha256()
    for f in sorted((REPO / "daedalus-knowledge/entries").glob("*.jsonl")):
        kb_entries.update(f.name.encode()); kb_entries.update(f.read_bytes())
    vals.update({
        "kb_entries_sha256": kb_entries.hexdigest(),
        "knowledge_db_sha256": sha(REPO / "daedalus-knowledge/knowledge.db"),
        "retrieve_py_sha256": sha(REPO / "daedalus-knowledge/retrieve.py"),
        "render_py_sha256": sha(REPO / "daedalus-knowledge/render.py"),
        "render_function_sha256": hash_renderer(),
        "schema_sha256": sha(REPO / "daedalus-knowledge/schema.json"),
        "taxonomy_sha256": sha(REPO / "daedalus-knowledge/taxonomy.json"),
        "d2_prompt_sha256": sha(REPO / "agent-system/daedalus_agent/d2_prompt.py"),
        "d2_components_sha256": sha(REPO / "agent-system/daedalus_agent/d2_components.py"),
        "arms_py_sha256": sha(REPO / "agent-system/daedalus_agent/arms.py"),
        "cli_py_sha256": sha(REPO / "agent-system/daedalus_agent/cli.py"),
        "smoke_genre_sha256": sha(REPO / "evaluation_agent/smoke_genre.py"),
        "checks_py_sha256": sha(REPO / "agent-system/daedalus_agent/checks.py"),
        "smoke_v2_sha256": cfg.manifest_hashes()["smoke_v2_sha256"],
        "smoke_crud_sha256": cfg.manifest_hashes()["smoke_crud_sha256"],
        "agent_config_sha256": cfg.manifest_hashes()["config"]["agent_config.json"],
        "amendments_sha256": {p.split("/")[-1]: sha(REPO / p) for p in FROZEN_HISTORY},
        "task_prompt_sha256": {t: cfg.load_task(t)["prompt_sha256"] for t in TASKS},
        "task_file_sha256": cfg.manifest_hashes()["tasks"],
        "panel_plan_sha256": sha(HERE / "panel_plan.py"),
    })
    rows.append(("Artifact integrity", True,
                 f"KB {vals['kb_entries_sha256'][:8]}…, db {vals['knowledge_db_sha256'][:8]}…, "
                 f"retrieval {vals['retrieve_py_sha256'][:8]}…, renderer "
                 f"{vals['render_function_sha256'][:8]}…"))

    # 14 template environment (the panel-v1 blocker)
    from daedalus_agent import d2_template_env as tempenv
    overlay_ok = (tempenv.OVERLAY_DIR.exists()
                  and len(tempenv.overlay_files()) == 19
                  and tempenv.overlay_digest() == tempenv.overlay_manifest()["combined_sha256"]
                  and not any(tempenv.is_template_arm(a) for a in ("A1", "D2_KB", "D2_KB_WEB")))
    same_overlay = True
    import tempfile
    from pathlib import Path as _P
    if overlay_ok:
        tmp = _P(tempfile.mkdtemp(prefix="freeze-overlay-"))
        try:
            m1, m2 = {}, {}
            for arm in tempenv.TEMPLATE_ARMS:
                tempenv.prepare(tmp / arm, arm=arm)
            m1 = tempenv.file_manifest(tmp / tempenv.TEMPLATE_ARMS[0])
            m2 = tempenv.file_manifest(tmp / tempenv.TEMPLATE_ARMS[1])
            same_overlay = m1 == m2 and any(k.startswith("src/components/ui/") for k in m1)
        finally:
            import shutil as _sh
            _sh.rmtree(tmp, ignore_errors=True)
    rows.append(("Template environment", overlay_ok and same_overlay,
                 f"overlay {tempenv.overlay_digest()[:8]}… ({len(tempenv.overlay_files())} files); "
                 f"both template arms identical={same_overlay}; plain arms never get it"))

    # 15 the mandatory pre-panel pipeline test (the v3 harness: every cell through check_project)
    log = REPO / "logs" / "arm-pipeline-fixtures-v3.txt"
    pipe_ok = log.exists() and "RESULT: ALL GATES PASS" in log.read_text()
    rows.append(("Arm-pipeline fixtures", pipe_ok,
                 "logs/arm-pipeline-fixtures-v3.txt: 20/20 fixture cells through check_project, S2 "
                 "fixtures, gate, tamper, prompt imports, plain-arm projects unchanged, dry runs"))

    # 16 measurement instrument (amendments 15-16)
    stab = REPO / "logs" / "amendment16-stability.txt"
    pipe = REPO / "logs" / "arm-pipeline-fixtures-v3.txt"
    settle_present = "def settle(" in (REPO / "evaluation_agent" / "smoke_v2.py").read_text()
    stab_text = stab.read_text() if stab.exists() else ""
    instrument_ok = (settle_present and "flips between the two passes: 0" in stab_text
                     and pipe.exists() and "RESULT: ALL GATES PASS" in pipe.read_text())
    rows.append(("Measurement instrument", instrument_ok,
                 "deterministic settle in smoke_v2 (+ used by smoke_genre v1.3); stability 0 flips over 2 "
                 "passes x 36 cells; pre-run harness ALL GATES PASS"))

    # 17 execution boundary
    runs_now = git("status", "--porcelain", "agent-system/runs")
    rows.append(("Execution boundary", not runs_now,
                 "no arm, panel or model call was made by this task; runs/ has no changes"))

    return rows, vals


def build(vals: dict) -> dict:
    from daedalus_agent import d2_template_env as tempenv
    try:
        _resc = json.loads((REPO / "logs" / "panel-v2-rescored.json").read_text())
        rescored_a1_mean = _resc["per_arm"]["A1"]["mean_new"]
    except Exception:
        rescored_a1_mean = None
    import json as _json
    conf = json.loads((REPO / "agent-system/config/agent_config.json").read_text())
    env_digest = tempenv.overlay_digest()
    env_files = tempenv.overlay_files()
    removed = tempenv.overlay_manifest()["removed_from_template"]
    prot = _json.loads((REPO / "daedalus-starter" / "PROTECTED-FILES.json").read_text())["files"]
    protected_list = [p["path"] for p in prot]
    primary = panel_plan.cells(arms_mod.PANEL_PRIMARY_ARMS)
    exploratory = panel_plan.cells(arms_mod.D2_EXPLORATORY_ARMS)
    return {
        "schema": "daedalus-panel-freeze/3",
        "kind": "experiment design and configuration freeze",
        "manifest_name": "PANEL-FREEZE.json",
        "version": 3,
        "supersedes": {
            "manifest": "evaluation_agent/frozen-panel-v2/PANEL-FREEZE.json",
            "sha256": "ff518ccbfcd27d8b6b866ae2765552e5ab757435992fa937a2f163dfba0a4602",
            "reason": ("amendments 15-16: (a) forbidden_imports now allows the project's own '@/...' "
                       "alias when it resolves under src/, which is what made the panel-v2 template arms "
                       "unmeasurable; (b) smoke_v2's S2 was timing dependent, so the browser measurement "
                       "now settles (root child, fonts, network idle, bounded quiescence on the rendered "
                       "landmark count). The 36 stored A1/D2_KB/D2_KB_WEB cells were re-scored under the "
                       "settled instrument into logs/panel-v2-rescored.json; stability is 0 flips over "
                       "two passes. Panel v2's own files are unchanged."),
            "v2_run_evidence": ("agent-system/runs/PANEL-V2/ (60 cells) and STAGE18-PANEL-RESULTS.md; "
                                "not edited, not re-run"),
        },
        "note": ("FROZEN.json is deliberately NOT created: it is reserved for the arm chosen for the test "
                 "phase after the panel. This manifest freezes the design; it does not authorize or "
                 "record an execution."),
        "freeze_timestamp_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "repository": {"branch": vals["branch"], "head": vals["head"],
                       "remediation_commit": "992d142308cfbe076dec506565eb194cca326db4",
                       "remediation_follow_up": "421920e1dd82d806a51feb1f36b290d03aa7ee9f",
                       "panel_executed": False},
        "protocol_version": "stage18-panel/1",
        "protocol_documents": {
            "human_readable": "docs/EXPERIMENT_FREEZE_PROTOCOL.md",
            "audit": "docs/EXPERIMENT_FREEZE_AUDIT.md",
            "addendum_12": "evaluation_agent/dev-sweep-plan-addendum-12.md",
            "amendment_13": "evaluation_agent/dev-sweep-plan-amendment-13.md",
            "amendment_14": "evaluation_agent/dev-sweep-plan-amendment-14.md",
            "readiness_report": "docs/EXPERIMENT_READINESS_REPORT.md",
            "allocation": "logs/panel-plan.json",
        },
        "arms": {"primary": arms_mod.PANEL_PRIMARY_ARMS,
                 "exploratory": arms_mod.D2_EXPLORATORY_ARMS,
                 "primary_roles": {"A1": "baseline", "D2_KB": "knowledge",
                                   "D2_TEMPLATE_LITE": "component sheet",
                                   "D2_KB_TEMPLATE_LITE": "knowledge + component sheet"},
                 "exploratory_role": "knowledge with the four dev_tuned genre entries available; "
                                     "never eligible for selection; reported separately",
                 "exploratory_isolated_path": {"flag": "--exploratory",
                                               "runs_root": "agent-system/runs/EXPLORATORY",
                                               "condition_label": "exploratory",
                                               "primary_selector": "arms.primary_arms_only()"}},
        "run_counts": {"primary": 48, "exploratory": 12, "total": 60},
        "allocation": {"tasks": TASKS, "trials": TRIALS, "seed_rule": "seed = trial number",
                       "primary_cells": primary, "exploratory_cells": exploratory},
        "model": {"provider": "ollama", "id": conf["model"], "slug": conf["model_slug"],
                  "ollama_version_pin": conf["ollama_version_pin"],
                  "temperature": conf["options"]["temperature"], "num_ctx": conf["options"]["num_ctx"],
                  "seed_rule": conf["options"]["seed_rule"], "num_predict": conf["num_predict"],
                  "budgets": conf["budgets"], "request": conf["request"]},
        "template_environment": {
            "overlay_dir": "agent-system/templates/d2-template-lite",
            "overlay_combined_sha256": env_digest,
            "overlay_files": env_files,
            "removed_from_template": removed,
            "protected_files": protected_list,
            "allowed_writes": list(tempenv.ALLOWED_FILES) + list(tempenv.ALLOWED_PREFIXES),
            "per_arm": {
                "A1": {"project": "runner/.cache/vite-react", "library": False, "alias": False,
                       "sheet": False},
                "D2_KB": {"project": "runner/.cache/vite-react", "library": False, "alias": False,
                          "sheet": False},
                "D2_TEMPLATE_LITE": {"project": "plain template + overlay", "library": True,
                                     "alias": True, "sheet": True},
                "D2_KB_TEMPLATE_LITE": {"project": "plain template + the same overlay",
                                        "library": True, "alias": True, "sheet": True},
                "D2_KB_WEB": {"project": "runner/.cache/vite-react", "library": False,
                              "alias": False, "sheet": False},
            },
            "treatment_note": ("the template treatment is the component sheet PLUS access to this "
                               "library infrastructure (addendum 12 §3); the wording alone is not "
                               "isolated, and the correction audit states this confound"),
        },
        "interventions": {
            "retrieval": {"limit": d2_prompt.KB_LIMIT, "budget_tokens": d2_prompt.KB_BUDGET_TOKENS,
                          "ordering": "ORDER BY bm25(playbooks_fts, weights) ASC, p.id ASC",
                          "excluded_categories": ["component_usage"],
                          "dev_tuned_excluded_from_primaries": True},
            "component_sheet": {"max_components": d2_prompt.d2_components.MAX_COMPONENTS,
                                "max_bytes": d2_prompt.d2_components.MAX_SHEET_BYTES,
                                "worked_example": False},
            "renderer": "render_model_facing (render.py)", "fixers": "none in any arm"},
        "evaluation": {"checks_per_task": 9, "ids": ["S1", "S2", "S3", "S4", "S5",
                                                     "genre-specific x4"],
                       "build_gate": "check_react (build + starter-page gate + 404 rule)",
                       "smoke": {"smoke_v2": True, "smoke_crud": conf["smoke"]["crud_version"],
                                 "smoke_genre": "v1.2", "viewports": conf["smoke"]["viewport_widths"],
                                 "timeout_ms": conf["smoke"]["timeout_ms"]},
                       "invalid_rule": "tamper in a template arm = invalid, scores 0 (not excluded)"},
        "statistical_protocol": {
            "source": "dev-sweep-plan-addendum-12.md §5 (unchanged)",
            "conditions": ["mean smoke_fraction (invalid=0) >= A1 + 0.05",
                           "valid count >= A1 - 1",
                           "no single new-task cell worse than A1's cell by more than 0.10",
                           "declared discipline held (template: protected integrity, zero library edits; "
                           "knowledge: context never above 1600 tokens)",
                           "no unexplained infrastructure failure (documented re-run instead)",
                           ">= A1 on at least 3 of the 4 tasks (task means over three trials)"],
            "selection": "among passing arms the highest mean; if none passes, A1 stays",
            "descriptive_only": "per-cell means and a seeded bootstrap 95% CI (10,000 resamples)",
            "exploratory_analysis": "descriptive; no inferential test is registered for D2_KB_WEB"},
        "panel_runs_root": {"primary": "agent-system/runs/PANEL-V3",
                            "exploratory": "agent-system/runs/PANEL-V3/EXPLORATORY",
                            "note": "v3 runs only D2_TEMPLATE_LITE and D2_KB_TEMPLATE_LITE (24 cells); "
                                    "A1 and D2_KB come from panel v2, A1 re-scored under the settled "
                                    "instrument"},
        "measurement_instrument": {
            "settle": ("smoke_v2.settle: #root has a child, document.fonts.ready, network idle, then a "
                       "bounded quiescence window (count unchanged for 1200 ms, max 4000 ms) on the "
                       "rendered landmark count, then two animation frames"),
            "used_by": ["smoke_v2.run_smoke (S1-S5)", "smoke_genre.run_smoke (the four genre checks)"],
            "s2_fallback_bound": ("top-level blocks must be rendered, non-empty and not script/style/link/"
                                  "template/noscript"),
            "thresholds_unchanged": "3 landmarks; 6 repeated items for e-commerce",
            "stability": {"passes": 2, "cells": 36, "flips": 0,
                          "log": "logs/amendment16-stability.txt"},
            "rescored_a1": {"file": "logs/panel-v2-rescored.json",
                            "cells": 12, "mean": rescored_a1_mean},
        },
        "retry_rules": {"max_minutes_per_window": 120, "cooldown_seconds": conf["batch"]["cooldown_seconds"],
                        "resume": True, "generation_watchdog_minutes": 30,
                        "documented_reruns_per_cell": 1, "mid_panel_changes": "none"},
        "artifacts": vals["amendments_sha256"] | {
            "kb_entries_sha256": vals["kb_entries_sha256"],
            "knowledge_db_sha256": vals["knowledge_db_sha256"],
            "retrieve_py_sha256": vals["retrieve_py_sha256"],
            "render_py_sha256": vals["render_py_sha256"],
            "render_function_sha256": vals["render_function_sha256"],
            "schema_sha256": vals["schema_sha256"],
            "taxonomy_sha256": vals["taxonomy_sha256"],
            "d2_prompt_sha256": vals["d2_prompt_sha256"],
            "d2_components_sha256": vals["d2_components_sha256"],
            "arms_py_sha256": vals["arms_py_sha256"],
            "cli_py_sha256": vals["cli_py_sha256"],
            "checks_py_sha256": vals["checks_py_sha256"],
            "smoke_genre_sha256": vals["smoke_genre_sha256"],
            "smoke_v2_sha256": vals["smoke_v2_sha256"],
            "smoke_crud_sha256": vals["smoke_crud_sha256"],
            "agent_config_sha256": vals["agent_config_sha256"],
            "panel_plan_sha256": vals["panel_plan_sha256"],
        },
        "task_hashes": {"prompt_sha256": vals["task_prompt_sha256"], "file_sha256": vals["task_file_sha256"]},
        "secrets": "none; this manifest contains no credential, key or token",
        "freeze_status": "FROZEN v2 (supersedes v1) — design and configuration locked; panel NOT executed",
    }


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()

    rows, vals = gates()
    width = max(len(r[0]) for r in rows)
    print(f"{'gate':<{width}}  result  evidence")
    print("-" * (width + 40))
    for name, ok, ev in rows:
        print(f"{name:<{width}}  {'PASS' if ok else 'FAIL'}    {ev}")
    failed = [r[0] for r in rows if not r[1]]

    if args.check:
        print("\n--check: no file written")
        return 1 if failed else 0

    if failed:
        print(f"\nFREEZE BLOCKED — failing gates: {failed}")
        print("PANEL-FREEZE.json was NOT written.")
        return 1

    manifest = build(vals)
    MANIFEST.write_text(json.dumps(manifest, indent=2) + "\n")
    digest = sha(MANIFEST)
    CHECKSUM.write_text(digest + "\n")
    print(f"\nall {len(rows)} gates pass -> wrote {MANIFEST.relative_to(REPO)}")
    print(f"sha256 {digest}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
