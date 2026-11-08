#!/usr/bin/env python3
"""Planner capability check (Stage 7, mechanics only).

Runs the planner stage alone on the 5 dev task requests, 3 samples each (seeds 1-3),
temperature 0.2, plan prompt v1. Two paths, reported separately:
  * ENFORCED  -- Ollama `format` = the plan JSON schema (structured output)
  * TEXT      -- no `format`; JSON parsed out of the text then validated
Reports: JSON-valid count, schema-valid count, playbooks/palette names in the closed
lists, files include src/App.jsx, and the median seconds per call.

  python tools_cli/planner_capability.py [out.json]
"""

from __future__ import annotations

import json
import statistics
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from daedalus_agent import config as cfg  # noqa: E402
from daedalus_agent import protocol  # noqa: E402
from daedalus_agent.ollama_client import OllamaClient, VersionDriftError  # noqa: E402

TASKS = ["dev-ecom-V1", "dev-ecom-V2", "dev-ecom-V3", "dev-portfolio-1", "dev-landing-1"]
SEEDS = [1, 2, 3]


def _extract_json(text: str):
    t = text.strip()
    import re
    fence = re.search(r"```(?:json)?\s*(.*?)```", t, re.DOTALL)
    if fence:
        t = fence.group(1).strip()
    s, e = t.find("{"), t.rfind("}")
    if s == -1 or e == -1 or e < s:
        return None
    try:
        return json.loads(t[s:e + 1])
    except json.JSONDecodeError:
        return None


def one_call(client, *, plan_prompt, schema, task, seed, mode, config):
    messages = [
        {"role": "system", "content": plan_prompt},
        {"role": "user", "content": task["prompt"] + "\n\n" + _hint(schema)},
    ]
    opts = {"temperature": float(config.options.temperature),
            "num_ctx": int(config.options.num_ctx),
            "num_predict": int(config.num_predict.plan), "seed": seed}
    t0 = time.monotonic()
    resp = client.chat(messages, model=config.model, options=opts,
                       fmt=schema if mode == "enforced" else None)
    secs = time.monotonic() - t0
    raw = resp.content or ""
    rec = {"mode": mode, "task": task["id"], "seed": seed, "seconds": round(secs, 1),
           "chars": len(raw)}
    if mode == "enforced":
        try:
            obj = json.loads(raw)
            rec["json_valid"] = True
        except Exception:
            obj, rec["json_valid"] = None, False
    else:
        obj = _extract_json(raw)
        rec["json_valid"] = obj is not None
    rec["schema_valid"] = _validate(obj, schema, rec)
    if obj is not None:
        pbs = obj.get("playbooks") or []
        rec["playbooks_in_list"] = all(p in cfg.PLAYBOOK_NAMES for p in pbs) and bool(pbs)
        rec["palette_in_list"] = obj.get("palette") in cfg.PALETTE_NAMES
        files = [f.get("path") for f in (obj.get("files") or [])]
        rec["files_include_app"] = "src/App.jsx" in files
    return rec


def _hint(schema):
    return (f"Allowed playbooks: {', '.join(cfg.PLAYBOOK_NAMES)}.\n"
            f"Allowed palettes: {', '.join(cfg.PALETTE_NAMES)}.\n"
            f"Schema:\n{json.dumps(schema, indent=2)}")


def _validate(obj, schema, rec):
    if obj is None:
        return False
    import jsonschema
    try:
        jsonschema.validate(obj, schema)
        return True
    except jsonschema.ValidationError as exc:
        rec["schema_error"] = f"{'/'.join(str(p) for p in exc.absolute_path)}: {exc.message}"
        return False


def main(argv=None):
    argv = argv or sys.argv[1:]
    config = cfg.load_config()
    client = OllamaClient(config.ollama_base_url, timeout=float(config.request.timeout_seconds),
                          transport_retries=int(config.request.transport_retries))
    try:
        client.check_version(config.ollama_version_pin)
    except VersionDriftError as exc:
        print(f"STOP: {exc}")
        return 3
    schema = cfg.load_json(cfg.SCHEMAS_DIR / "plan.schema.json")
    plan_prompt = cfg.stage_prompt_text("plan")
    tasks = [cfg.load_task(t) for t in TASKS]

    records = []
    for task in tasks:
        for seed in SEEDS:
            for mode in ("enforced", "text"):
                r = one_call(client, plan_prompt=plan_prompt, schema=schema, task=task,
                             seed=seed, mode=mode, config=config)
                records.append(r)
                print(f"  {mode:<9}{task['id']:<16}seed={seed} "
                      f"json={r['json_valid']} schema={r['schema_valid']} "
                      f"pb={r.get('playbooks_in_list')} pal={r.get('palette_in_list')} "
                      f"{r['seconds']}s")

    summary = {}
    for mode in ("enforced", "text"):
        rs = [r for r in records if r["mode"] == mode]
        summary[mode] = {
            "n": len(rs),
            "json_valid": sum(1 for r in rs if r["json_valid"]),
            "schema_valid": sum(1 for r in rs if r["schema_valid"]),
            "playbooks_in_list": sum(1 for r in rs if r.get("playbooks_in_list")),
            "palette_in_list": sum(1 for r in rs if r.get("palette_in_list")),
            "files_include_app": sum(1 for r in rs if r.get("files_include_app")),
            "median_seconds": round(statistics.median(r["seconds"] for r in rs), 1),
        }
    print("\nsummary:")
    for mode, s in summary.items():
        print(f"  {mode:<9} n={s['n']} json_valid={s['json_valid']} schema_valid={s['schema_valid']} "
              f"playbooks_ok={s['playbooks_in_list']} palette_ok={s['palette_in_list']} "
              f"files_app={s['files_include_app']} median={s['median_seconds']}s")

    out = Path(argv[0]) if argv else cfg.AGENT_DIR / "planner-capability.json"
    out.write_text(json.dumps({"model": config.model,
                               "ollama_version": client.version(),
                               "tasks": TASKS, "seeds": SEEDS,
                               "summary": summary, "records": records}, indent=2) + "\n")
    print(f"\nwrote {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
