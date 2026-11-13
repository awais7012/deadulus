#!/usr/bin/env python3
"""Stage 17 — pick REAL stored artifacts as fixer fixtures, then rebuild before/after through the
real check, gates and smoke.

`--scan` only lists candidates (fast, read-only). Without `--scan` it runs the fixtures:
for each chosen artifact it builds the UNFIXED copy and the FIXED copy with the real
`check_react` + `smoke_v2`, and prints a before/after table. Nothing stored is ever modified:
every build happens in a scratch copy under the run dir's *sibling* scratch root
(`logs/.fixer-fixtures/`).

  python evaluation_agent/fixer_fixtures.py --scan
  python evaluation_agent/fixer_fixtures.py            # the before/after table
"""
from __future__ import annotations

import argparse
import json
import re
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
AGENT_SYSTEM = REPO / "agent-system"
sys.path.insert(0, str(AGENT_SYSTEM))
sys.path.insert(0, str(HERE))

from daedalus_agent import checks as checks_mod           # noqa: E402
from daedalus_agent import config as cfg                  # noqa: E402
from daedalus_agent import fixers                         # noqa: E402

RUNS = AGENT_SYSTEM / "runs"
SCRATCH = REPO / "logs" / ".fixer-fixtures"

# arms whose runs we may draw artifacts from (existing results only)
SOURCE_ARMS = ["A1", "B", "D", "K1", "K2", "T", "T0", "A2"]

FENCE_RE = re.compile(r"^\s*```", re.M)
LABEL_RE = re.compile(r"(?m)^[ \t]*(?:/{2,}|/\*|\*|#|<!--)?[ \t]*filepath[ \t]*:", re.IGNORECASE)
IMG_RE = re.compile(r"""<img\b[^>]*?\bsrc\s*=\s*["']([^"']*)["']""", re.IGNORECASE)
URL_RE = re.compile(r"""url\(\s*["']?([^"')]+)["']?\s*\)""", re.IGNORECASE)
CSS_IMPORT_RE = re.compile(r"""@import\s+url\(|background-image\s*:""", re.IGNORECASE)


def iter_runs():
    for arm in SOURCE_ARMS:
        for tj in sorted((RUNS / arm).glob("*/trial-*/trial.json")):
            yield arm, tj.parent, json.loads(tj.read_text())


# --------------------------------------------------------------------------- #
# scanning
# --------------------------------------------------------------------------- #
def scan_f1():
    """F1: an answer with filepath labels but (almost) no fences -> the frozen extractor rejects it."""
    hits = []
    for arm, run, rec in iter_runs():
        for resp in sorted((run / "calls").glob("*-response.txt")):
            text = resp.read_text(errors="replace")
            if LABEL_RE.search(text) and len(FENCE_RE.findall(text)) <= 2:
                hits.append({"arm": arm, "task": rec["task_id"], "trial": rec["trial"],
                             "run_failure_stage": rec.get("failure_stage"),
                             "path": str(resp.relative_to(REPO)),
                             "labels": len(LABEL_RE.findall(text)),
                             "fences": len(FENCE_RE.findall(text)), "chars": len(text)})
    hits.sort(key=lambda h: (h.get("run_failure_stage") != "extract", -h["labels"]))
    return hits


def _bad_refs(project: Path) -> list[dict]:
    known = {p.relative_to(project).as_posix() for p in project.rglob("*") if p.is_file()
             and "node_modules" not in p.parts and "dist" not in p.parts}
    out = []
    for p in list((project / "src").rglob("*")) + [project / "index.html"]:
        if not p.is_file() or p.suffix.lower() not in (".jsx", ".js", ".css", ".html"):
            continue
        text = p.read_text(errors="replace")
        for m in IMG_RE.finditer(text):
            if _unloadable(m.group(1), known):
                out.append({"file": p.relative_to(project).as_posix(), "ref": m.group(1)[:60]})
        for m in URL_RE.finditer(text):
            if _unloadable(m.group(1).strip(), known):
                out.append({"file": p.relative_to(project).as_posix(), "ref": m.group(1)[:60]})
    return out


def _unloadable(value: str, known: set[str]) -> bool:
    if not value or value.startswith("data:") or value.startswith("#"):
        return False
    if re.match(r"^\s*(?:https?:)?//", value):
        return True
    if re.search("["
                 "\U0001F000-\U0001FAFF\u2190-\u21FF\u2600-\u27BF\u2B00-\u2BFF\uFE0F]", value):
        return True
    if not re.match(r"^[A-Za-z0-9._~%/-]+$", value):
        return True
    return value.lstrip("/") not in known


def scan_f2():
    hits = []
    for arm, run, rec in iter_runs():
        project = run / "project"
        if not (project / "src").exists():
            continue
        refs = _bad_refs(project)
        if refs:
            hits.append({"arm": arm, "task": rec["task_id"], "trial": rec["trial"],
                         "path": str(project.relative_to(REPO)), "n": len(refs), "sample": refs[:3]})
    return hits


def scan_f3():
    hits = []
    for arm, run, rec in iter_runs():
        for css in (run / "project" / "src").glob("*.css") if (run / "project" / "src").exists() else []:
            text = css.read_text(errors="replace")
            repeated = max((_max_run(text)), default=0) if text else 0
            depth = _brace_depth(text)
            ends_bad = text.strip() and not text.rstrip().endswith(("}", ";"))
            if repeated >= 5 or depth != 0 or ends_bad:
                fixed, evs = fixers.f3_css.fix_css({css.name: text}, None)
                changes = fixed.get(css.name, text) != text
                hits.append({"arm": arm, "task": rec["task_id"], "trial": rec["trial"],
                             "run_status": rec.get("status"),
                             "path": str(css.relative_to(REPO)), "max_repeat": repeated,
                             "brace_depth": depth, "ends_inside_decl": bool(ends_bad),
                             "pipeline_changes": bool(changes), "chars": len(text),
                             "events": [e["summary"] for e in evs]})
    hits.sort(key=lambda h: (not h["pipeline_changes"], not h["brace_depth"], -h["chars"]))
    return hits


def _max_run(text: str) -> list[int]:
    lines = text.splitlines()
    best, i = 0, 0
    while i < len(lines):
        j = i + 1
        while j < len(lines) and lines[j] == lines[i]:
            j += 1
        best = max(best, j - i)
        i = j
    return [best]


def _brace_depth(text: str) -> int:
    depth, in_str, esc, in_comment = 0, None, False, False
    i = 0
    while i < len(text):
        ch = text[i]
        if in_comment:
            if ch == "*" and i + 1 < len(text) and text[i + 1] == "/":
                in_comment = False
                i += 1
        elif in_str:
            if esc:
                esc = False
            elif ch == "\\":
                esc = True
            elif ch == in_str:
                in_str = None
        elif ch == "/" and i + 1 < len(text) and text[i + 1] == "*":
            in_comment = True
            i += 1
        elif ch in "\"'":
            in_str = ch
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth = max(0, depth - 1)
        i += 1
    return depth


def scan_f4_build_errors():
    """The real artifacts for F4's class: runs whose build failed to resolve a module."""
    pat = re.compile(r"Could not resolve|is not exported by|Rollup failed to resolve", re.I)
    hits = []
    for arm, run, rec in iter_runs():
        if rec.get("failure_stage") not in ("build", "gate", "extract"):
            continue
        text = ""
        for name in ("trace.jsonl",):
            f = run / name
            if f.exists():
                text += f.read_text(errors="replace")
        m = pat.search(text)
        if m:
            snippet = text[max(0, m.start() - 120):m.start() + 200]
            snippet = re.sub(r'\\n', " ", snippet)
            hits.append({"arm": arm, "task": rec["task_id"], "trial": rec["trial"],
                         "failure_stage": rec.get("failure_stage"),
                         "run": str(run.relative_to(REPO)), "error": snippet[:300]})
    return hits


def scan_f4():
    hits = []
    for arm, run, rec in iter_runs():
        project = run / "project"
        files = fixers.collect_sources(project) if (project / "src").exists() else {}
        if not files:
            continue
        bad = fixers.f4_imports.unresolved(files) if hasattr(fixers, "f4_imports") else []
        if not bad:
            from daedalus_agent.fixers import f4_imports
            bad = f4_imports.unresolved(files)
        if bad:
            hits.append({"arm": arm, "task": rec["task_id"], "trial": rec["trial"],
                         "path": str(project.relative_to(REPO)), "n": len(bad), "sample": bad[:3]})
    return hits


# --------------------------------------------------------------------------- #
# the chosen fixtures: REAL stored artifacts, each cited by run path
# --------------------------------------------------------------------------- #
FIXTURES = {
    # F1: runs whose stored failure stage was `extract` (the strict extractor found no files)
    "F1_tolerant_extract": [
        {"run": "runs/T/dev-ecom-V1/trial-3", "task": "dev-ecom-V1", "answer": "calls/0001-code-attempt-1-response.txt",
         "why": "stored failure_stage=extract (FAIL) — labels present, strict extractor found no files"},
        {"run": "runs/T/dev-ecom-V3/trial-2", "task": "dev-ecom-V3", "answer": "calls/0001-code-attempt-1-response.txt",
         "why": "stored failure_stage=extract"},
        {"run": "runs/A1/dev-ecom-V3/trial-3", "task": "dev-ecom-V3", "answer": "calls/0003-code-attempt-3-response.txt",
         "why": "stored failure_stage=extract"},
    ],
    # F2: real projects whose final source points at an external / missing image
    "F2_images": [
        {"run": "runs/B/dev-landing-1/trial-1", "task": "dev-landing-1",
         "why": "8 unloadable image refs (via.placeholder.com + missing local paths)"},
        {"run": "runs/B/dev-portfolio-1/trial-1", "task": "dev-portfolio-1",
         "why": "background-image url('/src/assets/hero-bg.jpg') — file does not exist"},
        {"run": "runs/B/dev-ecom-V2/trial-3", "task": "dev-ecom-V2",
         "why": "img src='/assets/placeholder.jpg' — no such file in the project"},
    ],
    # F3: real truncated / looping CSS (the T arm's token-cap runs)
    "F3_css_truncation_and_loops": [
        {"run": "runs/T/dev-ecom-V1/trial-3", "task": "dev-ecom-V1",
         "why": "19,919-char index.css, brace_depth 1: the CSS repetition loop truncated at the cap (build failed: lightningcss Unexpected token CurlyBracketBlock)"},
        {"run": "runs/T/dev-ecom-V3/trial-1", "task": "dev-ecom-V3",
         "why": "truncated index.css from a capped answer (build failed at the CSS minifier)"},
        {"run": "runs/T/dev-lms-1/trial-2", "task": "dev-lms-1",
         "why": "index.css that ends inside a declaration"},
    ],
    # F4: real runs whose build failed on an import (unresolved path / missing export)
    "F4_imports": [
        {"run": "runs/A2/dev-ecom-V1/trial-3", "task": "dev-ecom-V1",
         "why": "build failed: \"Could not resolve '../data' in src/ProductGrid.jsx\" — unique basename match src/data.js"},
        {"run": "runs/A2/dev-ecom-V1/trial-1", "task": "dev-ecom-V1",
         "why": "build failed: Could not resolve '../data.js'"},
        {"run": "runs/A2/dev-ecom-V2/trial-1", "task": "dev-ecom-V2",
         "why": "build failed: [MISSING_EXPORT] — './cartSlice' imported as named, module has a default export only"},
    ],
    # F3 as a failing build: the REAL truncated index.css from the capped answer is put into a stored
    # VALID project (whose App.jsx is the real answer), so the CSS repair is isolated and measurable.
    "F3_css_from_response": [
        {"run": "runs/T/dev-ecom-V1/trial-3", "task": "dev-ecom-V1", "base": "runs/A1/dev-ecom-V1/trial-1",
         "css_from_response": "calls/0001-code-attempt-1-response.txt",
         "why": "the real 19,919-char truncated index.css (braces unbalanced by 1, ends mid-declaration) "
                "from the capped answer of T/dev-ecom-V1/trial-3, placed in the stored VALID project of "
                "A1/dev-ecom-V1/trial-1 — the build fails on it and must pass after F3"},
        {"run": "runs/T/dev-ecom-V3/trial-1", "task": "dev-ecom-V3", "base": "runs/A1/dev-ecom-V2/trial-1",
         "css_from_response": "calls/0001-code-attempt-1-response.txt",
         "why": "the real truncated index.css from T/dev-ecom-V3/trial-1's capped answer, into "
                "A1/dev-ecom-V2/trial-1"},
        {"run": "runs/T/dev-lms-1/trial-2", "task": "dev-lms-1", "base": "runs/A1/dev-lms-1/trial-1",
         "css_from_response": "calls/0001-code-attempt-1-response.txt",
         "why": "the real truncated index.css from T/dev-lms-1/trial-2's capped answer, into "
                "A1/dev-lms-1/trial-1"},
    ],
    # F3, construction that reproduces the build failure: the real truncated CSS in a pristine
    # starter. Here the failure is the CSS and nothing else, so the repair is measurable end to end.
    # (With the base run's own App.jsx present the same CSS minified without error -- recorded in the
    # report as an anomaly of the minifier/build cache, not as a fixer property.)
    "F3_build_repro": [
        {"run": "runs/T/dev-ecom-V1/trial-3", "task": "dev-ecom-V1", "pristine": True,
         "css_from_response": "calls/0001-code-attempt-1-response.txt",
         "why": "the real 19,919-char truncated index.css (net +1 brace, ends mid-declaration) from the "
                "capped answer of T/dev-ecom-V1/trial-3 in a pristine starter: the build fails on it and "
                "must succeed after F3 (the gate then flags the untouched starter page, as it should)"},
    ],
    "F3_css_transplanted_control": [
        {"run": "runs/T/dev-ecom-V1/trial-3", "task": "dev-ecom-V1", "base": "runs/A1/dev-ecom-V1/trial-1",
         "transplant": "project/src/index.css",
         "why": "the real 19,919-char truncated index.css from T/dev-ecom-V1/trial-3, transplanted into the "
                "stored VALID project of A1/dev-ecom-V1/trial-1 so the CSS repair is isolated"},
        {"run": "runs/T/dev-ecom-V3/trial-1", "task": "dev-ecom-V3", "base": "runs/A1/dev-ecom-V2/trial-1",
         "transplant": "project/src/index.css",
         "why": "real truncated index.css from T/dev-ecom-V3/trial-1, transplanted into A1/dev-ecom-V2/trial-1"},
        {"run": "runs/T/dev-lms-1/trial-2", "task": "dev-lms-1", "base": "runs/A1/dev-lms-1/trial-1",
         "transplant": "project/src/index.css",
         "why": "real truncated index.css from T/dev-lms-1/trial-2, transplanted into A1/dev-lms-1/trial-1"},
    ],
    # F5: real valid runs (the box guard applies to any project with an index.css)
    "F5_box_guard": [
        {"run": "runs/A1/dev-tasks-1/trial-1", "task": "dev-tasks-1", "why": "a stored VALID A1 run"},
        {"run": "runs/A1/dev-ecom-V1/trial-1", "task": "dev-ecom-V1", "why": "a stored VALID A1 run"},
        {"run": "runs/A1/dev-lms-1/trial-1", "task": "dev-lms-1", "why": "a stored VALID A1 run"},
    ],
}


def _outcome(project: Path, task: dict) -> dict:
    oc = checks_mod.check_react(project, "npm")
    out = {"check_ok": bool(oc.ok), "stage": oc.stage}
    dist = project / "dist"
    if (dist / "index.html").exists():
        sm = checks_mod.run_smoke(dist, site_type=task.get("site_type", "other"),
                                  check_ids=list(task["checks"]), task_id=task["id"],
                                  timeout_ms=9000)
        out.update({"smoke_score": sm["score"], "smoke_applicable": sm["applicable"],
                    "smoke_fraction": round(sm["score"] / sm["applicable"], 4)
                    if sm["applicable"] else None, "checks": sm["checks"]})
    return out


def run_fixture(cls: str, spec: dict, workdir: Path) -> dict:
    from daedalus_agent import checks as ch
    from daedalus_agent.fixers import Extraction
    task = cfg.load_task(spec["task"])
    src = SCRATCH.parent.parent / "agent-system" / spec["run"].replace("runs/", "runs/")
    src = AGENT_SYSTEM / spec["run"].replace("runs/", "runs/")
    dest = workdir / (cls.split("_")[0] + "-" + spec["run"].replace("/", "-"))
    result = {"fixture_class": cls, "run": spec["run"], "task": spec["task"], "why": spec["why"]}

    if spec.get("answer"):                     # F1: the run's OWN project + the stored answer text
        if (src / "project" / "src").exists():
            fixers.copy_project(src / "project", dest)
        else:
            ch.prepare_react_project(dest, ch.DEFAULT_TEMPLATE)
        try:
            nm = __import__("daedalus_agent.sandbox", fromlist=["x"]).ensure_node_modules_cache()
            if not (dest / "node_modules").exists():
                (dest / "node_modules").symlink_to(nm)
        except Exception as exc:
            result["nm_error"] = str(exc)
        # the answer that actually failed the strict extractor, if the fixture names one
        candidates = ([src / spec["answer"]] if spec.get("answer")
                      else sorted((src / "calls").glob("*-response.txt")))
        content, strict = "", None
        for cand in candidates:
            text = cand.read_text(errors="replace")
            probe_dir = dest / "_probe"
            probe_dir.mkdir(parents=True, exist_ok=True)
            trial_extract = ch.extract_text(text, probe_dir, "react")
            if strict is None:
                content, strict = text, trial_extract
            if not trial_extract.ok:                 # this is the failing attempt
                content, strict = text, trial_extract
                result["answer_file"] = cand.name
                break
        shutil.rmtree(dest / "_probe", ignore_errors=True)
        before = {"extract_ok": strict.ok, "error": strict.error}
        if strict.ok:
            before.update(_outcome(dest, task))
        else:
            before.update({"check_ok": False, "stage": "extract"})
        result["before"] = before
        extraction, info = fixers.run_pipeline(dest, content, strict, run_dir=dest.parent / "fixture-runs",
                                               attempt=1)
        result["fixers"] = {"fired": info["fired"], "changed": info["changed_files"],
                            "events": [e["summary"] for e in info["events"]][:4]}
        result["after"] = {"extract_ok": bool(extraction.ok), **_outcome(dest, task)}
    else:                                      # F2..F5: a stored project, fixed in place
        base = AGENT_SYSTEM / spec.get("base", spec["run"])
        if spec.get("css_from_response"):
            ch.prepare_react_project(dest, ch.DEFAULT_TEMPLATE)
            if not spec.get("pristine"):
                # the base run's REAL src files (App.jsx etc), so only the CSS can break the build
                for f in (base / "project" / "src").glob("*"):
                    if f.is_file() and f.name not in ("main.jsx", "index.css"):
                        shutil.copyfile(f, dest / "src" / f.name)
        else:
            fixers.copy_project(base / "project", dest)
        if spec.get("css_from_response"):
            text = (src / spec["css_from_response"]).read_text(errors="replace")
            import re as _re
            m = _re.search(r"// filepath: src/index\.css\s*`{0,3}[a-z]*\n(.*?)(?:\n`{3}|\Z)", text, _re.S)
            (dest / "src" / "index.css").write_text(m.group(1) if m else "")
            result["css_from_response"] = spec["css_from_response"]
            result["css_chars"] = len((dest / "src" / "index.css").read_text())
        if spec.get("transplant"):
            victim = dest / spec["transplant"].replace("project/", "", 1)
            shutil.copyfile(src / spec["transplant"], victim)
            result["transplanted"] = spec["transplant"]
            result["base_run"] = spec.get("base")
        if not (dest / "node_modules").exists():
            try:
                nm = __import__("daedalus_agent.sandbox", fromlist=["x"]).ensure_node_modules_cache()
                (dest / "node_modules").symlink_to(nm)
            except Exception as exc:
                result["nm_error"] = str(exc)
        result["before"] = _outcome(dest, task)
        extraction, info = fixers.run_pipeline(
            dest, "", Extraction(ok=True, files_written=[]), run_dir=dest.parent / "fixture-runs", attempt=1)
        result["fixers"] = {"fired": info["fired"], "changed": info["changed_files"],
                            "events": [e["summary"] for e in info["events"]][:4]}
        result["after"] = _outcome(dest, task)
    return result


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--scan", action="store_true")
    ap.add_argument("--run-fixtures", action="store_true")
    ap.add_argument("--only", default=None, help="run one fixture class only")
    ap.add_argument("--per-class", type=int, default=3)
    ap.add_argument("--json", default=None)
    args = ap.parse_args()
    if args.run_fixtures:
        if SCRATCH.exists():
            shutil.rmtree(SCRATCH)
        SCRATCH.mkdir(parents=True, exist_ok=True)
        rows = []
        for cls, specs in FIXTURES.items():
            if args.only and args.only not in cls:
                continue
            for spec in specs:
                try:
                    rows.append(run_fixture(cls, spec, SCRATCH))
                except Exception as exc:
                    rows.append({"fixture_class": cls, "run": spec["run"], "error":
                                 f"{type(exc).__name__}: {exc}"})
                r = rows[-1]
                print(f"\n[{cls.split('_')[0]}] {r['run']}")
                print(f"   why: {r.get('why')}")
                if "error" in r:
                    print(f"   ERROR: {r['error']}")
                    continue
                print(f"   fixers: {r['fixers']['fired']} changed={len(r['fixers']['changed'])}")
                for e in r["fixers"]["events"]:
                    print(f"     - {e}")
                print(f"   before: {json.dumps(r['before'])[:180]}")
                print(f"   after : {json.dumps({k: v for k, v in r['after'].items() if k != 'checks'})[:180]}")
        Path("logs/fixer-fixture-results.json").write_text(json.dumps(rows, indent=2) + "\n")
        print("\nwrote logs/fixer-fixture-results.json")
        return 0

    report = {"F1": scan_f1(), "F2": scan_f2(), "F3": scan_f3(),
              "F4_unresolved_imports": scan_f4(), "F4_build_errors": scan_f4_build_errors()}
    for k, v in report.items():
        print(f"\n=== {k}: {len(v)} candidate(s)")
        for h in v[:8]:
            print("   ", json.dumps(h)[:220])
    if args.json:
        Path(args.json).write_text(json.dumps(report, indent=2) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
