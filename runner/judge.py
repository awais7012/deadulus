#!/usr/bin/env python3
"""UI/UX judge scaffolding.

The judge is a vision model that sees ONLY the task prompt text and the screenshots.
It never receives the model name, the code, or any test result. Artifacts are given
randomised blind labels; the label -> artifact mapping lives in judge/labels.json and
is never placed in a packet.

Because the judge is the Command Code agent itself (used through its vision tool), this
module has two halves:

    packets   -- build blind packets (label + prompt text + image paths) for an agent to score
    collect   -- merge the scores written by the agent, compute means and flag run disagreement
    calibrate -- compare judge scores with the human UI/UX verdicts (MAE + Spearman)
    spotcheck -- pick the human spot-check sample under blind labels

Score files are written by the agent as judge/scores/<label>.run1.json and .run2.json.
"""

from __future__ import annotations

import json
import math
import random
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tests"))

ROOT = Path(__file__).resolve().parent.parent
RESULTS = ROOT / "results"
JUDGE = ROOT / "judge"
SCORES = JUDGE / "scores"
CALIB_DIR = JUDGE / "calibration"
LOGS = ROOT / "logs"
LABEL_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ"

JUDGE_MODEL = "deepseek/deepseek-v4-flash (Command Code agent, vision tool)"
JUDGE_DISCLOSURE = ("The judge is the same family as deepseek-coder:6.7b, a model under test "
                    "-- a possible bias toward DeepSeek outputs.")


def load_json(p: Path):
    return json.loads(Path(p).read_text())


def make_labels(n: int, seed: int) -> list[str]:
    rnd = random.Random(seed)
    labels = set()
    while len(labels) < n:
        labels.add(rnd.choice(LABEL_ALPHABET) + str(rnd.randint(1, 9)))
    return sorted(labels)


def _p1_artifacts():
    """The 12 existing P1 artifacts (4 models x 3 trials), final attempt each."""
    out = []
    for slug_dir in sorted(RESULTS.iterdir()):
        if not slug_dir.is_dir():
            continue
        for tdir in sorted((slug_dir / "p1-todo-vanilla").glob("trial-*"),
                           key=lambda p: int(p.name.split("-")[1])):
            tjson = tdir / "trial.json"
            if not tjson.exists():
                continue
            rec = load_json(tjson)
            adir = tdir / f"attempt-{rec['attempts_used']}"
            if not (adir / "index.html").exists():
                continue
            verdict = load_json(tdir / "verdict.json") if (tdir / "verdict.json").exists() else {}
            out.append({"slug": rec["slug"], "trial": rec["trial"], "dir": adir,
                        "prompt_id": "p1", "verdict": verdict})
    return out


def _stage3_artifacts():
    """Every Stage 3 trial (P2-P4) that produced a runnable artifact."""
    out = []
    for slug_dir in sorted(RESULTS.iterdir()):
        if not slug_dir.is_dir():
            continue
        for pdir in sorted(slug_dir.glob("p*-*")):
            if pdir.name.startswith("p1-"):
                continue
            for tdir in sorted(pdir.glob("trial-*"), key=lambda p: int(p.name.split("-")[1])):
                tjson = tdir / "trial.json"
                if not tjson.exists():
                    continue
                rec = load_json(tjson)
                if not rec.get("passed"):
                    continue
                adir = tdir / f"attempt-{rec['attempts_used']}"
                out.append({"slug": rec["slug"], "trial": rec["trial"], "dir": adir,
                            "prompt_id": rec["prompt_id"], "tdir": tdir,
                            "verdict": load_json(tdir / "verdict.json")
                            if (tdir / "verdict.json").exists() else {}})
    return out


def build_packets(scope: str, seed: int = 20261022) -> Path:
    from playwright.sync_api import sync_playwright
    import check as checkmod
    import featcheck

    prompts = {p["id"]: p for p in load_json(ROOT / "config" / "prompts.json")["prompts"]}
    artifacts = _p1_artifacts() if scope == "calibration" else _stage3_artifacts()
    if not artifacts:
        sys.exit(f"no artifacts found for scope {scope!r}")

    labels = make_labels(len(artifacts), seed)
    packets_dir = JUDGE / ("packets-calibration" if scope == "calibration" else "packets-stage3")
    packets_dir.mkdir(parents=True, exist_ok=True)
    mapping = {}

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            for label, art in zip(labels, artifacts):
                shots_dir = (CALIB_DIR / label / "shots") if scope == "calibration" \
                    else (art["tdir"] / "shots")
                images = sorted(str(p.relative_to(ROOT)) for p in shots_dir.glob("*.png"))
                if scope == "calibration" and not images:
                    shots_dir.mkdir(parents=True, exist_ok=True)
                    with checkmod.serve(art["dir"]) as url:
                        images = featcheck.capture_shots("p1", url, browser, shots_dir)
                    images = [i if i.startswith("judge/") else i for i in images]
                mapping[label] = {"slug": art["slug"], "prompt_id": art["prompt_id"],
                                  "trial": art["trial"], "artifact": str(art["dir"].relative_to(ROOT)),
                                  "images": images}
                packet = {"label": label,
                          "task_prompt": prompts[art["prompt_id"]]["text"],
                          "rubric": "judge/rubric.md",
                          "images": images}
                (packets_dir / f"{label}.json").write_text(json.dumps(packet, indent=2))
        finally:
            browser.close()

    LABELS_PATH = JUDGE / "labels.json"
    existing = load_json(LABELS_PATH) if LABELS_PATH.exists() else {}
    existing[scope] = mapping
    LABELS_PATH.write_text(json.dumps(existing, indent=2))

    manifest = {"scope": scope, "seed": seed, "judge_model": JUDGE_MODEL,
                "disclosure": JUDGE_DISCLOSURE, "count": len(artifacts),
                "labels": labels, "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds")}
    (packets_dir / "_manifest.json").write_text(json.dumps(manifest, indent=2))
    print(f"{scope}: {len(artifacts)} packets in {packets_dir.relative_to(ROOT)} "
          f"(seed={seed}); mapping in judge/labels.json")
    return packets_dir


def collect(scope: str) -> dict:
    packets_dir = JUDGE / ("packets-calibration" if scope == "calibration" else "packets-stage3")
    mapping = load_json(JUDGE / "labels.json").get(scope, {})
    out = {}
    for label in sorted(mapping):
        runs = []
        for run in (1, 2):
            p = SCORES / f"{label}.run{run}.json"
            runs.append(load_json(p) if p.exists() else None)
        present = [r for r in runs if r]
        if not present:
            continue
        ui_vals = [r.get("ui") for r in present if isinstance(r.get("ui"), (int, float))]
        ux_vals = [r.get("ux") for r in present if isinstance(r.get("ux"), (int, float))]
        entry = {
            "label": label,
            "model": mapping[label]["slug"],
            "prompt_id": mapping[label]["prompt_id"],
            "trial": mapping[label]["trial"],
            "artifact": mapping[label].get("artifact"),
            "ui_runs": [(r or {}).get("ui") for r in runs],
            "ux_runs": [(r or {}).get("ux") for r in runs],
            "ui_mean": round(sum(ui_vals) / len(ui_vals), 2) if ui_vals else None,
            "ux_mean": round(sum(ux_vals) / len(ux_vals), 2) if ux_vals else None,
            "ui_reason": [r.get("ui_reason") for r in present],
            "ux_reason": [r.get("ux_reason") for r in present],
            "issues": [r.get("issues") for r in present],
            "runs_present": len(present),
        }
        if len(ui_vals) == 2:
            entry["ui_disagreement"] = abs(ui_vals[0] - ui_vals[1]) > 2
        if len(ux_vals) == 2:
            entry["ux_disagreement"] = abs(ux_vals[0] - ux_vals[1]) > 2
        out[label] = entry
    path = JUDGE / ("collected-calibration.json" if scope == "calibration" else "collected-stage3.json")
    path.write_text(json.dumps(out, indent=2))
    print(f"collected {len(out)} scored artifacts -> {path.relative_to(ROOT)}")
    return out


def _spearman(xs: list[float], ys: list[float]) -> float | None:
    if len(xs) < 3 or len(set(xs)) < 2 or len(set(ys)) < 2:
        return None

    def ranks(vals):
        order = sorted(range(len(vals)), key=lambda i: vals[i])
        r = [0.0] * len(vals)
        i = 0
        while i < len(order):
            j = i
            while j + 1 < len(order) and vals[order[j + 1]] == vals[order[i]]:
                j += 1
            avg = (i + j) / 2 + 1
            for k in range(i, j + 1):
                r[order[k]] = avg
            i = j + 1
        return r

    rx, ry = ranks(xs), ranks(ys)
    n = len(xs)
    mx, my = sum(rx) / n, sum(ry) / n
    num = sum((a - mx) * (b - my) for a, b in zip(rx, ry))
    den = math.sqrt(sum((a - mx) ** 2 for a in rx) * sum((b - my) ** 2 for b in ry))
    return round(num / den, 3) if den else None


def calibrate() -> dict:
    collected = collect("calibration")
    prompts = {p["id"]: p for p in load_json(ROOT / "config" / "prompts.json")["prompts"]}
    rows, ui_err, ux_err, ju, jx, hu, hx = [], [], [], [], [], [], []
    for label, entry in sorted(collected.items()):
        tdir = RESULTS / entry["model"] / f"{entry['prompt_id']}-{prompts[entry['prompt_id']]['slug']}" / f"trial-{entry['trial']}"
        vpath = tdir / "verdict.json"
        verdict = load_json(vpath) if vpath.exists() else {}
        human_ui, human_ux = verdict.get("ui_score"), verdict.get("ux_score")
        row = {"label": label, "model": entry["model"], "trial": entry["trial"],
               "ui_judge": entry["ui_mean"], "ux_judge": entry["ux_mean"],
               "ui_human": human_ui, "ux_human": human_ux}
        rows.append(row)
        if isinstance(human_ui, (int, float)) and entry["ui_mean"] is not None:
            ui_err.append(abs(entry["ui_mean"] - human_ui))
            ju.append(entry["ui_mean"]); hu.append(human_ui)
        if isinstance(human_ux, (int, float)) and entry["ux_mean"] is not None:
            ux_err.append(abs(entry["ux_mean"] - human_ux))
            jx.append(entry["ux_mean"]); hx.append(human_ux)

    summary = {
        "judge_model": JUDGE_MODEL,
        "disclosure": JUDGE_DISCLOSURE,
        "compared_artifacts": len(ui_err),
        "ui_mae": round(sum(ui_err) / len(ui_err), 2) if ui_err else None,
        "ux_mae": round(sum(ux_err) / len(ux_err), 2) if ux_err else None,
        "ui_spearman": _spearman(ju, hu),
        "ux_spearman": _spearman(jx, hx),
        "ui_dimension": "absolute + ranking",
        "ux_dimension": "absolute + ranking",
        "rows": rows,
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    for dim, mae in (("ui", summary["ui_mae"]), ("ux", summary["ux_mae"])):
        if mae is not None and mae > 2:
            summary[f"{dim}_dimension"] = "ranking only, not absolute"
    (JUDGE / "calibration.json").write_text(json.dumps(summary, indent=2))
    print(json.dumps({k: v for k, v in summary.items() if k != "rows"}, indent=2))
    return summary


def spotcheck(fraction: float = 0.25, seed: int = 20261022) -> Path:
    collected = collect("stage3")
    items = [e for e in collected.values()]
    by_model: dict[str, list] = {}
    for e in items:
        by_model.setdefault(e["model"], []).append(e)
    rnd = random.Random(seed)
    chosen = []
    for model in sorted(by_model):
        group = sorted(by_model[model], key=lambda e: (e["prompt_id"], e["trial"]))
        take = max(1, round(len(group) * fraction))
        chosen += rnd.sample(group, min(take, len(group)))
    labels = make_labels(len(chosen), seed + 7)
    out = ["# Human spot-check sample",
           "",
           f"_Seeded random sample ({fraction:.0%}), stratified so each model appears. "
           f"seed={seed}. Blind labels; the mapping is in judge/labels.json (not shown here)._",
           "", "Score each: UI 0-10, UX 0-10, and any notes.", "",
           "| blind label | prompt | trial | open this |", "|---|---|---|---|"]
    mapping = {}
    for label, e in zip(labels, chosen):
        tdir = RESULTS / e["model"] / f"{e['prompt_id']}-{PROMPT_SLUGS[e['prompt_id']]}" / f"trial-{e['trial']}"
        open_path = str(tdir.relative_to(ROOT))
        out.append(f"| {label} | {e['prompt_id']} | {e['trial']} | `{open_path}` |")
        mapping[label] = {"model": e["model"], "prompt_id": e["prompt_id"], "trial": e["trial"],
                          "dir": str(tdir.relative_to(ROOT))}
    (JUDGE / "labels.json").write_text(json.dumps(
        {**load_json(JUDGE / "labels.json"), "spotcheck": mapping}, indent=2))
    path = ROOT / "spotcheck" / "TO_SCORE.md"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(out) + "\n")
    print(f"{len(chosen)} artifacts listed in {path.relative_to(ROOT)} (seed={seed})")
    return path


PROMPT_SLUGS = {"p1": "todo-vanilla", "p2": "todo-react", "p3": "storefront",
                "p4": "portfolio", "p5": "admin-dashboard"}


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser(description="UI/UX judge scaffolding")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("packets")
    p.add_argument("--scope", required=True, choices=["calibration", "stage3"])
    p.add_argument("--seed", type=int, default=20261022)

    c = sub.add_parser("collect")
    c.add_argument("--scope", required=True, choices=["calibration", "stage3"])

    sub.add_parser("calibrate")
    s = sub.add_parser("spotcheck")
    s.add_argument("--fraction", type=float, default=0.25)
    s.add_argument("--seed", type=int, default=20261022)

    args = ap.parse_args()
    if args.cmd == "packets":
        build_packets(args.scope, args.seed)
    elif args.cmd == "collect":
        collect(args.scope)
    elif args.cmd == "calibrate":
        calibrate()
    else:
        spotcheck(args.fraction, args.seed)
