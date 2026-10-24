#!/usr/bin/env python3
"""Write-once guard for runner artifacts.

Every function in this module REFUSES to write to a path that already exists.
If the path exists, it either raises FileExistsError (the default) or writes
to a new timestamped sibling path (when fallback=True).

Usage
-----
Replace bare `path.write_text(...)` with `safe_write_text(path, data)`.
Replace `pg.screenshot(path=str(p))` with `safe_screenshot(pg, p)`.
Replace `shutil.copytree(src, dst)` with `safe_copytree(src, dst)`.

The environment variable FORCE_OVERWRITE=1 disables ALL guards (for
intentional re-runs during development). It is never set in CI or batch.
"""

from __future__ import annotations

import json
import os
import shutil
from datetime import datetime, timezone
from pathlib import Path


def _force() -> bool:
    return os.environ.get("FORCE_OVERWRITE", "").strip() == "1"


def _ts_suffix() -> str:
    return datetime.now(timezone.utc).strftime("_%Y%m%dT%H%M%SZ")


def _stamped(path: Path) -> Path:
    """Return ``path`` with a UTC timestamp inserted before the extension."""
    stem = path.stem
    suffix = path.suffix
    return path.with_name(f"{stem}{_ts_suffix()}{suffix}")


class WriteOnceError(FileExistsError):
    """Raised when a write-once guard blocks an overwrite."""
    pass


def safe_write_text(path: Path | str, data: str, *, fallback: bool = False) -> Path:
    """Write *data* to *path*, refusing if *path* already exists.

    Parameters
    ----------
    path : Path or str
        Target file path.
    data : str
        Content to write.
    fallback : bool
        If True, write to a timestamped sibling instead of raising.

    Returns
    -------
    Path
        The path that was actually written.

    Raises
    ------
    WriteOnceError
        If *path* exists and *fallback* is False and FORCE_OVERWRITE is not set.
    """
    path = Path(path)
    if path.exists() and not _force():
        if fallback:
            path = _stamped(path)
        else:
            raise WriteOnceError(
                f"WRITE-ONCE GUARD: refusing to overwrite existing file: {path}\n"
                f"Set FORCE_OVERWRITE=1 to bypass."
            )
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(data)
    return path


def safe_write_json(path: Path | str, obj, *, indent: int = 2,
                    fallback: bool = False) -> Path:
    """JSON-serialise *obj* and write via :func:`safe_write_text`."""
    return safe_write_text(path, json.dumps(obj, indent=indent), fallback=fallback)


def safe_write_bytes(path: Path | str, data: bytes, *,
                     fallback: bool = False) -> Path:
    """Write raw bytes, refusing if path exists (same guard)."""
    path = Path(path)
    if path.exists() and not _force():
        if fallback:
            path = _stamped(path)
        else:
            raise WriteOnceError(
                f"WRITE-ONCE GUARD: refusing to overwrite existing file: {path}\n"
                f"Set FORCE_OVERWRITE=1 to bypass."
            )
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return path


def safe_screenshot(page, path: Path | str, *, full_page: bool = True,
                    fallback: bool = False) -> Path:
    """Playwright screenshot with a write-once guard on *path*.

    Parameters
    ----------
    page : playwright.sync_api.Page
        The Playwright page object.
    path : Path or str
        Target screenshot file path.
    full_page : bool
        Whether to capture full page.
    fallback : bool
        If True, write to a timestamped sibling instead of raising.

    Returns
    -------
    Path
        The path that was actually written.
    """
    path = Path(path)
    if path.exists() and not _force():
        if fallback:
            path = _stamped(path)
        else:
            raise WriteOnceError(
                f"WRITE-ONCE GUARD: refusing to overwrite existing screenshot: {path}\n"
                f"Set FORCE_OVERWRITE=1 to bypass."
            )
    path.parent.mkdir(parents=True, exist_ok=True)
    page.screenshot(path=str(path), full_page=full_page)
    return path


def safe_copytree(src: Path | str, dst: Path | str, *,
                  fallback: bool = False) -> Path:
    """``shutil.copytree`` with a write-once guard on *dst*.

    Parameters
    ----------
    src : Path or str
        Source directory.
    dst : Path or str
        Destination directory (must not exist).
    fallback : bool
        If True, write to a timestamped sibling directory.

    Returns
    -------
    Path
        The path that was actually created.
    """
    dst = Path(dst)
    if dst.exists() and not _force():
        if fallback:
            dst = dst.with_name(f"{dst.name}{_ts_suffix()}")
        else:
            raise WriteOnceError(
                f"WRITE-ONCE GUARD: refusing to overwrite existing directory: {dst}\n"
                f"Set FORCE_OVERWRITE=1 to bypass."
            )
    shutil.copytree(str(src), str(dst))
    return dst


def safe_open(path: Path | str, *, fallback: bool = False):
    """Return a file handle opened for writing, refusing if path exists.

    Use as a context manager::

        with safe_open(path) as fh:
            writer = csv.writer(fh)
            ...
    """
    path = Path(path)
    if path.exists() and not _force():
        if fallback:
            path = _stamped(path)
        else:
            raise WriteOnceError(
                f"WRITE-ONCE GUARD: refusing to overwrite existing file: {path}\n"
                f"Set FORCE_OVERWRITE=1 to bypass."
            )
    path.parent.mkdir(parents=True, exist_ok=True)
    return open(path, "w", newline="")
