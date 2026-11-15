#!/usr/bin/env python3
"""Build the `D2_TEMPLATE_LITE` project overlay: the plain template plus the protected library.

The corrective action for the panel's template arms requires their project to *contain* the library
their usage sheet tells them to import (addendum 12 §3: "the project is the Daedalus starter ... with the
protected library present ... library files are restored byte-for-byte and every write attempt is counted
as a tamper event").

This script materialises that environment once, deterministically, into
`agent-system/templates/d2-template-lite/` as a **complete project directory**, so:

* a run copies it (byte-for-byte) instead of assembling it at run time, and the copy can be hashed;
* the same directory can be handed to the template gate, so an unchanged starter page fails it;
* the overlay's file list and digest can be frozen in the manifest.

Scope, exactly as approved: `components/ui` (protected), `components/shared` hooks/layouts/lib
(controlled), `styles` (tokens/themes/globals), the library's one dependency-free entry wiring, and the
`@` alias. Excluded: the five demo apps, the starter's own App/pages, `data/`, `lab/`, docs, tests
(`shared/lib.test.js` imports `node:test`, which the harness's forbidden-import rule rejects anyway), and
anything that would need a package the runner's `node_modules` does not already have.

  python3 agent-system/tools/make_d2_template_overlay.py [--check]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
BASE_TEMPLATE = REPO / "runner" / ".cache" / "vite-react"
STARTER = REPO / "daedalus-starter"
OVERLAY = REPO / "agent-system" / "templates" / "d2-template-lite"

# Copied from the starter, in this order. `shared/lib.test.js` is deliberately absent (tests, and it
# imports node:test). The starter's own App/pages/demos/lab/data are deliberately absent.
LIBRARY_FILES = [
    "src/components/ui/index.js",
    "src/components/ui/actions.jsx",
    "src/components/ui/charts.jsx",
    "src/components/ui/commerce.jsx",
    "src/components/ui/data.jsx",
    "src/components/ui/feedback.jsx",
    "src/components/ui/forms.jsx",
    "src/components/ui/icons.jsx",
    "src/components/ui/layout.jsx",
    "src/components/ui/navigation.jsx",
    "src/components/shared/hooks.jsx",
    "src/components/shared/layouts.jsx",
    "src/components/shared/lib.js",
    "src/styles/tokens.css",
    "src/styles/themes.css",
    "src/styles/globals.css",
]

# Files the overlay authors itself (not copied from the starter).
VITE_CONFIG = """import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'

// D2_TEMPLATE_LITE project: the plain template plus the protected library.
// The `@` alias is part of the published component contract (`@/components/ui/...`), so the usage
// sheet, the component manifest and the model's imports all agree.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
"""

MAIN_JSX = """import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { ToastProvider } from '@/components/shared/hooks.jsx'
import { ErrorBoundary } from '@/components/ui/feedback.jsx'
import './styles/globals.css'

// Mount order matters: the toast region must exist before any page can push a notification, and the
// outermost error boundary is the last line of defence for a render failure in a generated page.
const root = createRoot(document.getElementById('root'))

root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <ToastProvider timeout={5000}>
        <App />
      </ToastProvider>
    </ErrorBoundary>
  </React.StrictMode>,
)
"""

# The neutral placeholder. It must NOT be a real page: the template gate fails a project whose
# src/App.jsx is byte-identical to this one, which is what makes "the model actually wrote the app"
# checkable. It therefore imports the library only to prove the alias resolves at build time.
PLACEHOLDER_APP = """// Neutral placeholder page. Replace this file with the task's application.
//
// This page exists so the prepared project builds before anything is written, and so the harness can
// detect a run that returned the starter unchanged: a project whose src/App.jsx equals this file fails
// the template gate.
import { Container, Stack } from '@/components/ui/layout.jsx'
import { Card } from '@/components/ui/data.jsx'
import { Button } from '@/components/ui/actions.jsx'

export default function App() {
  return (
    <Container>
      <Stack gap={4}>
        <Card>
          <h1>Daedalus starter page</h1>
          <p>Replace src/App.jsx with the application the task asks for.</p>
          <Button variant="primary">Placeholder action</Button>
        </Card>
      </Stack>
    </Container>
  )
}
"""

AUTHORED = {
    "vite.config.js": VITE_CONFIG,
    "src/main.jsx": MAIN_JSX,
    "src/App.jsx": PLACEHOLDER_APP,
}
# Files the overlay deletes from the plain template (the entry no longer imports them).
REMOVED_FROM_TEMPLATE = ["src/index.css", "src/App.css"]


def _bare_imports(path: Path) -> set[str]:
    text = path.read_text(errors="replace")
    specs = re.findall(r"""(?:from\s+|import\s*\()['"]([^'"]+)['"]""", text)
    return {s for s in specs if not s.startswith((".", "/", "#", "@/"))}


def _file_list() -> list[str]:
    return sorted(LIBRARY_FILES + list(AUTHORED))


def digest(root: Path | None = None) -> str:
    """Combined sha256 over (relative path, bytes) of every overlay file, in sorted order."""
    root = Path(root or OVERLAY)
    h = hashlib.sha256()
    for rel in _file_list():
        h.update(rel.encode())
        h.update(b"\0")
        h.update((root / rel).read_bytes())
        h.update(b"\0")
    return h.hexdigest()


def build(verbose: bool = True, target: Path | None = None) -> dict:
    root = Path(target or OVERLAY)
    if root.exists():
        shutil.rmtree(root)
    # 1. the plain template, so the overlay is a complete project (excluding node_modules/dist/.git)
    shutil.copytree(BASE_TEMPLATE, root,
                    ignore=shutil.ignore_patterns("node_modules", "dist", ".git"))
    # 2. drop the template files the new entry no longer uses
    for rel in REMOVED_FROM_TEMPLATE:
        (root / rel).unlink(missing_ok=True)
    # 3. the library and the styles
    for rel in LIBRARY_FILES:
        src, dst = STARTER / rel, root / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)
    # 4. the entry wiring, the alias and the placeholder page
    for rel, text in AUTHORED.items():
        dst = root / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_text(text)

    # ---- verification, in the builder so a bad overlay cannot be frozen --------------------------
    problems = []
    for rel in LIBRARY_FILES:
        if not (root / rel).exists():
            problems.append(f"missing {rel}")
    for rel in REMOVED_FROM_TEMPLATE:
        if (root / rel).exists():
            problems.append(f"{rel} should have been removed")
    # no bare import outside react/react-dom anywhere in the overlay's src
    allowed_bare = {"react", "react-dom", "react-dom/client", "react/jsx-runtime"}
    for p in sorted((OVERLAY / "src").rglob("*")):
        if p.is_file() and p.suffix in (".js", ".jsx"):
            bad = _bare_imports(p) - allowed_bare
            if bad:
                problems.append(f"{p.relative_to(root)} imports {sorted(bad)}")
    # the alias must be configured and the placeholder must use it
    if "'@'" not in (root / "vite.config.js").read_text():
        problems.append("vite.config.js has no '@' alias")
    if "@/components/ui" not in (root / "src" / "App.jsx").read_text():
        problems.append("the placeholder App does not import from the library")
    # every relative/aliased import in the overlay must resolve inside it
    for p in sorted((root / "src").rglob("*")):
        if p.is_file() and p.suffix in (".js", ".jsx"):
            text = p.read_text(errors="replace")
            for spec in re.findall(r"""(?:from\s+|import\s*\()['"]([^'"]+)['"]""", text):
                if spec.startswith("@/"):
                    target = root / "src" / spec[2:]
                elif spec.startswith("."):
                    target = (p.parent / spec).resolve()
                else:
                    continue
                if not any(Path(str(target) + ext).exists()
                           for ext in ("", ".js", ".jsx", ".css", "/index.js", "/index.jsx")):
                    problems.append(f"unresolved import {spec!r} in {p.relative_to(root)}")
    if problems:
        raise SystemExit("overlay build failed:\n  " + "\n  ".join(problems))

    manifest = {"files": {rel: hashlib.sha256((root / rel).read_bytes()).hexdigest()
                          for rel in _file_list()},
                "removed_from_template": REMOVED_FROM_TEMPLATE,
                "combined_sha256": digest(root),
                "base_template": str(BASE_TEMPLATE.relative_to(REPO)),
                "source": str(STARTER.relative_to(REPO))}
    (root / "OVERLAY-MANIFEST.json").write_text(json.dumps(manifest, indent=2) + "\n")
    if verbose:
        print(f"overlay -> {root.relative_to(REPO)}")
        print(f"  files: {len(_file_list())} (+ the base template's own files)")
        print(f"  removed from template: {', '.join(REMOVED_FROM_TEMPLATE)}")
        print(f"  combined sha256: {manifest['combined_sha256']}")
        for rel in _file_list():
            print(f"    {manifest['files'][rel][:12]}  {rel}")
    return manifest


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="rebuild into a temp dir and compare")
    args = ap.parse_args()
    if args.check:
        if not OVERLAY.exists():
            print("overlay missing; run without --check")
            return 1
        recorded = json.loads((OVERLAY / "OVERLAY-MANIFEST.json").read_text())["combined_sha256"]
        tmp = OVERLAY.parent / ".overlay-check"
        try:
            built = build(verbose=False, target=tmp)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
        ok = built["combined_sha256"] == recorded
        print(f"overlay reproducible: {ok} ({recorded[:12]} vs {built['combined_sha256'][:12]})")
        return 0 if ok else 1
    build()
    return 0


if __name__ == "__main__":
    sys.exit(main())
