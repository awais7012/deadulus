#!/usr/bin/env bash
# Rebuild the prompt-driven shop and re-copy the images the fixture references (vite build empties dist).
set -eu
cd "$(dirname "$0")/.."
/Users/apple/coding/fyp-research/langchain-baseline/.venv/bin/python - <<'PY'
import json, shutil, subprocess, pathlib
ROOT = pathlib.Path.cwd(); src = pathlib.Path("/tmp/shop-from-prompt")
print(subprocess.run([str(ROOT/"foundation/web/node_modules/.bin/vite"), "build"], cwd=str(src),
                     capture_output=True, text=True).stdout.strip()[-200:])
fx = (src/"src/lib/shop/fixture.ts").read_text()
lib = {a["id"]: a for a in json.loads((ROOT/"assets/library/index.json").read_text())["assets"]}
media = src/"dist/media/library"; media.mkdir(parents=True, exist_ok=True)
n = 0
for aid in sorted(set(lib)):
    if f'"{aid}"' in fx:
        shutil.copyfile(ROOT/lib[aid]["card"], media/(aid + ".webp")); n += 1
print(f"assets re-copied: {n}")
PY
