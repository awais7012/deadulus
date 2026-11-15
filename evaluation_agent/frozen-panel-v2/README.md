# Panel freeze v2 — SUPERSEDED

`PANEL-FREEZE.json` (v2, sha256 `ff518ccbfcd27d8b6b866ae2765552e5ab757435992fa937a2f163dfba0a4602`) and
its checksum are preserved here **byte-for-byte**, as the manifest under which the 60-cell panel actually
ran (`agent-system/runs/PANEL-V2/`, results in `STAGE18-PANEL-RESULTS.md`).

**Superseded by v3** after amendment 16 made the browser measurement deterministic: `smoke_v2`'s S2
(landmarks) was timing dependent, so 12 of the 36 stored cells moved by one check when re-measured
(amendment 15). v3 records the settled instrument, its stability proof (two passes, 0 flips) and the
re-score of those 36 cells (`logs/panel-v2-rescored.json`).

Panel v2's evidence is **not edited**: its cells, its analysis and the original per-cell records stay
exactly as they were; v3 adds a re-score beside them and runs only the two template arms.

    shasum -a 256 evaluation_agent/frozen-panel-v2/PANEL-FREEZE.json
    cat evaluation_agent/frozen-panel-v2/PANEL-FREEZE.json.sha256
