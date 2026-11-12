"""Configuration, hashing and closed-list loading for the Daedalus agent system.

Everything that can change the result of a run (agent config, site-type table,
stage prompts, playbooks, schemas, tasks, the smoke suite) is read through here
and hashed with sha256, so a run can be tied to the exact inputs that produced it.
"""

from __future__ import annotations

import hashlib
import json
import re
from pathlib import Path

HERE = Path(__file__).resolve().parent            # agent-system/daedalus_agent
AGENT_DIR = HERE.parent                            # agent-system
REPO_ROOT = AGENT_DIR.parent                       # langchain-baseline
CONFIG_DIR = AGENT_DIR / "config"
STAGES_DIR = CONFIG_DIR / "stages"
PLAYBOOKS_DIR = CONFIG_DIR / "playbooks"
# Stage 11: the arm-K1 knowledge pack (six rule files, always-on). Separate from PLAYBOOKS_DIR so
# A1's playbook set and the routed selection are untouched.
PLAYBOOKS_K1_DIR = CONFIG_DIR / "playbooks_k1"
K1_RULE_FILES = ["R-assets.md", "R-imports.md", "R-safety.md", "R-state.md",
                 "R-responsive.md", "R-format.md"]
# Stage 15: the K2 pack — five files, positive phrasing, one worked cart example.
PLAYBOOKS_K2_DIR = CONFIG_DIR / "playbooks_k2"
K2_RULE_FILES = ["R-assets.md", "R-imports.md", "R-state.md", "R-safety.md",
                 "R-layout-format.md"]
SCHEMAS_DIR = AGENT_DIR / "schemas"
TASKS_DIR = AGENT_DIR / "tasks"
RUNS_DIR = AGENT_DIR / "runs"
EVALUATION_AGENT_DIR = REPO_ROOT / "evaluation_agent"
SMOKE_V2_PATH = EVALUATION_AGENT_DIR / "smoke_v2.py"
SMOKE_CRUD_PATH = EVALUATION_AGENT_DIR / "smoke_crud.py"
# Stage 16: the ready-made project kit for arms T/T0 (unzipped byte-for-byte from daedalus-kit.zip;
# never edited by the harness or by a model).
KIT_DIR = AGENT_DIR / "templates" / "daedalus-kit"
# Stage 9a: the baseline sys-domain text (arm D) and the freeze marker.
SYSTEM_PROMPTS_PATH = REPO_ROOT / "config" / "system_prompts.json"
FROZEN_PATH = AGENT_DIR / "FROZEN.json"

# Closed lists (section 2 of the build spec). The loader/validator refuse anything else.
PLAYBOOK_NAMES = [
    "site-ecommerce", "site-portfolio", "site-landing", "site-dashboard",
    "site-generic", "design-layout", "design-typography", "design-responsive",
    "design-colour", "behaviour-state", "behaviour-forms", "behaviour-states",
]
PALETTE_NAMES = [
    "calm-indigo", "warm-coffee", "forest-green", "slate-mono", "sunset-coral", "ocean-teal",
]
STAGE_NAMES = ["brief", "plan", "code", "repair", "debug"]


class AttrDict(dict):
    """dict with attribute access, for readable config (cfg.budgets.max_model_calls)."""

    def __getattr__(self, name):
        try:
            return self[name]
        except KeyError as exc:
            raise AttributeError(name) from exc


def _attrify(obj):
    if isinstance(obj, dict):
        return AttrDict({k: _attrify(v) for k, v in obj.items()})
    if isinstance(obj, list):
        return [_attrify(v) for v in obj]
    return obj


# --------------------------------------------------------------------------- #
# hashing
# --------------------------------------------------------------------------- #
def sha256_bytes(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def sha256_text(s: str) -> str:
    return sha256_bytes(s.encode("utf-8"))


def sha256_file(p: Path | str) -> str:
    return sha256_bytes(Path(p).read_bytes())


def sha256_short(s: str, n: int = 8) -> str:
    return s[:n]


# --------------------------------------------------------------------------- #
# loading
# --------------------------------------------------------------------------- #
def load_json(p: Path | str):
    return _attrify(json.loads(Path(p).read_text()))


def load_config(path: Path | str | None = None) -> AttrDict:
    p = Path(path) if path else CONFIG_DIR / "agent_config.json"
    return _attrify(json.loads(p.read_text()))


def load_site_types(path: Path | str | None = None) -> AttrDict:
    p = Path(path) if path else CONFIG_DIR / "site_types.json"
    return _attrify(json.loads(p.read_text()))


def stage_prompt_text(name: str) -> str:
    return (STAGES_DIR / f"{name}.md").read_text()


# --------------------------------------------------------------------------- #
# playbooks
# --------------------------------------------------------------------------- #
def playbook_path(name: str) -> Path:
    if name not in PLAYBOOK_NAMES:
        raise KeyError(f"unknown playbook {name!r}; known: {PLAYBOOK_NAMES}")
    return PLAYBOOKS_DIR / f"{name}.md"


def read_playbook(name: str) -> str:
    return playbook_path(name).read_text()


_FRONTMATTER_RE = re.compile(r"\A---\r?\n.*?\r?\n---\r?\n", re.DOTALL)


def split_frontmatter(text: str) -> tuple[dict, str]:
    """Return (frontmatter dict, body). Frontmatter is flat `key: value` YAML."""
    m = _FRONTMATTER_RE.match(text)
    if not m:
        return {}, text
    raw = m.group(0)
    body = text[m.end():]
    fm: dict = {}
    for line in raw.splitlines():
        line = line.strip()
        if not line or line == "---" or ":" not in line:
            continue
        k, v = line.split(":", 1)
        fm[k.strip()] = v.strip()
    return fm, body


def playbook_body(name: str) -> str:
    _, body = split_frontmatter(read_playbook(name))
    return body


def playbook_is_placeholder(name: str) -> bool:
    body = playbook_body(name)
    return "PLACEHOLDER - text to be supplied" in body


def playbook_tokens_estimate(name: str) -> int:
    fm, _ = split_frontmatter(read_playbook(name))
    try:
        return int(fm.get("tokens_estimate", 0))
    except (TypeError, ValueError):
        return 0


# --------------------------------------------------------------------------- #
# palette presets (machine-readable block inside design-colour.md)
# --------------------------------------------------------------------------- #
_FENCED_BLOCK_RE = re.compile(r"```[^\n]*\r?\n(.*?)```", re.DOTALL)
_PRESET_LINE_RE = re.compile(r"^\s*([a-z][a-z0-9-]*)\s*:\s*--")


def _find_palette_block(text: str) -> str | None:
    """Find the fenced block whose lines look like `<name>: --var: value; ...`."""
    for m in _FENCED_BLOCK_RE.finditer(text):
        body = m.group(1)
        if any(_PRESET_LINE_RE.match(l) for l in body.splitlines() if l.strip()):
            return body
    return None


def parse_palettes(text: str) -> dict[str, dict[str, str]]:
    """Parse the preset block.

    Line format: `<preset-name>: --var: value; --var: value; ...`
    The fence may be tagged ```palette or a plain ``` fence.
    """
    body = _find_palette_block(text)
    if body is None:
        raise ValueError("no palette preset block found")
    out: dict[str, dict[str, str]] = {}
    for raw in body.splitlines():
        line = raw.strip()
        if not line:
            continue
        if ":" not in line:
            raise ValueError(f"palette line has no ':' -> {line!r}")
        name, rest = line.split(":", 1)
        name = name.strip()
        if name not in PALETTE_NAMES:
            raise ValueError(f"unknown palette name {name!r}")
        decls: dict[str, str] = {}
        for chunk in rest.split(";"):
            chunk = chunk.strip()
            if not chunk:
                continue
            if ":" not in chunk:
                raise ValueError(f"palette declaration has no ':' -> {chunk!r}")
            var, val = chunk.split(":", 1)
            decls[var.strip()] = val.strip()
        if not decls:
            raise ValueError(f"palette {name!r} has no variables")
        out[name] = decls
    return out


def load_palettes() -> dict[str, dict[str, str]]:
    return parse_palettes(read_playbook("design-colour"))


def palette_css(preset: str) -> str:
    if preset not in PALETTE_NAMES:
        raise KeyError(f"unknown palette preset {preset!r}")
    decls = load_palettes()[preset]
    return " ".join(f"{k}: {v};" for k, v in decls.items())


# --------------------------------------------------------------------------- #
# tree hashing / manifest
# --------------------------------------------------------------------------- #
def hash_tree(base: Path, pattern: str = "*") -> dict[str, str]:
    base = Path(base)
    if not base.exists():
        return {}
    return {str(p.relative_to(base)): sha256_file(p) for p in sorted(base.glob(pattern)) if p.is_file()}


def manifest_hashes() -> dict:
    """Hashes of every new file that can affect a run."""
    smoke = sha256_file(SMOKE_V2_PATH) if SMOKE_V2_PATH.exists() else None
    return {
        "config": hash_tree(CONFIG_DIR, "*.json"),
        "stages": hash_tree(STAGES_DIR, "*.md"),
        "playbooks": hash_tree(PLAYBOOKS_DIR, "*.md"),
        "playbooks_k1": hash_tree(PLAYBOOKS_K1_DIR, "*.md"),
        "playbooks_k2": hash_tree(PLAYBOOKS_K2_DIR, "*.md"),
        # Stage 16: the fixed-template kit (arms T/T0) — every file, examples included
        "kit": hash_tree(KIT_DIR, "**/*"),
        "schemas": hash_tree(SCHEMAS_DIR, "*.json"),
        "tasks": hash_tree(TASKS_DIR, "*.json"),
        "smoke_v2_sha256": smoke,
        "smoke_crud_sha256": (sha256_file(SMOKE_CRUD_PATH) if SMOKE_CRUD_PATH.exists() else None),
    }


def manifest_hashes_flat() -> dict:
    """A flat relpath->sha256 map for MANIFEST.json."""
    out: dict[str, str] = {}
    for group, items in manifest_hashes().items():
        if isinstance(items, dict):
            for k, v in items.items():
                out[f"{group}/{k}"] = v
        elif items:
            out[group] = items
    return out


# --------------------------------------------------------------------------- #
# tasks
# --------------------------------------------------------------------------- #
def task_path(task_id: str) -> Path:
    return TASKS_DIR / f"{task_id}.json"


def load_task(task_id: str) -> AttrDict:
    p = task_path(task_id)
    if not p.exists():
        raise FileNotFoundError(f"no task file {p}")
    t = load_json(p)
    if "prompt_sha256" in t:
        actual = sha256_text(t["prompt"])
        if actual != t["prompt_sha256"]:
            raise ValueError(
                f"task {task_id}: stored prompt_sha256 {t['prompt_sha256']} does not match "
                f"the prompt text ({actual}); the task text or hash has been edited")
    return t


def list_tasks() -> list[str]:
    return sorted(p.stem for p in TASKS_DIR.glob("*.json") if p.stem != "draft_new_tasks")


def iter_tasks():
    for tid in list_tasks():
        yield load_task(tid)


def require_final_for(tasks, final: bool) -> None:
    """Refuse to run set=test tasks unless --final is passed."""
    if final:
        return
    test_ids = [t["id"] for t in tasks if t["set"] == "test"]
    if test_ids:
        raise ValueError(
            f"refusing to run test-set tasks {test_ids} without --final "
            f"(test tasks are never used while tuning prompts or playbooks)")


# --------------------------------------------------------------------------- #
# baseline system prompts (Stage 9a: arm D uses the stored sys-domain text)
# --------------------------------------------------------------------------- #
def load_system_prompt(sid: str) -> dict:
    data = json.loads(SYSTEM_PROMPTS_PATH.read_text())
    for p in data["system_prompts"]:
        if p["id"] == sid:
            return p
    raise KeyError(f"unknown system prompt {sid!r} in {SYSTEM_PROMPTS_PATH}")


def sys_domain_text() -> str:
    """The exact sys-domain system prompt string (arm D), byte-for-byte."""
    return load_system_prompt("sys-domain")["text"]


def sys_domain_sha256() -> str:
    return load_system_prompt("sys-domain")["sha256"]


# --------------------------------------------------------------------------- #
# freeze marker (Stage 9a): test tasks must not run before FROZEN.json exists
# --------------------------------------------------------------------------- #
def frozen_exists() -> bool:
    return FROZEN_PATH.exists()


def require_frozen_for(tasks) -> None:
    """Refuse to run set=test tasks until agent-system/FROZEN.json exists."""
    if frozen_exists():
        return
    test_ids = [t["id"] for t in tasks if t["set"] == "test"]
    if test_ids:
        raise ValueError(
            f"refusing to run test-set tasks {test_ids}: {FROZEN_PATH.name} does not exist yet "
            f"(freeze the config/prompts/playbooks/tasks/smoke hashes first)")
