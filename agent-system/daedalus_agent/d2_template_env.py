"""The `D2_TEMPLATE_LITE` project environment: the plain template plus the protected library.

Why this exists: the usage sheet the template arms receive says *"Import them from `@/components/ui` …
the library is protected (do not edit it)"*. Addendum 12 §3 registers those arms' project as "the
Daedalus starter … with the protected library present", so the environment must contain the library and
the `@` alias, and library files must be "restored byte-for-byte" with "every write attempt counted as a
tamper event". This module supplies exactly that, and nothing else: the overlay is built once by
`tools/make_d2_template_overlay.py` (19 files + the base template's own), hashed, and copied per run.

Scope of the overlay: `components/ui` (protected), `components/shared` hooks/layouts/lib (controlled),
`styles` (tokens/themes/globals), the library entry wiring, and the `@` alias. Excluded: the five demo
apps, the starter's own App/pages/data/lab, docs and tests.

The plain arms (`A1`, `D2_KB`, `D2_KB_WEB`) never touch this module: `prepare()` is called only for the
template arms, and `plain_template_manifest()` exists so a test can prove their preparation is unchanged.
"""
from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
OVERLAY_DIR = REPO / "agent-system" / "templates" / "d2-template-lite"
BASE_TEMPLATE = REPO / "runner" / ".cache" / "vite-react"
TEMPLATE_ARMS = ("D2_TEMPLATE_LITE", "D2_KB_TEMPLATE_LITE")

# Writable zones, exactly as addendum 12 §3 registers them ("src/App.jsx, src/data/**,
# src/components/generated/** and its own stylesheet"). The three stylesheet names below are the app's
# own; the library's tokens/themes/globals stay protected, as does everything under components/**.
ALLOWED_FILES = ("src/App.jsx", "src/App.css", "src/index.css", "src/styles/app.css")
ALLOWED_PREFIXES = ("src/data/", "src/components/generated/")
_IGNORE = shutil.ignore_patterns("node_modules", "dist", ".git")


def is_template_arm(arm: str) -> bool:
    return arm in TEMPLATE_ARMS


def overlay_files() -> list[str]:
    """The overlay's own file list (read from the built manifest, so it cannot drift)."""
    manifest = json.loads((OVERLAY_DIR / "OVERLAY-MANIFEST.json").read_text())
    return sorted(manifest["files"])


def overlay_digest() -> str:
    """Combined sha256 of the overlay as built (recorded in the freeze manifest)."""
    manifest = json.loads((OVERLAY_DIR / "OVERLAY-MANIFEST.json").read_text())
    return manifest["combined_sha256"]


def overlay_manifest() -> dict:
    return json.loads((OVERLAY_DIR / "OVERLAY-MANIFEST.json").read_text())


def is_allowed_write(rel: str) -> bool:
    rel = str(rel).lstrip("./")
    return rel in ALLOWED_FILES or rel.startswith(ALLOWED_PREFIXES)


def file_manifest(root: Path) -> dict[str, str]:
    """{relative path: sha256} for every file of a prepared project, excluding node_modules/dist."""
    out: dict[str, str] = {}
    for p in sorted(Path(root).rglob("*")):
        if not p.is_file():
            continue
        rel = p.relative_to(root).as_posix()
        if rel.startswith(("node_modules/", "dist/")) or "/node_modules/" in rel or rel.startswith(".git/"):
            continue
        out[rel] = hashlib.sha256(p.read_bytes()).hexdigest()
    return out


def template_manifest() -> dict[str, str]:
    """The pristine plain template's manifest — what the plain arms must keep preparing."""
    return file_manifest(BASE_TEMPLATE)


def protectable(rel: str) -> bool:
    """True when this path is part of the protected library or the template (not the model's zones)."""
    return not is_allowed_write(rel)


def prepare(project: Path, *, arm: str) -> dict:
    """Prepare `project` for a template arm: base template, then the overlay. Returns a record."""
    if not is_template_arm(arm):
        raise ValueError(f"{arm} is not a template arm; use the plain preparation")
    project = Path(project)
    project.mkdir(parents=True, exist_ok=True)
    # base template first (identical to the plain arms' preparation)
    shutil.copytree(BASE_TEMPLATE, project, dirs_exist_ok=True, ignore=_IGNORE)
    # then the overlay, byte-for-byte
    for rel in overlay_files():
        dst = project / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(OVERLAY_DIR / rel, dst)
    for rel in overlay_manifest()["removed_from_template"]:
        (project / rel).unlink(missing_ok=True)
    return {"arm": arm, "overlay_digest": overlay_digest(), "overlay_files": overlay_files(),
            "removed": overlay_manifest()["removed_from_template"]}


def restore(project: Path, written) -> dict:
    """Undo any write outside the allowed zones; report tamper and extras.

    * **tamper** — a write to a file that belongs to the library or the template. The file is restored
      byte-for-byte from the overlay (or the base template) and the attempt is counted. A run with any
      tamper event is **invalid and scores 0** (addendum 12 §5a).
    * **extra** — a write creating a file outside the allowed zones (not restored: there is nothing to
      restore). Reported, counted, and treated as a discipline violation in the record.
    """
    project = Path(project)
    tamper, extras = [], []
    for rel in written or []:
        rel = str(rel).lstrip("./")
        if is_allowed_write(rel):
            continue
        src = OVERLAY_DIR / rel
        if not src.exists():
            src = BASE_TEMPLATE / rel
        if src.exists():
            dst = project / rel
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, dst)
            tamper.append(rel)
        else:
            extras.append(rel)
    return {"tamper": tamper, "extra_writes": extras,
            "tamper_count": len(tamper), "extra_count": len(extras)}


def prompt_import_paths(prompt: str) -> list[str]:
    """Every import path the model-facing prompt tells the model to use."""
    import re
    specs = re.findall(r"""(?:from\s+|import\s*\()['"]([^'"]+)['"]""", prompt or "")
    return sorted({s for s in specs if s.startswith(("@/", "./", "../"))})


def resolves_in_project(spec: str, project: Path) -> bool:
    """Does this aliased/relative import resolve inside the prepared project?"""
    project = Path(project)
    if spec.startswith("@/"):
        target = project / "src" / spec[2:]
    elif spec.startswith("."):
        target = (project / "src").resolve() / spec   # prompts are written from src's point of view
    else:
        return True
    exts = ("", ".js", ".jsx", ".css", ".json", "/index.js", "/index.jsx")
    return any(Path(str(target) + e).exists() for e in exts)
