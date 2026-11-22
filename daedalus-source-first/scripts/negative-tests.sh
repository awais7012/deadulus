#!/usr/bin/env bash
# Prove the guards fail closed: tampering with a frozen primitive, and an invalid import.
set -euo pipefail
cd "$(dirname "$0")/.."
WEB="foundation/web"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

echo "-- negative 1: protected-component modification must be rejected"
python3 "$WEB/tools/verify_protection.py" --self-test

echo "-- negative 2: an invalid @/ import must be rejected"
cp -R "$WEB/src" "$TMP/src"
printf '\nimport { Nope } from "@/components/ui/does-not-exist";\n' >> "$TMP/src/App.tsx"
if node "$WEB/tools/check_imports.mjs" --root "$TMP" >/dev/null 2>&1; then
  echo "FAIL: invalid import was not rejected"
  exit 1
fi
echo "PASS: invalid import rejected"

echo "-- negative 3: an API failure is reported with its real status + message"
python3 - <<'PY'
import json, os, subprocess, sys, urllib.error, urllib.request
from pathlib import Path

root = Path.cwd()
env = dict(os.environ)
for line in (root / ".env").read_text().splitlines():
    if "=" in line and not line.startswith("#"):
        k, v = line.split("=", 1)
        env[k] = v
env |= {"NODE_ENV": "test", "DB_NAME": "daedalus_app_test", "API_PORT": "4322", "WEB_DIST": str(root / "foundation/web/dist")}

subprocess.run(["node", str(root / "foundation/api/scripts/reset-db.mjs")], cwd=root / "foundation/api", env=env, check=True, capture_output=True)
server = subprocess.Popen(["node", "dist/server.js"], cwd=root / "foundation/api", env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    import time
    for _ in range(40):
        try:
            urllib.request.urlopen("http://127.0.0.1:4322/api/health", timeout=1)
            break
        except OSError:
            time.sleep(0.3)
    request = urllib.request.Request(
        "http://127.0.0.1:4322/api/manage",
        data=json.dumps({"title": "x", "description": "y", "category": "z"}).encode(),
        headers={"content-type": "application/json", "x-site-request": "1"},
        method="POST",
    )
    try:
        urllib.request.urlopen(request, timeout=3)
        print("FAIL: unauthorized write was accepted", file=sys.stderr)
        sys.exit(1)
    except urllib.error.HTTPError as error:
        body = json.loads(error.read())
        ok = error.code == 401 and isinstance(body.get("error"), str) and body["error"]
        print(("PASS: " if ok else "FAIL: ") + f"API reported {error.code} {body}")
        sys.exit(0 if ok else 1)
finally:
    server.terminate()
    server.wait(timeout=10)
PY
