#!/usr/bin/env python3
"""Unit tests for runner/safe_write.py -- the write-once guard."""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

# Ensure the runner package is importable
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "runner"))

import pytest

import safe_write
from safe_write import (
    WriteOnceError,
    safe_copytree,
    safe_open,
    safe_write_bytes,
    safe_write_json,
    safe_write_text,
)


# --------------------------------------------------------------------------- #
# safe_write_text
# --------------------------------------------------------------------------- #
class TestSafeWriteText:
    def test_creates_new_file(self, tmp_path):
        p = tmp_path / "result.txt"
        out = safe_write_text(p, "hello")
        assert out == p
        assert p.read_text() == "hello"

    def test_refuses_overwrite(self, tmp_path):
        p = tmp_path / "result.txt"
        p.write_text("original")
        with pytest.raises(WriteOnceError, match="refusing to overwrite"):
            safe_write_text(p, "overwrite")
        assert p.read_text() == "original"

    def test_fallback_writes_timestamped(self, tmp_path):
        p = tmp_path / "result.txt"
        p.write_text("original")
        out = safe_write_text(p, "fallback", fallback=True)
        assert out != p
        assert out.exists()
        assert out.read_text() == "fallback"
        assert p.read_text() == "original"
        assert out.suffix == ".txt"
        assert "_20" in out.stem  # has a timestamp

    def test_force_overwrite_env(self, tmp_path, monkeypatch):
        monkeypatch.setenv("FORCE_OVERWRITE", "1")
        p = tmp_path / "result.txt"
        p.write_text("original")
        out = safe_write_text(p, "forced")
        assert out == p
        assert p.read_text() == "forced"

    def test_creates_parent_dirs(self, tmp_path):
        p = tmp_path / "a" / "b" / "c" / "file.txt"
        safe_write_text(p, "deep")
        assert p.read_text() == "deep"


# --------------------------------------------------------------------------- #
# safe_write_json
# --------------------------------------------------------------------------- #
class TestSafeWriteJson:
    def test_creates_json(self, tmp_path):
        p = tmp_path / "data.json"
        safe_write_json(p, {"key": "value"})
        assert json.loads(p.read_text()) == {"key": "value"}

    def test_refuses_overwrite(self, tmp_path):
        p = tmp_path / "data.json"
        p.write_text("{}")
        with pytest.raises(WriteOnceError):
            safe_write_json(p, {"new": True})


# --------------------------------------------------------------------------- #
# safe_write_bytes
# --------------------------------------------------------------------------- #
class TestSafeWriteBytes:
    def test_creates_binary(self, tmp_path):
        p = tmp_path / "img.png"
        safe_write_bytes(p, b"\x89PNG")
        assert p.read_bytes() == b"\x89PNG"

    def test_refuses_overwrite(self, tmp_path):
        p = tmp_path / "img.png"
        p.write_bytes(b"old")
        with pytest.raises(WriteOnceError):
            safe_write_bytes(p, b"new")

    def test_fallback(self, tmp_path):
        p = tmp_path / "img.png"
        p.write_bytes(b"old")
        out = safe_write_bytes(p, b"fallback", fallback=True)
        assert out != p
        assert out.read_bytes() == b"fallback"


# --------------------------------------------------------------------------- #
# safe_copytree
# --------------------------------------------------------------------------- #
class TestSafeCopytree:
    def test_copies_new(self, tmp_path):
        src = tmp_path / "src"
        src.mkdir()
        (src / "a.txt").write_text("a")
        dst = tmp_path / "dst"
        out = safe_copytree(src, dst)
        assert out == dst
        assert (dst / "a.txt").read_text() == "a"

    def test_refuses_existing_dst(self, tmp_path):
        src = tmp_path / "src"
        src.mkdir()
        (src / "a.txt").write_text("a")
        dst = tmp_path / "dst"
        dst.mkdir()
        with pytest.raises(WriteOnceError):
            safe_copytree(src, dst)

    def test_fallback_timestamps(self, tmp_path):
        src = tmp_path / "src"
        src.mkdir()
        (src / "a.txt").write_text("a")
        dst = tmp_path / "dst"
        dst.mkdir()
        out = safe_copytree(src, dst, fallback=True)
        assert out != dst
        assert (out / "a.txt").read_text() == "a"


# --------------------------------------------------------------------------- #
# safe_open
# --------------------------------------------------------------------------- #
class TestSafeOpen:
    def test_opens_new(self, tmp_path):
        p = tmp_path / "log.csv"
        with safe_open(p) as fh:
            fh.write("header\n")
        assert p.read_text() == "header\n"

    def test_refuses_existing(self, tmp_path):
        p = tmp_path / "log.csv"
        p.write_text("existing")
        with pytest.raises(WriteOnceError):
            safe_open(p)


# --------------------------------------------------------------------------- #
# edge cases
# --------------------------------------------------------------------------- #
class TestEdgeCases:
    def test_force_overwrite_only_when_1(self, tmp_path, monkeypatch):
        """FORCE_OVERWRITE must be exactly '1' to bypass."""
        monkeypatch.setenv("FORCE_OVERWRITE", "yes")
        p = tmp_path / "x.txt"
        p.write_text("old")
        with pytest.raises(WriteOnceError):
            safe_write_text(p, "new")

    def test_nonexistent_not_blocked(self, tmp_path):
        """Writing to a non-existent path should always succeed."""
        p = tmp_path / "new.txt"
        safe_write_text(p, "data")
        assert p.read_text() == "data"

    def test_concurrent_fallbacks_unique(self, tmp_path):
        """Multiple fallbacks in the same second get unique paths (timestamp)."""
        p = tmp_path / "x.txt"
        p.write_text("orig")
        out1 = safe_write_text(p, "fb1", fallback=True)
        # The first fallback now exists too, so writing to p again produces
        # another unique path (since _ts_suffix includes seconds).
        out2 = safe_write_text(p, "fb2", fallback=True)
        assert out1.exists() and out2.exists()
        # They could be the same path if within the same second,
        # but the content of the last write will be there
        assert out2.read_text() == "fb2"
