"""Release reviewed sources and install isolated copies into scaffolded applications."""
import argparse
import fcntl
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
WEB = ROOT / "foundation/web"
REG = ROOT / "registry"
SLUG = re.compile(r"[a-z][a-z0-9]*(?:-[a-z0-9]+)*")
VERSION = re.compile(r"(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)")


def rooted(base, relative):
    name = Path(relative)
    if name.is_absolute() or ".." in name.parts:
        raise ValueError(f"Invalid relative path {relative}")
    target = base / name
    if target.resolve() != target.absolute() or not target.resolve().is_relative_to(base.resolve()):
        raise ValueError(f"Path escapes its source tree: {target}")
    return target


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def inventory(folder):
    if not folder.is_dir() or folder.is_symlink():
        raise ValueError(f"Missing source directory: {folder}")
    result = {}
    for file in sorted(folder.rglob("*")):
        if file.is_symlink() or not (file.is_file() or file.is_dir()):
            raise ValueError(f"Unsupported file type: {file}")
        if file.is_file():
            result[file.relative_to(folder).as_posix()] = digest(file)
    if not result:
        raise ValueError(f"No files in {folder}")
    return result


def emit(path, value):
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")


def install_tree(stage, dest):
    try:
        os.rename(stage, dest)
    except OSError:
        if not dest.is_dir() or dest.is_symlink() or inventory(stage) != inventory(dest):
            raise ValueError(f"Existing files differ at {dest}. Select a new version or project.")
    return dest


def contract(slug, desc, example):
    result = subprocess.run(["node", str(WEB / "tools/component-contract.mjs"), slug,
                             desc["entry"], desc["symbol"], str(example)], check=True, stdout=subprocess.PIPE)
    return json.loads(result.stdout)


def release(slug):
    ident = "block." + slug
    incoming = rooted(REG, "incoming/" + ident)
    original = rooted(incoming, "source")
    sources = inventory(original)
    if not any(name.endswith((".tsx", ".jsx", ".ts", ".js", ".mts", ".mjs")) for name in sources):
        raise ValueError("Documentation or assets only. Supply the installable implementation.")
    desc = json.loads(rooted(incoming, "intake.json").read_text())
    version = desc["version"]
    if not VERSION.fullmatch(version) or not desc["license"].strip() or not desc["attribution"].strip():
        raise ValueError("Review version, license and attribution before release.")
    if desc["permittedUse"] not in {"local-research", "redistributable"}:
        raise ValueError("Usage permission pending review.")
    canonical = rooted(WEB, "src/components/blocks/" + slug)
    adapted = inventory(canonical)
    entry = rooted(canonical, desc["entry"])
    if desc["entry"] not in adapted or desc["sourceEntry"] not in sources:
        raise ValueError("Entry file missing from inventory")
    example = rooted(incoming, "example.tsx")
    api = contract(slug, desc, example)
    dest = rooted(REG, f"releases/{ident}/{version}")
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as temp:
        stage = Path(temp) / "release"
        stage.mkdir()
        shutil.copytree(original, stage / "original")
        shutil.copytree(canonical, stage / "canonical")
        for name in ("README.md", "integration.md", "example.tsx", "intake.json"):
            shutil.copyfile(rooted(incoming, name), stage / name)
        emit(stage / "contract.json", api)
        files = []
        for role, folder in (("source", "original"), ("canonical", "canonical")):
            hashes = inventory(stage / folder)
            if hashes != (sources if role == "source" else adapted):
                raise ValueError("Sources changed while preparing the release")
            files.extend({"role": role, "path": str(dest.relative_to(ROOT) / folder / key), "sha256": sha}
                         for key, sha in hashes.items())
        rel = dest.relative_to(ROOT)
        emit(stage / "manifest.json", {**desc, "id": ident, "status": "pending-verification",
             "sourcePath": str(rel / "original" / desc["sourceEntry"]), "canonicalPath": str(rel / "canonical" / desc["entry"]),
             "runtimePath": str(entry.relative_to(ROOT)), "files": files, "dependencies": api["dependencies"],
             "props": api["signatures"][0]["props"], "contract": str(rel / "contract.json"),
             "recipe": str(rel / "integration.md"), "documentation": str(rel / "README.md"),
             "provenance": {"original": "workspace-owner-supplied", "canonical": "Codex-adapted",
                            "contract": "TypeScript compiler", "instance": "deterministic copy"}})
        emit(stage / "hashes.json", inventory(stage))
        return install_tree(stage, dest)


def verify(slug, version):
    if not VERSION.fullmatch(version):
        raise ValueError("Invalid release version")
    dest = rooted(REG, f"releases/block.{slug}/{version}")
    expected = json.loads((dest / "hashes.json").read_text())
    actual = inventory(dest)
    actual.pop("hashes.json")
    if expected != actual:
        raise ValueError(f"Release inventory mismatch: {dest}")
    return dest


def instance(slug, version, project):
    release_dir = verify(slug, version)
    project = project.absolute()
    if not project.is_relative_to(ROOT / "generated-projects") or not (project / "src").is_dir():
        raise ValueError("Select an existing scaffold web root under generated-projects")
    dest = rooted(project, "src/components/blocks/" + slug)
    # Check the external dependencies against the target's own lock and source.
    api = json.loads((release_dir / "contract.json").read_text())
    lock = json.loads(rooted(project, "package-lock.json").read_text())["packages"]
    for dep in api["dependencies"]:
        if lock.get("node_modules/" + dep["package"], {}).get("version") != dep["version"]:
            raise ValueError("Incompatible project dependency: " + dep["package"])
    prefix = f"src/components/blocks/{slug}/"
    for module, metadata in api["modules"].items():
        if not module.startswith(prefix) and digest(rooted(project, module)) != metadata["sha256"]:
            raise ValueError("Foundation dependency mismatch: " + module)
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as temp:
        stage = Path(temp) / slug
        shutil.copytree(release_dir / "canonical", stage)
        return install_tree(stage, dest)


def receive(slug, source):
    source = (source or (REG / "incoming" / slug)).absolute()
    if source.resolve() != source:
        raise ValueError("Incoming source must be a real directory")
    hashes = inventory(source)
    dest = rooted(REG, "incoming/block." + slug + "/source")
    if dest.is_relative_to(source):
        raise ValueError("Choose the supplied component folder")
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as temp:
        stage = Path(temp) / "source"
        shutil.copytree(source, stage)
        if inventory(stage) != hashes:
            raise ValueError("Source changed during receipt")
        return install_tree(stage, dest)


def review(slug, version, report_path, scope, previous=None):
    folder = verify(slug, version)
    report_path = report_path.resolve()
    report_path.relative_to(ROOT / "evidence")
    report = json.loads(report_path.read_text())
    if report["mode"] not in {"fixture", "live"} or not report.get("checks"):
        raise ValueError("A completed intake browser report is required")
    for name, sha in inventory(folder / "canonical").items():
        runtime = f"foundation/web/src/components/blocks/{slug}/{name}"
        if report["canonicalFiles"].get(runtime) != sha or digest(rooted(ROOT, runtime)) != sha:
            raise ValueError("Browser evidence does not match the canonical source")
    shots = {}
    for width in (375, 768, 1280):
        name = f"{report['mode']}-{slug}-{width}.png"
        if name not in report["screenshots"]:
            raise ValueError("Missing browser screenshot: " + name)
        shots[name] = digest(rooted(report_path.parent, name))
    ident = "block." + slug
    pointer = {"id": ident, "version": version, "acceptanceScope": scope,
               "releaseSha256": digest(folder / "hashes.json"),
               "visualReport": {"path": str(report_path.relative_to(ROOT)), "sha256": digest(report_path)},
               "screenshotHashes": shots}
    dest = rooted(REG, "active/" + ident + ".json")
    dest.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=dest.parent) as temp:
        staged = Path(temp) / "pointer"
        emit(staged, pointer)
        lock = os.open(dest.parent, os.O_RDONLY)
        try:
            fcntl.flock(lock, fcntl.LOCK_EX)
            if dest.exists() and json.loads(dest.read_text()) != pointer:
                if previous != digest(dest):
                    raise ValueError("The active review changed. Supply --previous with its current SHA-256 to promote a replacement.")
                os.replace(staged, dest)
            elif not dest.exists():
                os.link(staged, dest)
        finally:
            os.close(lock)
    return dest


def brief(slug, version, project):
    release_dir = verify(slug, version)
    result = subprocess.run(["node", str(ROOT / "foundation/api/scripts/registry.mjs"), "catalogue", "block." + slug],
                            capture_output=True, text=True, check=True)
    entries = json.loads(result.stdout)
    if not entries or entries[0]["version"] != version or entries[0]["status"] != "verified":
        raise ValueError("Binding requires an active verified release")
    entry = entries[0]
    project = project.absolute()
    if not project.is_relative_to(ROOT / "generated-projects") or project.resolve() != project:
        raise ValueError("Use an isolated generated project")
    frozen = json.loads((WEB / "PROTECTED-FILES.json").read_text())["files"]
    if set(inventory(rooted(project, "src/components/ui"))) != {Path(name).name for name in frozen}:
        raise ValueError("Target foundation has a different frozen primitive inventory")
    for name, sha in frozen.items():
        if digest(rooted(project, name)) != sha:
            raise ValueError("Target foundation differs: " + name)
    instance_root = rooted(project, "src/components/blocks/" + slug)
    if inventory(instance_root) != inventory(release_dir / "canonical"):
        raise ValueError("Prepare the released instance before requesting its initial binding")
    api = json.loads((release_dir / "contract.json").read_text())
    result = subprocess.run(["node", str(WEB / "tools/check-intake-binding.mjs"), str(project),
                             api["importPath"], api["symbol"], str(release_dir / "example.tsx")],
                            stdout=subprocess.PIPE, check=True)
    return {"id": entry["id"], "version": version, "permittedUse": entry["permittedUse"],
            "binding": json.loads(result.stdout), "component": api["symbol"], "signatures": api["signatures"],
            "types": api["declarations"], "example": (release_dir / "example.tsx").read_text(),
            "suitableFor": entry["suitableFor"], "recipe": entry["recipe"],
            "editableRoot": str(instance_root.relative_to(project)),
            "provenance": {"binding": "deterministic controller", "component": "Codex-adapted supplied source"}}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["receive", "release", "verify", "instance", "review", "brief"])
    parser.add_argument("slug")
    parser.add_argument("--version")
    parser.add_argument("--project", type=Path)
    parser.add_argument("--previous", help="Current active-pointer SHA-256 for a reviewed promotion")
    parser.add_argument("--source", type=Path)
    parser.add_argument("--report", type=Path)
    parser.add_argument("--scope", choices=["presentation", "persistence"])
    args = parser.parse_args()
    if not SLUG.fullmatch(args.slug):
        parser.error("Use a lowercase kebab-case component slug")
    if args.action not in {"receive", "release"} and not args.version:
        parser.error("--version required")
    if args.action in {"brief", "instance"} and not args.project:
        parser.error("--project required")
    if args.action == "review" and not (args.report and args.scope):
        parser.error("--report and --scope required")
    if args.action == "brief":
        print(json.dumps(brief(args.slug, args.version, args.project), indent=2))
        return
    if args.action == "receive":
        result = receive(args.slug, args.source)
    elif args.action == "review":
        result = review(args.slug, args.version, args.report, args.scope, args.previous)
    elif args.action == "release":
        result = release(args.slug)
    elif args.action == "instance":
        result = instance(args.slug, args.version, args.project)
    else:
        result = verify(args.slug, args.version)
    print(result.relative_to(ROOT))


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, KeyError, subprocess.CalledProcessError) as exc:
        sys.exit(str(exc))
