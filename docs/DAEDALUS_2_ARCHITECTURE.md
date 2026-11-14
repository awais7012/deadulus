# Daedalus 2.0 — architecture

**Status: Phase 1 complete (component library + starter). Phases 2–7 planned.**
Baseline: commit `c7442c3`, tag `daedalus-2-baseline`. Branch: `feature/daedalus-2-architecture`.
Nothing published by the Daedalus 1.x sweeps has been modified: A1's code path, its stored runs, the
frozen `runner/`, every addendum and every checker are untouched.

## 1. What Daedalus 2.0 is

Daedalus 1.x answered "does a more elaborate agent help a 7B model?" — **no**: A1 (one call, routed
playbooks) beat the planner arm (0.85 vs 0.375), the kit arm (0.72) and the rule-pack arm (0.675), and
the deterministic fixers (A5, 0.8667) improved on A1 without reaching the pre-registered bar.

Daedalus 2.0 changes the *environment* rather than the agent: a protected component library, an
engineering knowledge base, retrieval that injects only what is relevant, an explicit architecture and
design step, and evidence-based repair. Each of those is a separately measurable condition, so the
ladder can show which part actually helps.

## 2. Layers

```
                     ┌───────────────────────────────────────────────┐
  user request  ──▶  │  orchestrator (deterministic Python, Phase 4) │
                     │  requirement → retrieval → architecture →     │
                     │  design → implement → QA → repair → review    │
                     └───────────────────────────────────────────────┘
                                │                     │
              ┌─────────────────┘                     └────────────────┐
              ▼                                                        ▼
  ┌───────────────────────────┐                         ┌────────────────────────────┐
  │  daedalus-starter (Ph.1)  │                         │  knowledge base (Ph.2)     │
  │  63 protected components  │                         │  SQLite + FTS5, 10 cats    │
  │  tokens + 3 themes        │                         │  structured entries        │
  │  manifest + protection    │                         └────────────────────────────┘
  └───────────────────────────┘                                     │
              │                                          ┌──────────┘
              ▼                                          ▼
  ┌───────────────────────────┐                ┌──────────────────────────────┐
  │  generation (Phase 4)     │                │  retrieval engine (Phase 3)  │
  │  A1-style single shot or  │                │  metadata + FTS5 + concept   │
  │  staged implementation    │                │  budgets + retrieval log     │
  └───────────────────────────┘                └──────────────────────────────┘
              │
              ▼
  ┌──────────────────────────────────────────────────────────────────────────────┐
  │  validation (exists today): npm build → template gate → headless 404 rule     │
  │  → smoke_v2/smoke_crud → fixers (F1–F5) → repair engine (Phase 5)            │
  └──────────────────────────────────────────────────────────────────────────────┘
```

## 3. Phase 1 — the starter (delivered)

`daedalus-starter/` is a complete, buildable React 19 + Vite 8 application that a generated page
extends. It is deliberately **not** a fork of the frozen `agent-system/templates/daedalus-kit/` — that
artefact stays byte-identical — but it supersedes it: 63 components against the kit's 33, with
ownership zones, a generated manifest and a hash-based protection boundary.

Key decisions (all justified in the audit, §8):

| decision | choice | why |
|---|---|---|
| styling | CSS custom properties, no Tailwind | the library is already token-driven; a utility layer would mean rewriting ~40 components for no measured gain |
| icons | local inline SVG set | offline-installable; the `<Icon>` API can be swapped for Lucide later |
| routing | hash-based, no router dependency | the starter must build with the deps the frozen template already has |
| component tests | Python + Playwright against the real build | no new JS test dependency; matches how this project already validates front ends |
| one file per category | `ui/{layout,navigation,actions,forms,feedback,data,commerce,charts,icons}.jsx` | 63 single-file components would be churn; category granularity still gives a precise protection boundary |

### Ownership zones (the core of Part 3.6)

| zone | path | enforcement |
|---|---|---|
| **protected** | `src/components/ui/**`, `src/styles/tokens.css` | sha256 per file in `PROTECTED-FILES.json`; `tools/verify_protection.py` fails on any modification, and the manifest is regenerated from source so it cannot claim a prop the code does not read |
| **controlled** | `src/components/shared/**` | importable by generated code; the dependency direction is one-way (`shared → ui`, never `ui → shared`, checked automatically) |
| **model-owned** | `src/components/generated/**` | the only zone a generated app may create in; nothing outside it may import from it (checked) |

### The manifest

`COMPONENT-MANIFEST.json` is parsed out of the source by `tools/generate_manifest.py`: names, paths,
categories, JSDoc-derived props with types/defaults, variants detected from the code
(`const VARIANTS = [...]`), and real usage examples. `--check` fails the build if the committed
manifest is stale. `tools/generate_docs.py` then writes `COMPONENT-LIBRARY.md` (1,171 lines) and
`COMPONENT-USAGE.md` from it, so documentation drift is impossible by construction.

## 4. Interfaces the later phases will use (fixed now)

```python
# Phase 3 — retrieval
retrieve(query: str, *, site_type: str, stage: str, error_class: str | None,
         limit: int, budget_tokens: int) -> list[Retrieved]   # id, title, body, score, method, source_urls

# Phase 4 — orchestration
Plan = {"site_type": str, "pages": [...], "components": [...], "data_models": [...],
        "state_ownership": {...}, "files": [...]}             # validated against the manifest
DesignSpec = {"theme": str, "palette": {...}, "type_scale": str, "spacing": str, "variants": {...}}

# Phase 5 — repair
Diagnosis = {"class": str, "evidence": {...}, "playbooks": [...], "patch": {...}, "verify": [...]}
```

Every stage is a JSON contract with validation, logged to the run's trace, driven by the existing
`Trace`/`Results` machinery rather than a new one.

## 5. Why the existing harness is reused, not replaced

The run lifecycle (write-once directories, seeded calls, version pin, budgets, trace, `_finalize`,
batch/resume, checkers) is the reason Daedalus 1.x's numbers mean anything. Daedalus 2.0 arms plug into
`arms.ARMS` as new identifiers (`D2_KB`, `D2_TEMPLATE`, `D2_KB_TEMPLATE`, `D2_ORCH`, `D2_FULL`) and
inherit all of it — including the property that no run can be silently re-run or edited.

## 6. Open questions carried into Phase 2

1. Does retrieval beat a fixed rule pack? (K2's result suggests a bigger pack is not automatically
   better, so retrieval must be *selective* — hence the token budget and the retrieval log.)
2. Does the component library help a model that is told not to edit it? (The kit arm's held-out
   collapse is the warning: the library must not become a crutch tied to one genre.)
3. Can repair *raise* validity without lowering quality? (A5 answered "it can be free insurance";
   a knowledge-assisted repair loop is the next test.)
