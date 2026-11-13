# Stage 17 — arm A5 (A1 + deterministic fixers): results

**Status: complete — 21 of 21 A5 runs.** Pre-registered in `dev-sweep-plan-addendum-11.md` before any
run. Local Ollama **0.40.15**, `--set dev`, seeds = trial number, write-once, `--min-minutes`-style
budget `--max-minutes 120`. No API, no paid model, **`FROZEN.json` not written**, no test task, no
tuning of any arm or fixer after the first run.

## 1. What A5 is

A1 exactly — same router, playbooks, generic system prompt, frozen extractor, verbatim-error repair
loop, caps, `check_react` and v2 smoke — with one insertion **between extraction and the build**, on
the first attempt and on every repair attempt: the extracted files pass through the deterministic
fixer pipeline (`daedalus_agent/fixers/`, version `stage17-v1`):

| fixer | fires when | may do |
|---|---|---|
| F1 `tolerant_extract` | only when the strict extractor returned **no files** | reuse `evaluation_agent/tolerant_extract.py` (label + bare code, no fence) |
| F2 `images` | `<img src>`, `url()`, `background-image` → missing local file, emoji/non-URL string, or external URL | replace with a deterministic inline-SVG data-URI gradient (colour hashed from the original string) |
| F3 `css_truncation_and_loops` | `.css` with a line repeated ≥5× consecutively, or unbalanced braces / ends mid-declaration | collapse the run, drop the dangling declaration, close the braces |
| F4 `imports` | a relative import that cannot resolve, or a style that cannot bind | rewrite the path when **exactly one** file matches the basename; rewrite the style only when **nothing** is dropped; otherwise log `unresolved_import` and do nothing |
| F5 `box_guard` | always, once | append `box-sizing: border-box` + `max-width:100%;height:auto` to `src/index.css` |

Logged, never fixed: non-allow-list package imports, `fetch('/api`, token-cap truncation. Fortbidden
by the honest-measurement rule: any overflow-masking rule (the 375 px check must stay able to fail —
a test greps the package for it). A1's loop is untouched: it gained a defaulted `fixers=None`
parameter, and A1's call site is unchanged (tests assert both).

## 2. A5 vs A1 on the same 21 cells

A1 is not re-run: the baseline is its stored runs, scored with v2 as in Stage 16 (its two CRUD cells
from `smoke-crud-v2-rescore.csv`; its other cells carry no C\* checks).

| task | A1 valid | A1 mean | A5 valid | A5 mean | Δ |
|---|---|---|---|---|---|
| dev-ecom-V1 | 3/3 | 0.7500 | 3/3 | 0.7500 | +0.0000 |
| dev-ecom-V2 | 3/3 | 0.7500 | 3/3 | 0.7500 | +0.0000 |
| dev-ecom-V3 | 3/3 | 0.6250 | 3/3 | **0.6667** | **+0.0417** |
| dev-portfolio-1 | 3/3 | 0.9333 | 3/3 | **1.0000** | **+0.0667** |
| dev-landing-1 | 3/3 | 0.9333 | 3/3 | 0.9333 | +0.0000 |
| dev-tasks-1 | 3/3 | 1.0000 | 3/3 | 1.0000 | +0.0000 |
| dev-lms-1 | 3/3 | 0.9667 | 3/3 | 0.9667 | +0.0000 |
| **all 21** | **21/21** | **0.8512** | **21/21** | **0.8667** | **+0.0155** |

Per run (A5): V1 `[.75,.75,.75]`, V2 `[.75,.75,.75]`, V3 `[.75,.625,.625]`, portfolio `[1,1,1]`,
landing `[1,.8,1]`, tasks `[1,1,1]`, lms `[1,.9,1]`.

**No cell got worse; two got better** — portfolio reached **three perfect runs** where A1 had one 0.8,
and V3 gained one run (0.625 → 0.75). The e-commerce and landing cells are unchanged: those failures
are behavioural (cart increment/decrement, filters), which no fixer in this pipeline touches.

## 3. The five conditions — **condition 1 fails, so A1 is kept**

| # | condition | numbers | result |
|---|---|---|---|
| 1 | A5 mean ≥ A1 mean + 0.03 | 0.8667 vs 0.8512 = **+0.0155** | **FAIL** |
| 2 | A5 valid ≥ 20 | **21** | PASS |
| 3 | dev-tasks-1 + dev-lms-1 pooled ≥ A1 − 0.05 | 0.9833 vs 0.9833 = **+0.0000** | PASS |
| 4 | no task cell lower than A1's by more than 0.10 | worst cell +0.0000 | PASS |
| 5 | `fixer_harm` = 0 | **0** | PASS |

**A1 remains the arm for the test phase.** This is exactly what addendum 11 disclosed in advance: A1
is already at or near ceiling on four of the seven cells, so a +0.03 mean gain was **arithmetically out
of reach on dev even for a genuinely useful fixer** — 0.03 over 21 cells needs about 0.63 of a check
point of new headroom, and the fixable mechanical failures in A1's dev runs are worth less than that.

## 4. Fixer activity (the pipeline's own record)

| fixer | firings (21 runs) | notes |
|---|---|---|
| F2 `images` | **23** | every e-commerce / landing / portfolio / tasks run had at least one unloadable image reference |
| F5 `box_guard` | **21** | appended once per run |
| F1 `tolerant_extract` | **0** | A1's answers always carried proper fences — nothing to rescue |
| F3 `css_truncation_and_loops` | **0** | A1's answers never truncated or looped their CSS |
| F4 `imports` | **0** | A1's imports all resolved and bound correctly |

* runs with at least one fixer firing: **21 of 21**
* logged-only detections (forbidden package imports, `fetch('/api`, token-cap truncation): **none**
* `fixer_harm` (pre-fixer build passed, post-fixer build failed): **0**
* example/kit metrics: not applicable (no kit, no example)

Per-run events are in each run's `trace.jsonl` (`fixer`, `fixer_detect` events) and the before/after
text of every changed file in `runs/A5/<task>/trial-N/fixers/attempt-K/{before,after}/`.

## 5. Validation before the runs (all in `logs/fixer-tests.txt`)

| gate | result |
|---|---|
| **4a** unit tests (positive, no-op on healthy input, idempotence, prompt invariance, honest-measurement grep, key grep) | **29 pass** |
| **4b** real-artifact fixtures, ≥3 per fixer class, each cited by run path, rebuilt through the real check/gates/smoke | see §6 |
| **4c** non-harm sweep: the pipeline applied to **every stored VALID A1 run** and rebuilt | **27 runs, 27 changed, 0 pass→fail, 0 smoke-worse, 2 smoke-better** |
| **4d** repository grep for a provider key | clean (only the test and this stage's addendum quote the pattern) |

Two real bugs were found by these fixtures and fixed **before** any A5 run — the point of the gate:

1. **F2 cascaded**: its three reference patterns ran in sequence over the text it had just rewritten, so
   an injected SVG's own `url(%23g)` was rewritten again. Now all matches are located on the original
   text, data-URI spans are excluded, and the three are applied right-to-left in one pass.
2. **F2's data-URI was not context-safe** (raw `<`, `>`, `'`) and **F4 dropped names**: F4 rewrote
   `import { a, b } from './one'` into `import a from './one'`, silently losing `b` (a build error
   turned into a runtime `ReferenceError`). F4 now rewrites a style only when the import binds exactly
   one name, and otherwise leaves it and logs it.

## 6. Real-artifact fixtures (4b), cited by run path

| class | artifacts (stored runs) | before → after |
|---|---|---|
| **F1** | `T/dev-ecom-V1/trial-3`, `T/dev-ecom-V3/trial-2`, `A1/dev-ecom-V3/trial-3` — all stored `failure_stage=extract` | extract FAIL → files extracted; on `A1/dev-ecom-V3/trial-3` the rebuilt app **passes every gate and scores 7/8**. On the T runs the app still fails, for an out-of-scope reason: the answer had truncated the kit-owned `src/kit.jsx`, which no A5 fixer may touch (that is arm T's restore rule, not a fixer). |
| **F2** | `B/dev-landing-1/trial-1` (8 refs: `via.placeholder.com` + missing locals), `B/dev-portfolio-1/trial-1` (`url('/src/assets/hero-bg.jpg')`), `B/dev-ecom-V2/trial-3` (`/assets/placeholder.jpg`) | refs replaced with data-URIs; the failing-request signature is gone and the smoke result is unchanged (these runs fail elsewhere). |
| **F3** | the real 19,919-char truncated `index.css` (net +1 brace, ends mid-declaration) from the capped answer of `T/dev-ecom-V1/trial-3`, transplanted into a pristine starter; plus the stored truncated CSS of `T/dev-ecom-V3/trial-1` and `T/dev-lms-1/trial-2` | **`build` FAIL → build succeeds** (the check then advances to the template gate, which correctly flags the untouched starter page). Honest anomaly recorded: with the base run's own `App.jsx` present, the same CSS minified without error (a minifier/build-cache artefact, not a fixer property) — so this fixture is reported on the construction that reproduces the failure. |
| **F4** | `A2/dev-ecom-V1/trial-3` (`Could not resolve '../data'`), `A2/dev-ecom-V1/trial-1`, `A2/dev-ecom-V2/trial-1` (`[MISSING_EXPORT]`) | `A2/dev-ecom-V1/trial-3`: **`build` FAIL → `runtime`** (the import resolved and the app built); the other two: unchanged (already building / the missing export is a genuine invention F4 refuses to guess) |
| **F5** | `A1/dev-tasks-1/trial-1`, `A1/dev-ecom-V1/trial-1`, `A1/dev-lms-1/trial-1` (all stored valid) | byte-identical outcome before/after: **no harm** |

## 7. Offline replay (post hoc, descriptive only — never a decision input)

Every stored **invalid** run with files on disk was rebuilt with the pipeline applied; the full table is
in `logs/replay-fixers.txt` (and `logs/fixer-replay.json`). Stored run folders are untouched — all
replays build in `logs/.fixer-replay/`.

24 stored invalid runs had files on disk. Per arm:

| arm | invalid runs drawn from | would become valid | mean smoke_fraction of those | which fixer |
|---|---|---|---|---|
| **B** | 4 | **1** | 0.8750 | F2 (+F5) |
| **K1** | 2 | **1** | 0.7500 | F2 (+F5) |
| A2 | 3 | 0 | — | — |
| K2 | 2 | 0 | — | — |
| T | 5 | 0 | — | — |
| T0 | 8 | 0 | — | — |
| **all** | **24** | **2** | 0.81 | **F2 images, in both cases** |

Both rescues are the same story, and it is exactly the signature F2 was built for: a run that was
stored **invalid at `runtime`** because the page requested an image that did not exist
(`B/dev-ecom-V2/t3` → 0.875; `K1/dev-ecom-V2/t2` → 0.75). The T/T0 runs gain nothing — their invalid
runs fail on truncated or tampered kit files, which no A5 fixer may repair — and the two A2 runs that
failed on a genuinely missing export stay invalid because F4 refuses to guess an export that does not
exist. **This is descriptive only: it played no part in §3's decision.**

## 8. Cost

| | A5 | A1 (same cells) |
|---|---|---|
| runs | 21 | 21 |
| valid | **21** | 21 |
| model calls | 2 | 25 |
| tokens in / out | see report tool | see report tool |
| minutes | 81.0 | 81.4 |
| calls at the token cap | 0 | 0 |
| A4 best-of-3 (upper bound) | **0.8929** | 0.8750 |

The fixers cost no model calls at all — the only extra work is one `check_react` build per attempt
whose changed files need the pre/post comparison (condition 5).

## 9. What this means (descriptive)

* The mechanical fixers **never hurt** (0 harm across 21 runs and across all 27 stored valid A1 runs,
  with 2 runs improving) and they did **help** where a mechanical fault existed: portfolio 0.9333 →
  **1.0000**, e-com V3 0.6250 → 0.6667.
* They did **not** produce the pre-registered +0.03, so by the rule fixed before the run **A1 stays**.
  On dev, A1's remaining failures are **behavioural** (cart arithmetic, filters, list state) rather than
  mechanical, which is precisely what the error catalog predicted would bound the gain.
* Nothing in the pipeline masked a failure: no overflow rule, no fixer able to hide an error from a
  checker, and the logged-only detections stayed empty because A1's answers were clean on those axes.
* The honest conclusion is the narrow one: **fixers are free insurance, not a way to beat A1 on dev.**
  Their value is not measurable on cells where A1 is already near ceiling, and this stage's rule —
  written before the runs — declines to promote them on that evidence.

## 10. Artifacts

New: `agent-system/daedalus_agent/fixers/` (7 modules), `agent-system/daedalus_agent/arm_fixers.py`,
`agent-system/tests/test_stage17.py`, `evaluation_agent/{fixer_fixtures,check_fixer_harm,replay_fixers,
stage17_report}.py`, `logs/fixer-tests.txt`, `logs/fixer-fixture-results.json`,
`logs/fixer-nonharm.json`, `logs/replay-fixers.txt`, `logs/agent-system-stage17-a5.log`, this file.
Updated: `dev-sweep-results.csv`, `EVIDENCE.md`, `REPRODUCE.md`, `run-manifest.json`, `MANIFEST.json`,
gallery, evidence zip. Untouched: `runner/`, all existing arm configs, the kit, `smoke_v2.py`,
`smoke_crud.py`, `smoke_crud_v2.py`, every frozen prompt, and every stored run folder.
