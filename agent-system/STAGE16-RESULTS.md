# Stage 16 — arm T (fixed template / kit): **BLOCKED before any model run**

The stage stopped at its own pre-run fixture gate, exactly as the brief requires:

> "A correct example failing a smoke check means the checker or the integration is wrong: report
> which check and why, and STOP; do not change any checker."

**No model run happened. No checker was changed. `FROZEN.json` was not written.** The pre-registered
plan is `evaluation_agent/dev-sweep-plan-addendum-9.md` (addendum 9), committed before any run.

## 1. What the stage built and verified (all of it stands)

* **The kit, byte-for-byte.** `daedalus-kit.zip` (15 files) unzipped to
  `agent-system/templates/daedalus-kit/` and verified against a fresh extraction with `diff -r` —
  **identical**. Every file's sha256 is in addendum 9 and in `MANIFEST.json`. A test asserts the five
  core files still hash to the archive values, so a later accidental edit fails the suite.
* **Arms T and T0 in a new module** (`daedalus_agent/arm_kit.py`). A1's router, playbooks, generic
  prompt, extractor, repair loop, caps, `smoke_v2` and `smoke_crud` are used **exactly** as A1 uses
  them. `arms.py` gained only the registry entries + the dispatch, and one parameter was threaded
  through: `_finalize`'s definitive check now uses `state.template_dir` when an arm sets one
  (default = the pristine starter, so every existing arm is byte-for-byte unchanged in behaviour).
* **The gate, with no frozen edit.** `template_default_gate` is already parameterised by
  `template_dir`, so the module composes `starter + kit` as a template dir and passes it in. An
  unchanged kit placeholder now fails the gate exactly like the unchanged starter page did
  (test: `test_the_composed_template_makes_an_unchanged_placeholder_fail_the_gate`).
* **Overlay + the tamper rule.** The project is the starter with `src/kit.jsx`, `src/kit.css`,
  `src/index.css` and the kit's `src/App.jsx` overlaid. After every answer the module restores
  `src/kit.jsx`, `src/kit.css` and `src/main.jsx` **byte-for-byte** and logs a `kit_tamper` event per
  file; other written paths outside the allowed three are logged as `kit_extra_file` (restored when
  the template owns them, kept when genuinely new). Three new trace event types were registered in
  `trace.py`/`LOGGING.md`.
* **Example selection.** `ecommerce → examples/ecommerce`, `portfolio → examples/portfolio`,
  `landing → examples/landing`, everything else (`other`) `→ examples/tasks`. **`examples/lms` is
  never injected** (guarded by code and by test) so `dev-lms-1` stays a held-out genre. The example
  is injected as fenced blocks whose first line is the filepath label the task prompt already
  requires (`// filepath: src/App.jsx`).
* **Example similarity** (fraction of the model's non-blank `App.jsx` lines appearing verbatim in the
  injected example) and **imported-vs-invented kit names** are computed per run and stored on the
  record.
* **28 new tests** (kit hashes, overlay, restore/tamper, example selection and labelling, T0 without
  an example, similarity maths, imported/invented names, the gate, and prompt invariance for
  A1/B/D/A2/K1/K2). Suite: **298 pass**.

## 2. The fixture gate: 4 of 5 examples pass, and the cause is the *checker*, not the examples

`evaluation_agent/validate_kit_fixtures.py` builds each example through the **real** project path
(starter + kit overlay, the example's `App.jsx`/`data.js` as the answer) and runs the real build, the
real gate and the real `smoke_v2` + `smoke_crud` with the checks of the dev task that resembles it.
Proof: `logs/kit-fixtures.txt`.

| example | run as | build+gate+runtime | smoke |
|---|---|---|---|
| examples/ecommerce | dev-ecom-V1 | ok | **8/8** |
| examples/portfolio | dev-portfolio-1 | ok | **5/5** |
| examples/landing | dev-landing-1 | ok | **5/5** |
| examples/tasks | dev-tasks-1 | ok | **8/10 — C3 FAIL, C4 FAIL** |
| examples/lms | dev-lms-1 | ok | 6/6 — **C3 and C4 NOT_FOUND (excluded)** |

### C3 on `examples/tasks` — the row heuristic cannot see a kit DOM

`C3` = "click the first done control; the item's own text/class changes **and** the 'N left' counter
changes". The counter **does** change (`4 left → 3 left`), so the example's behaviour is correct.
`item_changed` is false because `smoke_crud._ROW_SIG_JS` looks for the row among `li,tr,article` —
and the kit renders **every** row as `div`/`section`. Measured on the built fixture:

```
document.querySelectorAll('li,tr,article') elements containing a checkbox or a button: 0
tags present: DIV, SECTION
```

So `item_changed` can **never** be true for any kit-based app, and C3 fails for every T run on
`dev-tasks-1` by construction.

### C4 on `examples/tasks` — state, not the app

`C4` passes CRUD-only (`base 5 → done_filter 2 → back 5`). It fails only in the full suite because
**S4 runs first and clicks every button**, including Delete and the filter tabs, leaving ~1 row; with
a single row the Done-filtered length equals the All length, so "length changes then returns" cannot
hold.

### C3/C4 on `examples/lms` — two more assumptions

* C3: the example correctly renders **"Seats left: 3"** (label first); `_SEAT_NUMS_JS` only matches
  `"3 seats left"` (number first) → NOT_FOUND.
* C4: `_CARD_TITLE_JS` looks for a heading inside `article,li,tr`; the kit's course cards are `div`s
  → NOT_FOUND.

`NOT_FOUND` is (by design) excluded from the applicable count, so a kit app is scored on a
**different denominator** than a plain-HTML app (lms: 3 counted instead of 5).

## 3. Why this blocks the stage rather than merely being "noted"

1. The affected cells (`dev-tasks-1`, `dev-lms-1`) are **inside the 21 runs the decision rule
   averages over**, and `dev-lms-1` is condition 3's subject.
2. The deviation is **not arm-neutral**: it depends on whether the *model* happened to emit semantic
   elements. C3 is unwinnable for a kit app; the denominator shrinks for a kit app. Scoring T and A1
   on the same cells would compare two different measuring instruments.
3. The brief forbids changing the checker, and forbids changing the kit — so there is no fix
   available to me inside this stage's rules.

## 4. What was NOT done

* **No model run** (0 of the 33 pre-registered runs). No `runs/T/` or `runs/T0/` directory exists.
* No `FROZEN.json`, no test task, no paid model, no further tuning of any arm.
* No checker, no kit file and no `runner/` file was modified.

## 5. Options, and my recommendation

| option | what it costs |
|---|---|
| **(a) Waive the kit-incompatible CRUD checks for the two new tasks, for every arm, in a pre-registered amendment** (and accept that the stored Stage-15 numbers for those cells can no longer be re-derived under the same rule) | keeps one checker, but changes the scoring rule after Stage 15's numbers were published |
| **(b) Authorise a new, separately-versioned CRUD checker** (e.g. `smoke_crud_v2`, generic over div-based rows, with its own fixture validation) applied to **all** arms from Stage 16 on | cleanest measurement, but Stage 15's `dev-tasks-1`/`dev-lms-1` numbers become a different instrument and must be labelled as such |
| **(c) Score the T-vs-A1 decision only on the cells where the checker is valid** (e-commerce, portfolio, landing = 15 of the 21 runs) and report the two CRUD cells descriptively | smallest change, but it amends the decision rule fixed in addendum 9 |
| **(d) Run as-is and report the defect alongside** | produces numbers that structurally understate one arm — not defensible |

**My recommendation: (b).** The defect is generic (a kit app is a *legitimate* React app; the checker
assumes `<li>`/`<article>` rows and "N seats left" word order), it will recur for any future arm that
shares components, and a versioned checker with its own pre-run fixture validation is the only option
that restores a like-for-like comparison without rewriting history — Stage 15's numbers simply get
labelled "smoke_crud v1".

**Everything is committed and nothing is lost:** the kit (hashed), the arms, the tests, the fixture
validator and its proof are all in the tree. Unblocking is one decision away.
