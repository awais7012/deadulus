# Dev sweep plan — addendum 11 (Stage 17): arm **A5** = A1 + deterministic fixers

Pre-registered before any A5 run. Local Ollama 0.40.15 only, no API, no paid model, `--set dev`,
seeds = trial number, write-once. `FROZEN.json` is **not** written and no test task is run.

## 1. Why (from the Stage 16 evidence)

Stage 16 showed that adding structure *to the model's prompt* (a kit, worked examples) loses to A1:
T 0.7167 against A1's 0.8512, and the ablation T0 (kit without the example) collapsed to 0.1232.
The error catalog says most failures are **mechanical, not design failures**: missing-resource 404 /
placeholder image (127 cases), an answer with no fence (77), CSS syntax errors including truncated and
repeating CSS (32), unresolved at the token cap (52), 375 px overflow (14), import path errors. Plain
code can repair many of those **without asking the model anything**, so the model's burden stays exactly
at A1's level — the lowest of any arm measured. Whether that actually helps is the thing this stage
tests; nothing here assumes it does.

## 2. Arm A5 = A1 exactly, plus a fixer pipeline

A5 is A1's single-shot path — same router, same playbooks, same generic system prompt, same frozen
extractor, same verbatim-error repair loop, same caps, same `check_react` check, same `smoke_v2` /
`smoke_crud` **v2** measurement — with one insertion: **between extraction and the build**, the
extracted files pass through the deterministic fixer pipeline below. That happens on the **first
attempt and on every repair attempt**. Nothing else changes. A1's own loop keeps its default and is
byte-for-byte unchanged in behaviour (`fixers=None`); A1's call site is not touched.

**No fixer calls a model, touches the network, or uses randomness.** All are deterministic and
idempotent, and no fixer creates a file that did not already exist (except F5's append to an existing
`src/index.css`, which the contract states explicitly). Each event is
`{fixer, file, before_sha256, after_sha256, summary}` and the before/after text of every changed file is
written under the run's own `fixers/attempt-<k>/` directory.

Order, and exactly what each may do:

| # | fixer | fires when | what it does |
|---|---|---|---|
| F1 | `tolerant_extract` | **only** when the strict extractor returned no files | uses the existing `evaluation_agent/tolerant_extract.py` logic (filepath label + bare code, no fence) to write the labelled `src/**` files. Firing counted. |
| F2 | `images` | JSX/JS/CSS/HTML with `<img src>`, `url()` or `background-image` pointing at (a) a local path that does not exist, (b) an emoji / non-URL string, or (c) an external `http(s)` URL | replace with an inline SVG data-URI gradient whose colour is a hash of the original string. Existing local files and `data:` URIs untouched. Alt text kept. |
| F3 | `css_truncation_and_loops` | `.css` only, and only when it finds one | (i) collapse a rule or declaration line repeated ≥ 5 times consecutively to a single copy; (ii) if the file ends inside a declaration or with unbalanced braces, drop the dangling partial declaration and close the open braces. Well-formed CSS is left byte-identical. |
| F4 | `imports` | a relative import whose target does not exist, or whose target exists but the import style (default vs named) does not match its single export | rewrite the path when **exactly one** project file shares the basename (ignoring case and extension); rewrite the style when the target's single export says so. Otherwise **do nothing** and log `unresolved_import` (never invent files). |
| F5 | `box_guard` | always (once) | append the fixed block `*,*::before,*::after{box-sizing:border-box}` and `img,svg,video{max-width:100%;height:auto}` to `src/index.css` — nothing else. |

**Logged, never fixed** (for the report): imports of packages outside the allow-list
(`react`, `react-dom`), `fetch('/api` in a static app, and token-cap truncation (`done_reason=length`).

### Honest-measurement rule

No fixer may hide a failure from a checker. In particular **`overflow-x: hidden` and any rule whose only
effect is to mask horizontal overflow are forbidden** — the 375 px smoke check must stay able to fail.
F5 is limited to `box-sizing` and max-width, which change layout, not measurement.

## 3. Runs

| phase | arm | tasks | trials | runs |
|---|---|---|---|---|
| P1 | **A5** | dev-ecom-V1, dev-ecom-V2, dev-ecom-V3, dev-portfolio-1, dev-landing-1, dev-tasks-1, dev-lms-1 | 1-3 | **21** |

`--cooldown 20 --max-minutes 120`, version guard on, `STOP` honoured, resumed with `--resume`.
**A1 is not re-run**: the baseline is the existing A1 runs on the same cells, scored with **v2**
(`smoke-crud-v2-rescore.csv` supplies its two CRUD cells, as in Stage 16). A1 has 21/21 valid on these
cells and a mean of **0.8512**.

## 4. Decision rule for the freeze — FIXED NOW

> A5 replaces A1 for the test phase **only if all five hold** over the 21 cells:
> 1. A5 mean `smoke_fraction` (invalid = 0) **≥ A1 mean + 0.03** (A1 0.8512 → needs ≥ 0.8812);
> 2. A5 valid count **≥ 20** (A1 has 21);
> 3. on **dev-tasks-1 and dev-lms-1 pooled**, A5 mean **≥ A1 mean − 0.05** (A1 pooled ≈ 0.9833);
> 4. **no single task cell** is lower than A1's cell by more than **0.10**;
> 5. **`fixer_harm` = 0** — no run where the pre-fixer files built and passed but the post-fixer files
>    did not, measured by building **both** versions (the pre-fixer snapshot is rebuilt through the same
>    `check_react` whenever the pipeline changed a file).
>
> Otherwise **A1 is kept**. The decision is computed and reported only; `FROZEN.json` is not written.

**Disclosure recorded now:** A1 is already near ceiling on several dev cells (dev-tasks-1 1.00,
dev-landing-1 0.933, dev-portfolio-1 0.933, dev-lms-1 0.967), so condition 1 may be **unreachable on dev
even if the fixers are genuinely useful**. The value of the fixers is therefore *also* reported through
the **offline replay** (below), which is **post hoc and descriptive — never a decision input**.

## 5. Validation BEFORE any A5 run (all of it saved to `logs/fixer-tests.txt`)

* **(a) unit tests per fixer** — positive cases, no-op on healthy input, and idempotence (applied twice
  = applied once).
* **(b) real-artifact fixtures** — at least **3 stored failing artifacts per fixer class** taken from
  existing runs (A1 / B / K1 / K2 / T / T0 / hosted), each **cited by run path**, run through the fixers
  and **rebuilt with the real check / gates / smoke**, recording before and after.
* **(c) non-harm sweep** — the pipeline is applied to **every stored VALID A1 run** (dev sweep, Stage 15,
  Stage 16) and rebuilt: report how many change at all and how many change from **pass to fail**. **Any
  pass-to-fail case is a fixer bug: report which fixer and why and STOP** — no A5 run happens until that
  is resolved by the user.
* **(d)** a test that greps the repository for `sk-or-` (no key anywhere).

## 6. Offline replay (post hoc, descriptive only — labelled as such everywhere it appears)

The fixers are applied to the final files of every **INVALID** run already on disk (local dev sweep,
K1, K2, T, T0, and the hosted DeepSeek/Kimi runs where files exist), rebuilt through the real gates and
smoke, and reported per arm: how many would become valid, their `smoke_fraction`, and **which fixer did
it**. Stored run folders are never edited — replay output goes to a new folder.

## 7. Report and stopping

`STAGE17-RESULTS.md` (partial is fine if paused): A5 vs A1 on the same cells; the five conditions with
numbers; fixer firing counts per fixer and per run; `fixer_harm`; calls / tokens in and out / minutes;
which error signatures vanished or remained; the offline replay table; A4 best-of-3 for A5; and updates
to `dev-sweep-results.csv`, `EVIDENCE.md`, `REPRODUCE.md`, `run-manifest.json`, `MANIFEST.json`, the
gallery and the evidence zip. Then commit and **STOP**.

**If a single generation looks stalled (> 25 minutes with no output), write a loud note to the log and
leave it — the user decides; nothing is killed silently.**

No test tasks, no `FROZEN.json`, no paid model, and **no tuning of any arm or fixer after the first A5
run**. A fixer bug found after that point is reported, not fixed.

## 8. New files only

`evaluation_agent/dev-sweep-plan-addendum-11.md` (+`.sha256`), `agent-system/daedalus_agent/fixers/*`,
`agent-system/daedalus_agent/arm_fixers.py`, `agent-system/tests/test_stage17.py` (+ fixtures),
`evaluation_agent/replay_fixers.py`, `logs/fixer-tests.txt`, `logs/replay-fixers*`,
`agent-system/STAGE17-RESULTS.md`. Untouched: `runner/`, the A1/B/D/A2/K1/K2/T/T0 configs, the kit,
`smoke_v2.py`, `smoke_crud.py`, `smoke_crud_v2.py`, and every frozen prompt.
