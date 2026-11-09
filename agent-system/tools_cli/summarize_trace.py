#!/usr/bin/env python3
"""Print a readable timeline + per-agent table for one run.

  python tools_cli/summarize_trace.py <run_dir>
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from daedalus_agent.trace import read_events, format_log_line, summarize_events  # noqa: E402


def main(argv=None):
    argv = argv or sys.argv[1:]
    if not argv:
        print(__doc__)
        return 2
    run_dir = Path(argv[0])
    events = read_events(run_dir / "trace.jsonl")

    print(f"# {run_dir}")
    s = summarize_events(events)
    print(f"status={s['status']} failure_stage={s['failure_stage']} "
          f"mechanics_only={s['mechanics_only']} events={s['n_events']}")
    print(f"check_rounds={s['check_rounds']} smoke_runs={s['smoke_runs']} "
          f"repair_rounds={s['repair_rounds']} "
          f"patches={s['patches_accepted']}/{s['patches_proposed']} accepted "
          f"rollbacks={s['rollbacks']} snapshots={s['snapshots']}")
    print()
    print("seq    t_ms agent      context    stage    event: detail")
    print("-" * 100)
    for e in events:
        print(format_log_line(e))

    print()
    print("per-agent")
    print(f"{'agent':<12}{'calls':>6}{'tok_in':>9}{'tok_out':>9}{'model_ms':>10}"
          f"{'tools':>7}{'repair':>7}{'fmt_retry':>10}")
    for agent, b in s["by_agent"].items():
        print(f"{agent:<12}{b['model_calls']:>6}{b['tokens_in']:>9}{b['tokens_out']:>9}"
              f"{b['model_ms']:>10}{b['tool_actions']:>7}{b['repair_rounds']:>7}"
              f"{b['format_retries']:>10}")
    print()
    print("per-stage")
    print(f"{'stage':<12}{'calls':>6}{'tok_in':>9}{'tok_out':>9}{'model_ms':>10}"
          f"{'tools':>7}{'repair':>7}{'fmt_retry':>10}")
    for stage, b in s["by_stage"].items():
        print(f"{stage:<12}{b['model_calls']:>6}{b['tokens_in']:>9}{b['tokens_out']:>9}"
              f"{b['model_ms']:>10}{b['tool_actions']:>7}{b['repair_rounds']:>7}"
              f"{b['format_retries']:>10}")
    if s["refusals_total"]:
        print()
        print("refusals by reason:", json.dumps(s["refusals_total"], indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
