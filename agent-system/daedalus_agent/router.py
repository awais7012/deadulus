"""Deterministic keyword router (build spec section 2, arm A1).

Maps task text to one site-* playbook by keyword lists in config/site_types.json,
then ALWAYS adds the design-* playbooks and the behaviour-* playbooks listed for
that site type. The decision is returned (and logged) so it is reproducible.
"""

from __future__ import annotations

from . import config as cfg


def _score(text_lower: str, keywords: list[str]) -> tuple[int, list[str]]:
    matched = [k for k in keywords if k in text_lower]
    return len(matched), matched


def route(task_text: str, site_types: dict | None = None) -> dict:
    st = site_types if site_types is not None else cfg.load_site_types()
    text = (task_text or "").lower()
    best_type = None
    best_score = 0
    best_matched: list[str] = []
    scores: dict[str, int] = {}
    for name in list(st["precedence"]):
        spec = st["types"].get(name)
        if not spec:
            continue
        score, matched = _score(text, [k.lower() for k in spec["keywords"]])
        scores[name] = score
        if score > best_score:
            best_score = score
            best_type = name
            best_matched = matched

    if best_type is None:
        fb = st["fallback"]
        site_type = fb["site_type"]
        site_playbook = fb["site_playbook"]
        smoke_check = fb["smoke_check"]
    else:
        spec = st["types"][best_type]
        site_type = best_type
        site_playbook = spec["site_playbook"]
        smoke_check = spec["smoke_check"]

    design = list(st["design_playbooks"])
    behaviour = list(st["behaviour_by_type"].get(site_type, []))
    playbooks: list[str] = []
    for name in [site_playbook, *design, *behaviour]:
        if name not in playbooks:
            playbooks.append(name)

    return {
        "site_type": site_type,
        "site_playbook": site_playbook,
        "playbooks": playbooks,
        "matched_keywords": best_matched,
        "scores": scores,
        "smoke_check": smoke_check,
    }


def selected_has_placeholder(playbooks: list[str]) -> tuple[bool, list[str]]:
    bad = [p for p in playbooks if cfg.playbook_is_placeholder(p)]
    return bool(bad), bad


def load_playbook_texts(playbooks: list[str]) -> dict[str, str]:
    return {p: cfg.read_playbook(p) for p in playbooks}
