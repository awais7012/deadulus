#!/usr/bin/env bash
# Three-condition ablation for the photography-blog request, sequential (each run owns port 4790).
set -u
cd "$(dirname "$0")/.."
REQ='Build a premium photography blog with an editorial homepage, featured stories, topic filtering, responsive article cards, individual article pages, elegant typography, real working navigation, and a polished mobile experience. Use clearly labelled demonstration content.'
: > /tmp/ablation-summary.log
run() { # $1 condition, $2.. flags
  local cond="$1"; shift
  echo "START $cond $(date -u +%H:%M:%S)" >> /tmp/ablation-summary.log
  node scripts/compose-run.mjs --request "$REQ" --slug "ablation-$cond" "$@" > "/tmp/ablation-$cond.log" 2>&1
  echo "END $cond exit=$? $(date -u +%H:%M:%S)" >> /tmp/ablation-summary.log
}
run a --no-source --no-knowledge
run b --source --no-knowledge
run c --source --knowledge
echo "ALL DONE" >> /tmp/ablation-summary.log
