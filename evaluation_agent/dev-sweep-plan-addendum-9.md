# Dev sweep plan — addendum 9 (Stage 16): the fixed-template arms T and T0

**STATUS: pre-registered, but NOT executed — the stage is BLOCKED at the pre-run fixture gate.**
No model run happened under this addendum. The reason is recorded in
`agent-system/STAGE16-RESULTS.md` and in `logs/kit-fixtures.txt`: one of the kit's own worked
examples fails a `smoke_crud` check, which the Stage 16 brief defines as "the checker or the
integration is wrong: report which check and why, and STOP; do not change any checker". The
diagnosis is a checker/kit DOM incompatibility (§0), not a defect in the kit's behaviour.

`dev-sweep-plan.md` and addenda 1-8 are unchanged. No arm config is modified: T and T0 live in the
new module `daedalus_agent/arm_kit.py`, and A1's router, playbooks, prompt, repair loop, caps,
checks and smoke are used exactly as A1 uses them.

## 0. Why the stage stopped before running (the honest note)

The five hand-written kit examples were put through the real build, gate and both smoke suites
(`logs/kit-fixtures.txt`). Four pass everything. `examples/tasks` fails **C3**, and `examples/lms`
silently loses C3 and C4 as NOT_FOUND — both because `smoke_crud`'s heuristics assume a plain-HTML
DOM:

| symptom | measured cause |
|---|---|
| `tasks` C3 FAIL (counter moves 4 left → 3 left, so the app is right) | `smoke_crud._ROW_SIG_JS` looks for the row among `li,tr,article`; the kit renders **every** row as `div`/`section` (`document.querySelectorAll('li,tr,article')` matching elements = **0**) |
| `tasks` C4 FAIL (only in the full suite; passes CRUD-only: 5 → 2 → 5) | S4 clicks every button first, deleting the sample rows; with one row left the Done-filtered count equals the All count |
| `lms` C3 NOT_FOUND | the example renders "Seats left: 3" (label first); `_SEAT_NUMS_JS` only matches "3 seats left" (number first) |
| `lms` C4 NOT_FOUND | `_CARD_TITLE_JS` looks for a heading inside `article,li,tr`; the kit's cards are `div`s |

Because NOT_FOUND is excluded from the applicable count, a kit app is scored on a **different
denominator** from a plain-HTML app. The deviation is therefore **not arm-neutral**, and it lands
inside the 21 cells the decision rule below averages over. Changing the checker is forbidden, and
changing the kit is forbidden, so the stage stops here rather than publish numbers that would
mis-score one arm.

## 1. Arms

* **T** = A1 (same router, same playbooks, same generic prompt) **+ the project kit + KIT-USAGE.md
  + exactly one worked example chosen by the routed site type**:
  `ecommerce -> examples/ecommerce`, `portfolio -> examples/portfolio`, `landing -> examples/landing`,
  anything else (`other`) `-> examples/tasks`.
  **`examples/lms` is never injected** — it exists only as a fixture, so `dev-lms-1` is a held-out
  genre for T (the model must adapt the tasks example).
* **T0** = A1 **+ the kit + KIT-USAGE.md, no example** — the ablation that separates "the kit" from
  "copying the example".

The project a T/T0 run sees is the normal starter with the kit overlaid: `src/kit.jsx`, `src/kit.css`,
`src/index.css` and the kit's placeholder `src/App.jsx`. The model may write only `src/App.jsx`,
`src/data.js` and `src/index.css`; `src/kit.jsx`, `src/kit.css` and `src/main.jsx` are restored
byte-for-byte after every answer and each attempt to write one is logged as a `kit_tamper` event.

The TEMPLATE_DEFAULT gate compares `src/App.jsx` against the **kit's** placeholder, so an unchanged
placeholder fails exactly like the unchanged starter page did. The frozen gate was already
parameterised by `template_dir`, so **no file in `runner/` was edited** — the new module composes
`starter + kit` as a template dir and passes it in.

## 2. Disclosure (recorded before any run)

The worked examples resemble the dev-task genres (shop, portfolio, landing, CRUD). The test tasks
will include genres without an example. **Dev results for T are therefore an upper bound for
in-genre tasks.** `examples/lms` is deliberately withheld so at least one dev genre is held out.

## 3. Runs (pre-registered; NOT executed — see §0)

Local Ollama **0.40.15**, `--set dev`, seeds = trial number, write-once, `--cooldown 20
--max-minutes 120`, version guard, `STOP` honoured.

| phase | arms | tasks | trials | runs |
|---|---|---|---|---|
| P1 | **T** | dev-ecom-V1, V2, V3, dev-portfolio-1, dev-landing-1, dev-tasks-1, dev-lms-1 | 1-3 | **21** |
| P2 | **T0** | dev-ecom-V2, dev-portfolio-1, dev-tasks-1, dev-lms-1 | 1-3 | **12** |

Comparison baseline: the existing A1 runs on the same tasks and trials. **A1, K1, K2, B, D and A2
are not re-run.**

```bash
cd agent-system
../.venv/bin/python -m daedalus_agent batch --arms T --set dev \
    --tasks dev-ecom-V1,dev-ecom-V2,dev-ecom-V3,dev-portfolio-1,dev-landing-1,dev-tasks-1,dev-lms-1 \
    --trials 1,2,3 --cooldown 20 --max-minutes 120
../.venv/bin/python -m daedalus_agent batch --arms T0 --set dev \
    --tasks dev-ecom-V2,dev-portfolio-1,dev-tasks-1,dev-lms-1 \
    --trials 1,2,3 --cooldown 20 --max-minutes 120 --resume
```

## 4. Metrics per run

`valid`, `smoke_fraction` (invalid = 0 in means), failure stage, error-catalog signature, calls,
tokens in/out, minutes, **kit-tamper attempts** and **example-similarity** (the fraction of the
model's non-blank `App.jsx` lines that appear verbatim in the injected example's `App.jsx`).
Descriptive only.

## 5. Decision rule for the freeze — FIXED NOW (and not computed, because the runs did not happen)

> Over the **21 P1 runs vs the 21 A1 runs on the same cells**:
> 1. T's mean `smoke_fraction` (invalid = 0) is **at least 0.05 higher** than A1's, **AND**
> 2. T's valid count is **at least A1's minus 1**, **AND**
> 3. on **`dev-lms-1` (held-out genre)** T's mean is **not lower than A1's by more than 0.05**.
>
> Otherwise **A1** is chosen. **T0 is reported as an ablation and is never chosen.**

The decision is only computed and reported. **`FROZEN.json` is NOT written in this stage.**

## 6. Hashes

### The kit, byte-for-byte from `daedalus-kit.zip` (`templates/daedalus-kit/`)

```
KIT-USAGE.md                  81aba9e29848f1e939ecd826ba0777207c2190ca197c25a6f5ed3fdd78bc5490
src/App.jsx                   9ce1bf26250b250c09b1af1718ab21fb0620347b524b224ffa88fd0543b1addd
src/index.css                 02f59e40a12f7e6f2e5cfba3e124996e72ad604236505e940be879376f1b46ea
src/kit.css                   9fd9f3ced139d68cffd9ee95cc7155bcbff8a272ccbddf7d4949c038c32472a5
src/kit.jsx                   be5966656c9b54fe94fa8c454096332f9d19a2058d14ec9be045187568be179a
examples/ecommerce/App.jsx    1840654d7a857bf1d974c38780f44cdace48ff2841b54638928e713ab631f1d7
examples/ecommerce/data.js    dc2e2d9f39bb8e73e9400a843e25e5bc51832467137f0d8687d6b5382c39f0a5
examples/portfolio/App.jsx    448a6d1cf45a892e4793cab6bc00b65a3ce059d8d2d6386a7d5503f40cb0fa84
examples/portfolio/data.js    3b91d660b410f184fb88355cab9ed03c9a59e2a72aa5c45fb0de2211171bfc85
examples/landing/App.jsx      7454748ec0363f873ecd4f268f1d1c192af4755d43896e8d53c34cf6637e5713
examples/landing/data.js      a22f6eb06855fb12445a2d719acb05ae16cb328bb3520e66baae89005ad8054a
examples/tasks/App.jsx        065144543116953fc7415ea3739cfab132835ff9f306275ee823c0aca642c5e9
examples/tasks/data.js        e7366b36ee247badb84444f0347df38fd3916e1058fd579b8a3cf7f3285da22e
examples/lms/App.jsx          efa67c2cdaf77218521e658032fd2e144a88124f70efc4f4d8bce9428953ebc7
examples/lms/data.js          d6175d2dedbda1b6407449c94e4c61fb8032b42fcf6c28be76cb42426a3c30ec
```

### The new code

```
daedalus_agent/arm_kit.py          08efb4a6c6b5bfe6ff4843f9527179046ecce03a9a515952f8e6461f14719b36
daedalus_agent/arms.py             2887f4d9063e9c5b76e905e1dbb64deacd749e11a79e6ee6b62117a55265a6f5
daedalus_agent/trace.py            99f8cd2440eb1f269c4b04eb5befdb35206feeef2904027fca58b950f31ef4f9
evaluation_agent/validate_kit_fixtures.py  8b45674e4f19859e691dd019400bdf770336a7e656db547bf6572602ccf72228
tests/test_stage16.py              092b354947ff9271187fd69703956b679ece8987081d859100ff2619b15d38a2
```

## 7. How to unblock

Either the user waives the C3/C4 kit incompatibility with a **pre-registered amendment** (for example:
score `dev-tasks-1` and `dev-lms-1` for **all** arms with the affected check excluded, accepting that
the stored Stage-15 numbers cannot be re-derived under the same rule), or the user authorises a
**new, separately-versioned** CRUD checker with its own fixture validation — which would also
mis-align the earlier stages' numbers, since every arm is scored by the same frozen checker today.
Both are scoring decisions and therefore the user's call, not mine.
