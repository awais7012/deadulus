#!/usr/bin/env bash
# Launch the Daedalus Research & Experiment Observatory.
#   bash scripts/research-gallery.sh [port]     (default 4530)
# Serves the repository root so evidence screenshots and preserved dist builds resolve.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PORT="${1:-4530}"
# tolerate a non-numeric argument (e.g. zsh passes a trailing "# comment" as arguments)
case "$PORT" in ""|*[!0-9]*) PORT=4530 ;; esac
echo "DAEDALUS — Research & Experiment Observatory"
echo "  http://127.0.0.1:$PORT/daedalus-source-first/research/observatory/index.html"
echo "  (serves $ROOT; Ctrl-C to stop)"
cd "$ROOT" && exec python3 -m http.server "$PORT" --bind 127.0.0.1
