#!/usr/bin/env bash
# Launch the Daedalus Research & Experiment Observatory.
#   bash scripts/research-gallery.sh [port]     (default 4530)
# Serves the repository root so evidence screenshots and preserved dist builds resolve.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PORT="${1:-4530}"
# tolerate a non-numeric argument (e.g. zsh passes a trailing "# comment" as arguments)
case "$PORT" in ""|*[!0-9]*) PORT=4530 ;; esac
# pick the first free port in a short range (a stale server must not block the demo)
for candidate in $(seq "$PORT" $((PORT + 14))); do
  if ! lsof -nP -iTCP:"$candidate" -sTCP:LISTEN >/dev/null 2>&1; then PORT="$candidate"; break; fi
done
echo "DAEDALUS — Research & Experiment Observatory"
echo "  http://127.0.0.1:$PORT/daedalus-source-first/research/observatory/index.html"
echo "  (serves $ROOT; Ctrl-C to stop)"
cd "$ROOT" && exec python3 -m http.server "$PORT" --bind 127.0.0.1
