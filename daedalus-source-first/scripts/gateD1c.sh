#!/usr/bin/env bash
# Gate D.1c: fair constrained-composition comparison on the corrected harness.
set -uo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)
API="foundation/api"
PY="$ROOT/../.venv/bin/python"
EVID="$ROOT/evidence/gate-d1c"
mkdir -p "$EVID"

echo "== 0. Pre-registration integrity =="
shasum -a 256 -c experiments/gate-d1c/PRE_REGISTRATION.md.sha256

echo "== 1. Harness preflight tests =="
(cd "$API" && node --test test/scaffold.test.mjs)

echo "== 2. MySQL + API build + registry/knowledge =="
(cd foundation/db && docker compose --env-file ../../.env up -d >/dev/null)
for _ in $(seq 1 60); do
  status=$(docker inspect -f '{{.State.Health.Status}}' daedalus-source-first-mysql 2>/dev/null || echo none)
  [ "$status" = healthy ] && break
  sleep 2
done
(cd "$API" && npm run build >/dev/null)
(cd "$API" && node --env-file=../../.env scripts/registry.mjs migrate >/dev/null && node --env-file=../../.env scripts/registry.mjs seed >/dev/null)
(cd "$API" && node --env-file=../../.env scripts/knowledge.mjs migrate >/dev/null && node --env-file=../../.env scripts/knowledge.mjs seed >/dev/null)

echo "== 3. Arm D1c-A (baseline) =="
(cd "$API" && node --env-file=../../.env scripts/gate-d1c.mjs --arm d1c-a --output d1c-a) || echo "D1c-A did not fully pass"

echo "== 4. Arm D1c-B (source-first) =="
(cd "$API" && node --env-file=../../.env scripts/gate-d1c.mjs --arm d1c-b --output d1c-b) || echo "D1c-B did not fully pass"

echo "== 5. Report =="
"$PY" - <<'PY'
import json
from pathlib import Path
root = Path.cwd()
arms = {}
for name in ("d1c-a", "d1c-b"):
    p = root / "evidence/gate-d1c" / name / "summary.json"
    arms[name] = json.loads(p.read_text()) if p.is_file() else {"error": "missing"}
(root / "evidence/gate-d1c" / "report.json").write_text(json.dumps({"gate": "D1c", "arms": arms}, indent=2) + "\n")
for name, a in arms.items():
    if "error" in a:
        print(f"{name}: {a['error']}"); continue
    fa, fin = a["firstAttempt"] or {}, a["final"]
    print(f"{name}: first(build={fa.get('build')},accepted={fa.get('accepted')},coverage={fa.get('coverage')}) "
          f"final(build={fin.get('build')},accepted={fin.get('accepted')},calls={a['modelCalls']},tokens={a['outputTokens']},repairs={a['repairsUsed']})")
PY
echo "== Gate D.1c complete =="
