#!/usr/bin/env bash
# Preview the generated dashboard application (controller mount + model presentation module).
#   bash scripts/preview-dashboard.sh        # http://127.0.0.1:4470/generated-dashboard
#   bash scripts/preview-dashboard.sh 5500
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${1:-4470}"
echo "== building the web app"
( cd "$ROOT/foundation/web" && npm run build >/dev/null )
echo "== serving on :$PORT"
echo "   generated dashboard: http://127.0.0.1:$PORT/generated-dashboard"
echo "   reference page:      http://127.0.0.1:$PORT/analytics"
echo "   sneaker hero (live): http://127.0.0.1:$PORT/sneaker"
echo "   sneaker hero (sample content): http://127.0.0.1:$PORT/sneaker?mode=fixture"
( cd "$ROOT/foundation/api" && set -a && . ../../.env && set +a && export WEB_DIST="$ROOT/foundation/web/dist" API_PORT="$PORT" && exec node dist/server.js )
