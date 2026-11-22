#!/usr/bin/env bash
# Gate D: run both arms of the first Qwen TSX composition experiment and report.
set -uo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)
API="foundation/api"
PY="$ROOT/../.venv/bin/python"
EVID="$ROOT/evidence/gate-d"
mkdir -p "$EVID"

echo "== 1. MySQL 8.4 + registry + knowledge =="
(cd foundation/db && docker compose --env-file ../../.env up -d >/dev/null)
for _ in $(seq 1 60); do
  status=$(docker inspect -f '{{.State.Health.Status}}' daedalus-source-first-mysql 2>/dev/null || echo none)
  [ "$status" = healthy ] && break
  sleep 2
done
(cd "$API" && npm run build >/dev/null)
(cd "$API" && node --env-file=../../.env scripts/registry.mjs migrate >/dev/null && node --env-file=../../.env scripts/registry.mjs seed >/dev/null)
(cd "$API" && node --env-file=../../.env scripts/knowledge.mjs migrate >/dev/null && node --env-file=../../.env scripts/knowledge.mjs seed >/dev/null)

echo "== 2. Arm A: source-first (verified component catalogue injected) =="
(cd "$API" && node --env-file=../../.env scripts/gate-d.mjs --arm source-first --output restaurant-source-first) || echo "source-first arm did not fully pass"

echo "== 3. Arm B: baseline (no component catalogue) =="
(cd "$API" && node --env-file=../../.env scripts/gate-d.mjs --arm baseline --output restaurant-baseline) || echo "baseline arm did not fully pass"

echo "== 4. Report =="
"$PY" - <<'PY'
import json
from pathlib import Path

root = Path.cwd()
arms = {}
for name in ("restaurant-source-first", "restaurant-baseline"):
    path = root / "evidence/gate-d" / name / "summary.json"
    arms[name] = json.loads(path.read_text()) if path.is_file() else {"error": "missing summary"}

report = {"gate": "D", "arms": arms}
(root / "evidence/gate-d" / "report.json").write_text(json.dumps(report, indent=2) + "\n")
for name, arm in arms.items():
    if "error" in arm:
        print(f"{name}: {arm['error']}")
        continue
    first = arm["firstAttempt"] or {}
    final = arm["final"]
    print(
        f"{name}: retrieved={arm['retrieved']} "
        f"firstAttempt(build={first.get('build')},accepted={first.get('accepted')},coverage={first.get('coverage')}) "
        f"final(build={final.get('build')},accepted={final.get('accepted')},coverage={final.get('coverage')},attempts={arm['attempts']})"
    )
PY
echo "== Gate D complete =="
