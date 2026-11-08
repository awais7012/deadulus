"""Fresh project per run from the pristine Vite React template, plus snapshots.

Reuses runner/check.py's prepare_react_project (copytree excluding node_modules /
dist / .git) and its `_run` for `npm install`. Snapshots store a hash tree + a copy
of src/ after every successful check, so the controller can roll back.
"""

from __future__ import annotations

import hashlib
import os
import shutil
from pathlib import Path

from .checks import prepare_react_project, run_cmd, INSTALL_TIMEOUT, DEFAULT_TEMPLATE

CACHE_ROOT = Path(__file__).resolve().parent.parent / ".cache"
NM_CACHE = CACHE_ROOT / "vite-nm" / "node_modules"


def ensure_node_modules_cache(template_dir: Path | None = None, npm: str = "npm") -> Path:
    """Install the template's node_modules ONCE into a shared cache and reuse it.

    A fresh `npm install` per run is what the build spec forbids; we install once
    here and symlink the cache into each sandbox.
    """
    template_dir = Path(template_dir or DEFAULT_TEMPLATE)
    if NM_CACHE.exists():
        return NM_CACHE
    NM_CACHE.parent.mkdir(parents=True, exist_ok=True)
    tmp = CACHE_ROOT / "vite-nm-install"
    if tmp.exists():
        shutil.rmtree(tmp)
    prepare_react_project(tmp, template_dir)
    code, out = run_cmd([npm, "install"], tmp, INSTALL_TIMEOUT)
    if code != 0:
        raise RuntimeError(f"npm install for the node_modules cache failed ({code}):\n{out[-2000:]}")
    shutil.move(str(tmp / "node_modules"), str(NM_CACHE))
    shutil.rmtree(tmp, ignore_errors=True)
    return NM_CACHE


class Sandbox:
    def __init__(self, project_dir: Path | str, template_dir: Path | str | None = None,
                 *, npm: str = "npm", run_install: bool = True, tracer=None,
                 node_modules_cache: Path | str | None = None):
        self.project_dir = Path(project_dir)
        self.template_dir = Path(template_dir) if template_dir else DEFAULT_TEMPLATE
        self.npm = npm
        self.run_install = run_install
        self.tracer = tracer
        self.node_modules_cache = Path(node_modules_cache) if node_modules_cache else None
        self.snapshots: list[dict] = []
        self._snap_n = 0
        self._install_log = ""

    # -- creation ---------------------------------------------------------- #
    @property
    def src_dir(self) -> Path:
        return self.project_dir / "src"

    @property
    def dist_dir(self) -> Path:
        return self.project_dir / "dist"

    def create(self) -> "Sandbox":
        self.project_dir.mkdir(parents=True, exist_ok=True)
        prepare_react_project(self.project_dir, self.template_dir)
        nm = self.project_dir / "node_modules"
        if self.node_modules_cache is not None and Path(self.node_modules_cache).exists():
            if nm.exists():
                shutil.rmtree(nm)
            os.symlink(Path(self.node_modules_cache).resolve(), nm)
            self._install_log = f"node_modules symlinked to shared cache {self.node_modules_cache}\n"
        elif self.run_install:
            code, out = run_cmd([self.npm, "install"], self.project_dir, INSTALL_TIMEOUT)
            self._install_log = f"$ npm install\nexit code: {code}\n{out.rstrip()}\n"
            if code != 0:
                raise RuntimeError(f"npm install failed in sandbox ({code}):\n{out[-2000:]}")
        return self

    # -- introspection ----------------------------------------------------- #
    def list_src(self) -> list[dict]:
        out = []
        if not self.src_dir.exists():
            return out
        for p in sorted(self.src_dir.rglob("*")):
            if p.is_file():
                data = p.read_bytes()
                out.append({
                    "path": str(p.relative_to(self.project_dir)),
                    "bytes": len(data),
                    "sha8": hashlib.sha256(data).hexdigest()[:8],
                })
        return out

    def src_tree_hash(self) -> str:
        h = hashlib.sha256()
        if not self.src_dir.exists():
            return h.hexdigest()
        for p in sorted(self.src_dir.rglob("*")):
            if p.is_file():
                h.update(str(p.relative_to(self.src_dir)).encode())
                h.update(b"\0")
                h.update(p.read_bytes())
                h.update(b"\0")
        return h.hexdigest()

    def read_src_file(self, rel: str, start: int = 1, end: int | None = None) -> str:
        p = self.project_dir / rel
        lines = p.read_text(errors="replace").splitlines()
        start = max(1, start)
        end = len(lines) if end is None else min(end, len(lines))
        chunk = lines[start - 1:end]
        return "\n".join(f"{i + start}: {ln}" for i, ln in enumerate(chunk))

    # -- snapshots --------------------------------------------------------- #
    def snapshot(self) -> dict:
        self._snap_n += 1
        tree = self.src_tree_hash()
        snap_id = f"snap-{self._snap_n}-{tree[:8]}"
        dest = self.project_dir.parent / ".snapshots" / snap_id
        if dest.exists():
            shutil.rmtree(dest)
        dest.parent.mkdir(parents=True, exist_ok=True)
        if self.src_dir.exists():
            shutil.copytree(self.src_dir, dest / "src")
        else:
            dest.mkdir(parents=True, exist_ok=True)
        rec = {"id": snap_id, "tree_hash": tree, "path": str(dest)}
        self.snapshots.append(rec)
        return rec

    def last_passing_snapshot(self) -> dict | None:
        return self.snapshots[-1] if self.snapshots else None

    def rollback(self, snapshot_id: str | None = None) -> dict | None:
        rec = None
        if snapshot_id is None:
            rec = self.last_passing_snapshot()
        else:
            rec = next((s for s in self.snapshots if s["id"] == snapshot_id), None)
        if rec is None:
            return None
        src_backup = Path(rec["path"]) / "src"
        if self.src_dir.exists():
            shutil.rmtree(self.src_dir)
        if src_backup.exists():
            shutil.copytree(src_backup, self.src_dir)
        else:
            self.src_dir.mkdir(parents=True, exist_ok=True)
        return rec

    def snapshot_by_id(self, snapshot_id: str) -> dict | None:
        return next((s for s in self.snapshots if s["id"] == snapshot_id), None)
