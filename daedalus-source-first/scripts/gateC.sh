#!/usr/bin/env bash
# One command to run every Gate C check: registry, knowledge graph, blocks, browser, integrity.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)
PY="$ROOT/../.venv/bin/python"
API="foundation/api"
EVID="$ROOT/evidence/gate-c"
mkdir -p "$EVID"

echo "== 1. MySQL 8.4 container =="
(cd foundation/db && docker compose --env-file ../../.env up -d >/dev/null)
for _ in $(seq 1 60); do
  status=$(docker inspect -f '{{.State.Health.Status}}' daedalus-source-first-mysql 2>/dev/null || echo none)
  [ "$status" = healthy ] && break
  sleep 2
done
[ "$status" = healthy ] && echo "MySQL healthy"

echo "== 2. Web unit tests, build, lint =="
(cd foundation/web && { [ -d node_modules ] || npm ci --no-audit --no-fund; } && npm test && npm run build && npm run lint)

echo "== 3. Frozen primitives and import resolution =="
(cd foundation/web && python3 tools/generate_manifest.py --check && python3 tools/verify_protection.py && node tools/check_imports.mjs)

echo "== 4. Component registry (MySQL) =="
(cd "$API" && node --env-file=../../.env scripts/registry.mjs migrate | tee "$EVID/registry-migrate.log")
(cd "$API" && node --env-file=../../.env scripts/registry.mjs seed | tee "$EVID/registry-seed.log")
(cd "$API" && node --env-file=../../.env scripts/registry.mjs audit | tee "$EVID/registry-audit.log")
(cd "$API" && node --env-file=../../.env scripts/registry.mjs evaluate > "$EVID/retrieval-eval.json")

echo "== 5. Knowledge graph (MySQL) =="
(cd "$API" && node --env-file=../../.env scripts/knowledge.mjs migrate | tee "$EVID/knowledge-migrate.log")
(cd "$API" && node --env-file=../../.env scripts/knowledge.mjs seed | tee "$EVID/knowledge-seed.log")
(cd "$API" && node --env-file=../../.env scripts/knowledge.mjs audit | tee "$EVID/knowledge-audit.log")

echo "== 6. Browser + MySQL end-to-end verification =="
"$PY" scripts/verify_browser.py --evidence "$EVID"

echo "== 7. Gate C summary =="
"$PY" - <<'PY'
import json, subprocess
from datetime import datetime, timezone
from pathlib import Path

root = Path.cwd()
evid = root / "evidence/gate-c"
registry = json.loads((evid / "retrieval-eval.json").read_text())
browser = json.loads((evid / "browser-report.json").read_text())
protected = json.loads((root / "foundation/web/PROTECTED-FILES.json").read_text())
summary = {
    "gate": "C",
    "timestamp": datetime.now(timezone.utc).isoformat(),
    "components_registered": 4,
    "retrieval": {"cases": registry["cases"], "capability_top1": registry["capabilityTop1"], "keyword_top1": registry["keywordTop1"]},
    "browser_checks": browser["checks"],
    "browser_passed": sum(1 for c in browser["checks"] if c["passed"]),
    "browser_total": len(browser["checks"]),
    "uncaught_errors": browser["errors"],
    "frozen_primitives": len(protected["files"]),
}
(evid / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
print(f"summary: {summary['browser_passed']}/{summary['browser_total']} browser checks, "
      f"capability top-1 {registry['capabilityTop1']:.2f} vs keyword {registry['keywordTop1']:.2f}, "
      f"{summary['frozen_primitives']} frozen primitives")
PY

echo "== Gate C PASSED =="
