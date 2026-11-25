#!/usr/bin/env bash
# Stage 7d batch — the 9 real runs: wordings A,B,C x rungs R0,R2,R1, interleaved by wording.
# Detached (nohup, background), under caffeinate, resumable, write-once, local model only.
# The 45-minute cap is enforced twice: inside the runner (--cap-minutes, writes a TIMEOUT trace) and by a
# portable watchdog here (macOS has no `timeout`), which kills the run and writes a TIMEOUT marker.
set -u
cd "$(dirname "$0")/.." || exit 1
PY=/Users/apple/coding/fyp-research/langchain-baseline/.venv/bin/python
MODEL="qwen2.5-coder:7b"; CAP=45; WATCH=$((CAP*60+120))
ROOT=${LADDER_RESULTS_ROOT:-evidence/ladder-runs-7dfix}
LOG=$ROOT/batch.log
mkdir -p "$ROOT"
echo "=== batch start $(date -u +%FT%TZ) | model=$MODEL | cap=${CAP}m | A:R0,R2,R1 then B then C ===" >> "$LOG"
infra=0
for W in A B C; do
  for R in R0 R2 R1; do
    low=$(echo "$R" | tr 'A-Z' 'a-z')
    dir=$(ls -d "$ROOT/$low-$W-"* 2>/dev/null | head -1)
    if [ -n "$dir" ] && [ -f "$dir/trace.json" ]; then
      echo "skip $R/$W — already finished in $dir (write-once)" >> "$LOG"; continue
    fi
    echo "--- $R/$W start $(date -u +%FT%TZ) ---" >> "$LOG"
    "$PY" scripts/ladder-run.py --rung "$R" --wording "$W" --cap-minutes "$CAP" --results-root "$ROOT" >> "$LOG" 2>&1 &
    pid=$!
    ( sleep "$WATCH"; if kill -0 "$pid" 2>/dev/null; then kill -TERM "$pid" 2>/dev/null; echo "HARDCAP killed $R/$W after ${CAP}m" >> "$LOG"; fi ) &
    wd=$!
    wait "$pid"; rc=$?
    kill "$wd" 2>/dev/null; wait "$wd" 2>/dev/null
    dir=$(ls -d "$ROOT/$low-$W-"* 2>/dev/null | tail -1)
    label="?"
    if [ -n "$dir" ] && [ -f "$dir/trace.json" ]; then
      label=$("$PY" -c "import json;print(json.load(open('$dir/trace.json')).get('label','?'))" 2>/dev/null || echo "?")
    elif [ -n "$dir" ]; then
      printf '{"run":"%s","label":"TIMEOUT","classification":["TIMEOUT"],"note":"killed by the portable 45-minute watchdog before a trace could be written"}\n' "$(basename "$dir")" > "$dir/trace.json"
      label="TIMEOUT"
    fi
    if [ "$rc" -ne 0 ] && [ "$label" = "?" ]; then label="INFRA"; fi
    echo "--- $R/$W end rc=$rc label=$label ---" >> "$LOG"
    if [ "$label" = "INFRA" ]; then infra=$((infra+1)); else infra=0; fi
    if [ "$infra" -ge 2 ]; then echo "STOPPING after 2 consecutive INFRA errors $(date -u +%FT%TZ)" >> "$LOG"; exit 3; fi
  done
done
echo "=== batch end $(date -u +%FT%TZ) ===" >> "$LOG"
