#!/usr/bin/env bash
# Gate D.1: run both constrained-composition arms and report. Verifies the frozen pre-registration.
set -uo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)
API="foundation/api"
PY="$ROOT/../.venv/bin/python"
EVID="$ROOT/evidence/gate-d1"
mkdir -p "$EVID"

echo "== 0. Pre-registration integrity =="
shasum -a 256 -c experiments/gate-d1/PRE_REGISTRATION.md.sha256

echo "== 1. MySQL + API build + registry/knowledge =="
(cd foundation/db && docker compose --env-file ../../.env up -d >/dev/null)
for _ in $(seq 1 60); do
  status=$(docker inspect -f '{{.State.Health.Status}}' daedalus-source-first-mysql 2>/dev/null || echo none)
  [ "$status" = healthy ] && break
  sleep 2
done
(cd "$API" && npm run build >/dev/null)
(cd "$API" && node --env-file=../../.env scripts/registry.mjs migrate >/dev/null && node --env-file=../../.env scripts/registry.mjs seed >/dev/null)
(cd "$API" && node --env-file=../../.env scripts/knowledge.mjs migrate >/dev/null && node --env-file=../../.env scripts/knowledge.mjs seed >/dev/null)

echo "== 2. Arm D1-A (constrained baseline) =="
(cd "$API" && node --env-file=../../.env scripts/gate-d1.mjs --arm d1-a --output d1-a) || echo "D1-A did not fully pass"

echo "== 3. Arm D1-B (constrained source-first) =="
(cd "$API" && node --env-file=../../.env scripts/gate-d1.mjs --arm d1-b --output d1-b) || echo "D1-B did not fully pass"

echo "== 4. Report =="
"$PY" - <<'PY'
import json
from pathlib import Path
root = Path.cwd()
arms = {}
for name in ("d1-a", "d1-b"):
    p = root / "evidence/gate-d1" / name / "summary.json"
    arms[name] = json.loads(p.read_text()) if p.is_file() else {"error": "missing"}
(root / "evidence/gate-d1" / "report.json").write_text(json.dumps({"gate": "D1", "arms": arms}, indent=2) + "\n")
for name, a in arms.items():
    if "error" in a:
        print(f"{name}: {a['error']}"); continue
    fa, fin = a["firstAttempt"] or {}, a["final"]
    print(f"{name}: firstAttempt(build={fa.get('build')},accepted={fa.get('accepted')},coverage={fa.get('coverage')}) "
          f"final(build={fin.get('build')},accepted={fin.get('accepted')},coverage={fin.get('coverage')},calls={a['modelCalls']},tokens={a['outputTokens']})")
PY
echo "== Gate D.1 complete =="
