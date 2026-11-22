"""Compile Gate C's existing blocks and examples without modifying their manifests or experiments."""
import argparse
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--write", action="store_true")
args = parser.parse_args()
for folder in sorted((ROOT / "registry/contracts").glob("block.*")):
    slug = folder.name.removeprefix("block.")
    symbol = "".join(word.capitalize() for word in slug.split("-"))
    target = folder / "contract.json"
    result = subprocess.run(["node", str(ROOT / "foundation/web/tools/component-contract.mjs"), slug, slug + ".tsx",
                             symbol, str(folder / "example.tsx"), "--flat"], stdout=subprocess.PIPE, check=True)
    if args.write:
        target.write_bytes(result.stdout)
    elif not target.exists() or result.stdout != target.read_bytes():
        sys.exit("Stale component contract: " + slug)
    print(f"{symbol}: export, props and usage compiled")
