"""F4 — imports: fix a path that cannot resolve, or an import style that cannot bind.

Two mechanical failures, nothing more:

  * the relative target does not exist, and **exactly one** project file shares its basename
    (case- and extension-insensitive) — then the path is pointing at the right idea in the wrong
    place and is rewritten to that file;
  * the target exists and has **exactly one** export, but the import style disagrees with it
    (`import { X } from './y'` when `y` only has a default export, or `import X from './y'` when `y`
    only exports `Foo`) — the style is rewritten to match.

Anything else is **left alone** and reported as `unresolved_import`: this fixer never invents a file,
never guesses between two candidates, and never rewrites a path it cannot resolve.
"""

from __future__ import annotations

import posixpath
import re
from pathlib import Path

FIXER = "F4_imports"

_SRC_EXTS = (".js", ".jsx", ".ts", ".tsx", ".mjs", ".css")
_JS_EXTS = (".js", ".jsx", ".ts", ".tsx", ".mjs")

_IMPORT_RE = re.compile(
    r"""(?P<whole>import\s+(?P<clause>[^'";]*?)\s*from\s*(?P<q>['"])(?P<spec>[^'"]+)(?P=q))""")
_SIDE_RE = re.compile(r"""import\s+(?P<q>['"])(?P<spec>[^'"]+)(?P=q)""")
_DEFAULT_RE = re.compile(r"""^\s*(?:([A-Za-z_$][\w$]*)\s*,?\s*)?(?:\{([^}]*)\})?\s*$""")
_EXPORT_NAMED_RE = re.compile(
    r"^\s*export\s+(?:const|let|var|function|class|async\s+function)\s+([A-Za-z_$][\w$]*)", re.M)
_EXPORT_LIST_RE = re.compile(r"^\s*export\s*\{([^}]*)\}", re.M)
_EXPORT_DEFAULT_RE = re.compile(r"^\s*export\s+default\b", re.M)
_EXPORT_DEFAULT_NAMED_RE = re.compile(r"^\s*export\s+default\s+(?:function|class)\s+([A-Za-z_$][\w$]*)", re.M)


def target_exports(text: str) -> dict:
    """{'default': bool, 'named': [names]} for a module's source text."""
    named = set(_EXPORT_NAMED_RE.findall(text))
    for m in _EXPORT_LIST_RE.finditer(text):
        for raw in m.group(1).split(","):
            name = raw.strip().split(" as ")[-1].strip()
            if name:
                named.add(name)
    default = bool(_EXPORT_DEFAULT_RE.search(text)) or bool(_EXPORT_DEFAULT_NAMED_RE.search(text)) \
        or bool(re.search(r"^\s*export\s*\{[^}]*\bdefault\b", text, re.M))
    return {"default": default, "named": sorted(named)}


def _candidates(importer: str, spec: str) -> list[str]:
    base = posixpath.normpath(posixpath.join(posixpath.dirname(importer), spec))
    out = [base]
    if not posixpath.splitext(base)[1]:
        out += [base + e for e in _SRC_EXTS]
        out += [f"{base}/index{e}" for e in _SRC_EXTS]
    return out


def resolve_target(importer: str, spec: str, known: set[str]) -> str | None:
    for cand in _candidates(importer, spec):
        if cand in known:
            return cand
    return None


def _basename_matches(stem: str, known: set[str]) -> list[str]:
    stem = stem.lower()
    hits = []
    for rel in sorted(known):
        p = posixpath.splitext(rel)[0]
        if posixpath.basename(p).lower() == stem and rel.lower().endswith(_SRC_EXTS):
            hits.append(rel)
    return hits


def _rewrite_spec(importer: str, spec: str, new_target: str) -> str:
    """A relative spec from `importer` to `new_target`, keeping the original extension style."""
    rel = posixpath.relpath(new_target, posixpath.dirname(importer) or ".")
    if not rel.startswith("."):
        rel = "./" + rel
    if posixpath.splitext(spec)[1] == "":
        r, e = posixpath.splitext(rel)
        if e in (".js", ".jsx"):
            rel = r                      # importer wrote no extension: keep it that way
    return rel


def fix_imports(files: dict[str, str], project=None) -> tuple[dict[str, str], list[dict]]:
    """Rewrite unresolvable relative paths and mismatched import styles. Pure over `files`."""
    known = set(files)
    out, events = dict(files), []
    for rel, text in list(files.items()):
        if not rel.lower().endswith(_JS_EXTS) or not text:
            continue
        new_text = text
        for m in list(_IMPORT_RE.finditer(text)):
            spec = m.group("spec")
            if not spec.startswith("."):
                continue
            clause = m.group("clause")
            conflict = _DEFAULT_RE.match(clause)
            imported_default = (conflict.group(1) or "").strip() if conflict else ""
            imported_named = [n.strip().split(" as ")[-1].strip()
                              for n in (conflict.group(2) or "").split(",") if n.strip()] \
                if conflict else []
            target = resolve_target(rel, spec, known)
            if target is None:
                hits = _basename_matches(posixpath.splitext(posixpath.basename(spec))[0], known)
                if len(hits) == 1:
                    new_spec = _rewrite_spec(rel, spec, hits[0])
                    new_text = new_text.replace(m.group("whole"),
                                                m.group("whole").replace(spec, new_spec))
                    events.append({"fixer": FIXER, "file": rel, "spec": spec, "new_spec": new_spec,
                                   "summary": f"rewrote unresolvable path {spec!r} -> {new_spec!r} "
                                              f"(unique basename match {hits[0]})",
                                   "kind": "path"})
                else:
                    events.append({"fixer": FIXER, "file": rel, "spec": spec, "kind": "unresolved",
                                   "summary": f"unresolved import {spec!r} "
                                              f"({len(hits)} basename candidates) — left alone"})
                continue
            if not target.lower().endswith(_JS_EXTS):
                continue
            exp = target_exports(files.get(target, ""))
            single = (len(exp["named"]) + (1 if exp["default"] else 0)) == 1
            if not single:
                continue
            whole = m.group("whole")
            # rewrite a named->default import only when NOTHING would be dropped: with more than
            # one name we cannot know what the default means, and silently dropping the others
            # would turn a build error into a runtime ReferenceError.
            if exp["default"] and len(imported_named) == 1 and not imported_default:
                name = imported_named[0]
                new_whole = whole.replace(f"{{{' '.join(imported_named)}}}", "")
                new_whole = re.sub(r"\{\s*[^}]*\s*\}", "", new_whole)
                new_whole = new_whole.replace("import", f"import {name}", 1)
                new_whole = re.sub(r"\s+from", " from", new_whole)
                new_text = new_text.replace(whole, new_whole)
                events.append({"fixer": FIXER, "file": rel, "spec": spec, "kind": "style",
                               "summary": f"{target} has only a default export: "
                                          f"rewrote named import to `import {name} from {spec!r}`"})
            elif exp["named"] and imported_default and not imported_named:
                name = exp["named"][0]
                new_whole = whole.replace(f"import {imported_default}", f"import {{ {name} }}", 1)
                new_text = new_text.replace(whole, new_whole)
                events.append({"fixer": FIXER, "file": rel, "spec": spec, "kind": "style",
                               "summary": f"{target} has only the named export {name!r}: "
                                          f"rewrote default import to side-style named import"})
        if new_text != text:
            out[rel] = new_text
    return out, events


def unresolved(files: dict[str, str]) -> list[dict]:
    """Every relative import that still cannot resolve (for the report)."""
    known = set(files)
    found = []
    for rel, text in files.items():
        if not rel.lower().endswith(_JS_EXTS):
            continue
        for spec in _IMPORT_RE.findall(text):
            if spec[2].startswith(".") and resolve_target(rel, spec[2], known) is None:
                found.append({"file": rel, "spec": spec[2]})
    return found


def is_fixture_path(p: Path) -> bool:      # small helper kept out of the fixer logic
    return "/fixtures/" in str(p)
