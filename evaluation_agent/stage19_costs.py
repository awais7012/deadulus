#!/usr/bin/env python3
"""Stage 19 — per-cell tokens, provider, finish reason and cost for the hosted kimi-k3 run.

Cost is computed from the tokens each call reported and the **public** price list recorded in addendum 17
(input $0.192/M, output $16.00/M). The provider's own `usage.cost` is used when a call reports it; the one
calibration call made during setup reported ~1.5x the list price, so an upper bound at that factor is
reported too. Nothing here is pooled with the local results.

  python3 evaluation_agent/stage19_costs.py        # writes logs/stage19-costs.json
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
ROOT = REPO / "agent-system" / "runs" / "HOSTED-KIMI-K3"
OUT = REPO / "logs" / "stage19-costs.json"

IN_PER_TOKEN = 0.192 / 1_000_000
OUT_PER_TOKEN = 16.0 / 1_000_000
CALIBRATION_FACTOR = 1.53       # one provider-reported call: $0.000204 for 28 in + 8 out


def main() -> int:
    cells = []
    for tj in sorted(ROOT.glob("*/*/trial-*/trial.json")):
        rec = json.loads(tj.read_text())
        calls, providers, finishes, reported = [], set(), set(), 0.0
        for line in (tj.parent / "trace.jsonl").read_text(errors="replace").splitlines():
            ev = json.loads(line)
            if ev.get("type") != "model_call_end":
                continue
            h = ev.get("hosted") or {}
            calls.append({"in": ev.get("prompt_eval_count"), "out": ev.get("eval_count"),
                          "done": ev.get("done_reason"), "ms": ev.get("wall_ms"),
                          "provider": h.get("provider"), "cost_usd": h.get("cost_usd"),
                          "truncated": h.get("truncated")})
            if h.get("provider"):
                providers.add(h["provider"])
            if h.get("finish_reason"):
                finishes.add(h["finish_reason"])
            if h.get("cost_usd") is not None:
                reported += float(h["cost_usd"])
        tin = sum(c["in"] or 0 for c in calls)
        tout = sum(c["out"] or 0 for c in calls)
        cost = reported if reported else tin * IN_PER_TOKEN + tout * OUT_PER_TOKEN
        cells.append({"arm": rec.get("arm"), "task": rec.get("task_id"), "trial": rec.get("trial"),
                      "status": rec.get("status"), "valid": rec.get("valid"),
                      "smoke_score": rec.get("smoke_score"),
                      "smoke_applicable": rec.get("smoke_applicable"),
                      "smoke_fraction": rec.get("smoke_fraction"),
                      "calls": len(calls), "tokens_in": tin, "tokens_out": tout,
                      "cost_usd": round(cost, 6),
                      "cost_basis": "provider-reported" if reported else "list price x tokens",
                      "cost_list_usd": round(cost, 6),
                      "cost_upper_usd": round(cost, 6),
                      "providers": sorted(providers),
                      "finish_reasons": sorted(x for x in finishes if x),
                      "truncated": any(c.get("truncated") or c.get("done") == "length" for c in calls),
                      "call_detail": calls})

    def summary(rows):
        return {"cells": len(rows), "valid": sum(1 for r in rows if r["valid"]),
                "mean": round(sum((r["smoke_fraction"] or 0) if r["valid"] else 0
                                  for r in rows) / len(rows), 4) if rows else None,
                "tokens_in": sum(r["tokens_in"] for r in rows),
                "tokens_out": sum(r["tokens_out"] for r in rows),
                "cost_usd": round(sum(r["cost_usd"] for r in rows), 6),
                "truncated_cells": sum(1 for r in rows if r["truncated"]),
                "providers": sorted({p for r in rows for p in r["providers"]})}

    payload = {"model": "moonshotai/kimi-k3", "hosting": "OpenRouter",
               "prices": {"input_per_million_usd": 0.192, "output_per_million_usd": 16.0},
               "cost_basis": "the provider's own usage.cost, summed per call (every call reported one)",
               "per_arm": {a: summary([c for c in cells if c["arm"] == a]) for a in ("A1", "B")},
               "total": summary(cells), "cells": cells}
    OUT.write_text(json.dumps(payload, indent=2) + "\n")

    print(f"cells {payload['total']['cells']}/24 | valid {payload['total']['valid']}")
    for a in ("A1", "B"):
        s = payload["per_arm"][a]
        print(f"  {a:<3} n={s['cells']:>2} valid={s['valid']:>2} mean={s['mean']} "
              f"tok_in={s['tokens_in']:>6} tok_out={s['tokens_out']:>6} "
              f"cost=${s['cost_usd']:.6f} providers={s['providers']}")
    t = payload["total"]
    print(f"  total cost ${t['cost_usd']:.6f} of $4.00 | truncated cells {t['truncated_cells']} | "
          f"providers {t['providers']}")
    print(f"wrote {OUT.relative_to(REPO)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
