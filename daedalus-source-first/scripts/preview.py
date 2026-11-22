#!/usr/bin/env python3
"""Start MySQL + the API serving the built reference app, and open it in the browser."""
import os
import subprocess
import sys
import time
import urllib.request
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
API = ROOT / "foundation" / "api"
WEB_DIST = ROOT / "foundation" / "web" / "dist"
DB = ROOT / "foundation" / "db"
DB_NAME = "daedalus_app_ref"


def load_env(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    for line in path.read_text().splitlines():
        if "=" in line and not line.startswith("#"):
            key, value = line.split("=", 1)
            values[key] = value
    return values


def main() -> int:
    if not (WEB_DIST / "index.html").is_file():
        print("Build the web app first: (cd foundation/web && npm run build)", file=sys.stderr)
        return 2
    env = load_env(ROOT / ".env")
    port = env.get("API_PORT", "4310")

    subprocess.run(["docker", "compose", "--env-file", "../../.env", "up", "-d"], cwd=DB, check=True)
    for _ in range(60):
        status = subprocess.run(
            ["docker", "inspect", "-f", "{{.State.Health.Status}}", "daedalus-source-first-mysql"],
            capture_output=True, text=True,
        ).stdout.strip()
        if status == "healthy":
            break
        time.sleep(2)

    run_env = {**os.environ, **env, "DB_NAME": DB_NAME, "WEB_DIST": str(WEB_DIST)}
    server = subprocess.Popen(["node", "dist/server.js"], cwd=API, env=run_env)
    base = f"http://127.0.0.1:{port}"
    try:
        for _ in range(40):
            try:
                urllib.request.urlopen(base + "/api/health", timeout=1)
                break
            except OSError:
                time.sleep(0.3)
        print(base, flush=True)
        print(f"Administrator sign-in: {env.get('ADMIN_EMAIL')}  (password in {ROOT / '.env'})", flush=True)
        print("Press Ctrl-C to stop.", flush=True)
        webbrowser.open(base)
        return server.wait()
    except KeyboardInterrupt:
        return 0
    finally:
        if server.poll() is None:
            server.terminate()


if __name__ == "__main__":
    raise SystemExit(main())
