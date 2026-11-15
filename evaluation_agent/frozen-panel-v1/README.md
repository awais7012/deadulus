# Panel freeze v1 — SUPERSEDED

This directory preserves `PANEL-FREEZE.json` (v1) and its checksum **byte-for-byte**, as the record of
the design frozen before execution.

**Superseded by panel-freeze v2** after execution was aborted at cell 6: the two template arms'
projects did not contain the component library their usage sheet instructed them to import, so both
failed at `failure_stage=build` for a configuration reason (`STAGE18-PANEL-RESULTS.md` §3,
`docs/EXPERIMENT_FREEZE_AUDIT.md` §8, `docs/TEMPLATE_ARM_ENVIRONMENT_CORRECTION_AUDIT.md`).

Panel v1's run evidence is preserved under `agent-system/runs/` (4 completed cells plus
`*.crashed-infra-1`, `*.config-invalid-1` and `*.interrupted-1` directories) and is **not** used in any
analysis. Verify this directory with:

    shasum -a 256 evaluation_agent/frozen-panel-v1/PANEL-FREEZE.json
    cat evaluation_agent/frozen-panel-v1/PANEL-FREEZE.json.sha256
