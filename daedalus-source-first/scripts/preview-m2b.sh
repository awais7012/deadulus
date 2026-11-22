#!/usr/bin/env bash
# Isolated preview of the preserved M2-B generated website.
#
# Builds a throwaway copy of the web app in generated-projects/m2b-preview (gitignored), drops in
# the *preserved* M2-B artifact and serves it on its own port with its own API. It never touches the
# production tree, the production /restaurant placeholder, or the M2 evidence.
#
#   bash scripts/preview-m2b.sh            # serves on http://127.0.0.1:4413/m2b-preview
#   bash scripts/preview-m2b.sh 5500       # custom web port (API uses port+1)
#
# Ctrl-C stops it.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$ROOT/foundation/web"
API="$ROOT/foundation/api"
ART="$ROOT/evidence/m2/m2b-site/attempt-02/assembled.tsx"
DEST="$ROOT/generated-projects/m2b-preview"
PREVIEW_PORT="${1:-4413}"
# Note: .env also defines API_PORT, so the preview port is held in a differently named variable.
PREVIEW_API_PORT=$PREVIEW_PORT

[ -f "$ART" ] || { echo "Preserved M2-B artifact not found: $ART" >&2; exit 1; }

echo "== preparing isolated copy: $DEST"
rm -rf "$DEST"
mkdir -p "$DEST"
cp -R "$SRC/." "$DEST/"
rm -rf "$DEST/node_modules" "$DEST/dist"
ln -s "$SRC/node_modules" "$DEST/node_modules"

echo "== installing the preserved M2-B artifact (unchanged)"
cp "$ART" "$DEST/src/components/generated/RestaurantGenerated.tsx"

# Add a preview-only route alias so the artifact is reachable at /m2b-preview as well.
python3 - "$DEST/src/App.tsx" <<'PY'
import sys, pathlib
p = pathlib.Path(sys.argv[1]); t = p.read_text()
needle = '<Route path="/restaurant" element={<RestaurantGenerated />} />'
if 'path="/m2b-preview"' not in t:
    t = t.replace(needle, needle + '\n        <Route path="/m2b-preview" element={<RestaurantGenerated />} />')
    p.write_text(t)
print("preview route alias added")
PY

echo "== building the isolated preview"
( cd "$DEST" && ./node_modules/.bin/tsc -p tsconfig.json --noEmit && ./node_modules/.bin/vite build >/dev/null )

echo "== starting preview server on port $PREVIEW_API_PORT"
echo "   M2-B preview:  http://127.0.0.1:$PREVIEW_API_PORT/m2b-preview"
echo "   (same artifact also at /restaurant inside this isolated build; the production tree is untouched)"
( cd "$API" && set -a && . ../../.env && set +a && export API_PORT="$PREVIEW_API_PORT" && export WEB_DIST="$DEST/dist" && exec node dist/server.js )
