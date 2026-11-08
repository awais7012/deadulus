#!/usr/bin/env python3
"""Report token estimates for the playbooks and the largest injected block per site type.

Stage 7: flag anything over 1,400 tokens. Token estimate = round(chars/4).
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from daedalus_agent import config as cfg  # noqa: E402
from daedalus_agent import context as context_mod  # noqa: E402

LIMIT = 1400


def est(text: str) -> int:
    return round(len(text) / 4)


def main(argv=None) -> int:
    st = cfg.load_site_types()
    print("Token estimate per playbook (chars/4):")
    for name in cfg.PLAYBOOK_NAMES:
        body = cfg.playbook_body(name)
        print(f"  {name:<20} est={est(body):>5}  chars={len(body)}")

    print("\nLargest realistic PLAYBOOKS block per site type "
          "(site-* + design-* + behaviour-* from config/site_types.json):")
    design = list(st["design_playbooks"])
    print(f"  design-* from config: {design}  ({len(design)} playbooks)")
    rows = []
    for name in list(st["types"]) + ["other"]:
        spec = st["types"].get(name)
        site_pb = spec["site_playbook"] if spec else st["fallback"]["site_playbook"]
        behaviour = list(st["behaviour_by_type"].get(name, []))
        names = [site_pb] + design + behaviour
        block = context_mod.playbooks_block(names)
        # plus the palette css the controller injects (largest preset)
        palette = max((cfg.palette_css(p) for p in cfg.PALETTE_NAMES), key=len)
        total = est(block) + est(palette)
        rows.append((name, len(names), est(block), est(palette), total))
    print(f"  {'site_type':<12}{'#pb':>4}{'pb_tok':>8}{'pal_tok':>8}{'total':>8}  flag")
    worst = 0
    for name, n, pb, pal, total in sorted(rows, key=lambda r: -r[4]):
        worst = max(worst, total)
        flag = "OVER LIMIT" if total > LIMIT else ""
        print(f"  {name:<12}{n:>4}{pb:>8}{pal:>8}{total:>8}  {flag}")
    print(f"\nlargest block = {worst} tokens (limit {LIMIT}) -> "
          f"{'OVER' if worst > LIMIT else 'within limit'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
