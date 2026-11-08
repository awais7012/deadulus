#!/usr/bin/env python3
"""WCAG contrast check for the palette presets (Stage 7).

Reports, per preset:
  (a) white text on --primary      (threshold 4.5)
  (b) --text on --bg               (threshold 4.5)
  (c) --text on --surface          (threshold 4.5)
  (d) --muted on --bg              (threshold 3.0)

Presets are NEVER edited here; failing ones are reported.
"""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "agent-system"))

from daedalus_agent import config as cfg  # noqa: E402

THRESHOLDS = {"a_white_on_primary": 4.5, "b_text_on_bg": 4.5,
              "c_text_on_surface": 4.5, "d_muted_on_bg": 3.0}
WHITE = "#FFFFFF"


def _lin(c: float) -> float:
    c = c / 255.0
    return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4


def _rgb(hex_str: str) -> tuple[int, int, int]:
    h = hex_str.strip().lstrip("#")
    if len(h) == 3:
        h = "".join(ch * 2 for ch in h)
    if len(h) != 6:
        raise ValueError(f"bad hex colour {hex_str!r}")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def relative_luminance(hex_str: str) -> float:
    r, g, b = _rgb(hex_str)
    return 0.2126 * _lin(r) + 0.7152 * _lin(g) + 0.0722 * _lin(b)


def contrast_ratio(fg: str, bg: str) -> float:
    l1, l2 = relative_luminance(fg), relative_luminance(bg)
    hi, lo = max(l1, l2), min(l1, l2)
    return (hi + 0.05) / (lo + 0.05)


def check_preset(preset: str, decls: dict[str, str]) -> dict:
    pairs = {
        "a_white_on_primary": (WHITE, decls["--primary"]),
        "b_text_on_bg": (decls["--text"], decls["--bg"]),
        "c_text_on_surface": (decls["--text"], decls["--surface"]),
        "d_muted_on_bg": (decls["--muted"], decls["--bg"]),
    }
    out = {"preset": preset, "checks": {}}
    for name, (fg, bg) in pairs.items():
        ratio = contrast_ratio(fg, bg)
        out["checks"][name] = {
            "fg": fg, "bg": bg, "ratio": round(ratio, 2),
            "threshold": THRESHOLDS[name], "pass": ratio + 1e-9 >= THRESHOLDS[name],
        }
    out["pass"] = all(c["pass"] for c in out["checks"].values())
    return out


def run() -> list[dict]:
    palettes = cfg.load_palettes()
    return [check_preset(name, palettes[name]) for name in cfg.PALETTE_NAMES]


def main(argv=None) -> int:
    results = run()
    print("WCAG contrast check for palette presets (never edited)\n")
    header = f"{'preset':<14}{'a white/primary':>17}{'b text/bg':>12}{'c text/surface':>16}{'d muted/bg':>13}"
    print(header)
    print("-" * len(header))
    failing = []
    for r in results:
        row = f"{r['preset']:<14}"
        for name in ("a_white_on_primary", "b_text_on_bg", "c_text_on_surface", "d_muted_on_bg"):
            c = r["checks"][name]
            mark = "" if c["pass"] else "*"
            row += f"{c['ratio']:>10.2f}{mark:<3}"
        print(row)
        if not r["pass"]:
            failing.append(r["preset"])
    print("\nthresholds: a/b/c 4.5, d 3.0  (* = below threshold)")
    if failing:
        print("FAILING presets: " + ", ".join(failing))
    else:
        print("all presets pass")
    return 0


if __name__ == "__main__":
    sys.exit(main())
