#!/usr/bin/env bash
# One command to run every Gate B check: MySQL, API tests, web build, integrity, browser.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)
PY="$ROOT/../.venv/bin/python"
COMPOSE="docker compose --env-file ../../.env"

echo "== 1. MySQL 8.4 container =="
(cd foundation/db && $COMPOSE up -d >/dev/null)
for _ in $(seq 1 60); do
  status=$(docker inspect -f '{{.State.Health.Status}}' daedalus-source-first-mysql 2>/dev/null || echo none)
  [ "$status" = healthy ] && break
  sleep 2
done
[ "$status" = healthy ] && echo "MySQL healthy"

echo "== 2. API dependencies, build, tests =="
(cd foundation/api && { [ -d node_modules ] || npm ci --no-audit --no-fund; } && npm test)

echo "== 3. Web dependencies, build, lint =="
(cd foundation/web && { [ -d node_modules ] || npm ci --no-audit --no-fund; } && npm run build && npm run lint)

echo "== 4. Frozen-primitive integrity and import resolution =="
(cd foundation/web \
  && python3 tools/generate_manifest.py --check \
  && python3 tools/verify_protection.py \
  && node tools/check_imports.mjs)

echo "== 5. Negative tests (must fail closed) =="
bash scripts/negative-tests.sh

echo "== 6. Browser + MySQL end-to-end verification =="
"$PY" scripts/verify_browser.py --evidence evidence/gate-b

echo "== 7. Evidence summary =="
"$PY" - <<'PY'
import json, platform, subprocess
from datetime import datetime, timezone
from pathlib import Path

root = Path.cwd()
protected = json.loads((root / "foundation/web/PROTECTED-FILES.json").read_text())
browser = json.loads((root / "evidence/gate-b/browser-report.json").read_text())
mysql = subprocess.run(
    ["docker", "exec", "daedalus-source-first-mysql", "mysql", "-N", "--version"],
    capture_output=True, text=True).stdout.strip()
summary = {
    "gate": "B",
    "timestamp": datetime.now(timezone.utc).isoformat(),
    "mysql": mysql,
    "node": subprocess.run(["node", "-v"], capture_output=True, text=True).stdout.strip(),
    "python": platform.python_version(),
    "frozen_primitives": len(protected["files"]),
    "foundation_version": protected["version"],
    "browser_checks": browser["checks"],
    "browser_passed": sum(1 for c in browser["checks"] if c["passed"]),
    "browser_total": len(browser["checks"]),
    "uncaught_errors": browser["errors"],
}
(root / "evidence/gate-b/summary.json").write_text(json.dumps(summary, indent=2) + "\n")
print(f"summary written: {summary['browser_passed']}/{summary['browser_total']} browser checks, {len(protected['files'])} frozen primitives")
PY

echo "== Gate B PASSED =="
