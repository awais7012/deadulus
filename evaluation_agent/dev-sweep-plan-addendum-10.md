# Dev sweep plan — addendum 10 (Stage 16b): smoke_crud **v2**, and arm T unblocked

Addendum 9 pre-registered arms T and T0 and stopped before any model run, because `smoke_crud`
(v1) could not score a kit-built app: it looked for rows among `li,tr,article` (the kit renders every
row as a `div`, so C3 could never pass), expected "3 seats left" word order, needed a heading inside
`li/article` for the lms search check, and failed a filter test on the single-row page S4 leaves
behind. This addendum fixes the *instrument* — not the kit, not the assertion — and re-runs the
stage.

**No model run has happened for Stage 16 yet.** This addendum is committed before any T/T0 run.

## 1. `smoke_crud` v2 — same assertions, DOM-generic location

New file `evaluation_agent/smoke_crud_v2.py`. C1-C5 assert exactly what they asserted before. Only
*how an element is found* changes:

| v1 (what Stage 15 recorded) | v2 (from this stage) |
|---|---|
| row = `li,tr,article` containing a control | row = nearest ancestor whose **only** control of that kind is the one we walk up from — no tag names |
| done control = first checkbox, else first /done|complete/ button | **checkboxes win**; and a button labelled exactly `Done`/`Completed` is treated as a **filter tab**, never as a toggle |
| delete: click "first button inside the row" | the delete-ish control is **tagged** and clicked directly |
| seats: `(\d+)\s*seats?` ("3 seats left") | both orders — "3 seats left" **and** "Seats left: 3" |
| search box = the first text input | `input[type=search]`, else an input whose placeholder/label/name says search/find/filter/query, else the first text input |
| lms C4 counted *enrollable* cards | counts **every card** (Enroll or Unenroll), clears a leftover query first |
| C4 needed the page to already be in a discriminating state | C4 **establishes** it: at least two rows with a mixed done/not-done list; `lms` C1 frees an enrollable card if S4 enrolled them all |
| cannot proceed | `NOT_FOUND` — still not a pass, still excluded from the applicable count, and now reported for the two new tasks (the earlier `nf` field was an artefact of counting after the exclusion) |

Selection is by config: `smoke.crud_version` (`"v2"` in `config/agent_config.json`). **v1 stays in
the tree unmodified** and remains the checker recorded for Stages 15 and earlier; `smoke_v2.run_smoke`
takes `crud_version`, and `checks.run_smoke` defaults it from the config.

### Validation BEFORE any model run (both fixture sets)

* the four Stage-15 fixtures with v2 — **8/8 cases, exactly as v1** (good apps pass every check; the
  broken ones fail **only** C2), so v2 is a strict generalisation of v1 there;
* the five kit examples with v2 — **5/5**, and every check now runs (tasks **10/10**, lms **10/10**)
  where v1 gave tasks 8/10 and lms 6/6 with C3+C4 `NOT_FOUND`.

Proof: `logs/kit-fixtures.txt` (the blocker, then this resolution).

## 2. The stored Stage-15 runs are re-scored with v2 (offline, no model calls)

`evaluation_agent/rescore_crud_v2.py` re-measures every stored run on the two new tasks from its own
`final/dist` — **run trees are never touched** — and writes
`evaluation_agent/smoke-crud-v2-rescore.csv` (36 rows: v1 and v2 for 3 arms × 2 tasks × 3 trials).

| task | arm | v1 (stored) | v2 (re-measured) |
|---|---|---|---|
| dev-tasks-1 | A1 | 0.9000 | **1.0000** |
| dev-tasks-1 | B | 0.6333 | 0.7333 |
| dev-tasks-1 | K2 | 0.9333 | 0.9333 |
| dev-lms-1 | A1 | 0.9259 | **0.9667** |
| dev-lms-1 | B | 0.7460 | 0.8333 |
| dev-lms-1 | K2 | 0.8042 | 0.8857 |

Two consequences, both recorded rather than acted on: (a) part of what Stage 15 measured on the two
new tasks was a **checker artefact** — the A1 apps were perfect under v2; (b) the Stage-15 decision
is **unchanged**: K2 is still below A1 on `dev-lms-1` (0.8857 vs 0.9667, −0.081, beyond condition 3's
0.05). The e-commerce cells contain no C\* checks, so v1 and v2 are identical there and no
re-scoring is needed for them.

## 3. Arms, examples, runs — unchanged from addendum 9

T = A1 + kit + `KIT-USAGE.md` + one worked example chosen by the routed site type
(`ecommerce`/`portfolio`/`landing`, else `tasks`; **`examples/lms` is never injected**, so `dev-lms-1`
is a held-out genre). T0 = the same without the example. Disclosure unchanged: the dev tasks resemble
the examples, so **T's dev numbers are an upper bound for in-genre tasks**.

| phase | arm | tasks | trials | runs |
|---|---|---|---|---|
| P1 | **T** | dev-ecom-V1, V2, V3, dev-portfolio-1, dev-landing-1, dev-tasks-1, dev-lms-1 | 1-3 | **21** |
| P2 | **T0** | dev-ecom-V2, dev-portfolio-1, dev-tasks-1, dev-lms-1 | 1-3 | **12** |

Local Ollama **0.40.15**, `--set dev`, seeds = trial number, write-once, `--cooldown 20
--max-minutes 120`, version guard, `STOP` honoured. A1/K1/K2/B/D/A2 are **not** re-run: their stored
numbers stand (with the two new-task cells of A1/B/K2 also available in the v2 re-measurement above).

```bash
cd agent-system
../.venv/bin/python -m daedalus_agent batch --arms T --set dev \
    --tasks dev-ecom-V1,dev-ecom-V2,dev-ecom-V3,dev-portfolio-1,dev-landing-1,dev-tasks-1,dev-lms-1 \
    --trials 1,2,3 --cooldown 20 --max-minutes 120
../.venv/bin/python -m daedalus_agent batch --arms T0 --set dev \
    --tasks dev-ecom-V2,dev-portfolio-1,dev-tasks-1,dev-lms-1 \
    --trials 1,2,3 --cooldown 20 --max-minutes 120 --resume
```

## 4. Metrics (unchanged) and the scoring basis

`valid`, `smoke_fraction` (invalid = 0 in means), failure stage, error-catalog signature, calls,
tokens in/out, minutes, **kit-tamper attempts**, **example-similarity**. Descriptive only.

**Scoring basis, fixed now:** T's runs are measured live with **v2**; A1's comparison figures come
from its stored runs, re-measured with **v2** for the two CRUD cells and unchanged (no C\* checks) for
the e-commerce, portfolio and landing cells. Every cross-arm comparison in this stage is therefore
v2-for-v2.

## 5. Decision rule for the freeze — FIXED NOW

> Over the **21 P1 runs vs the 21 A1 runs on the same cells**:
> 1. T's mean `smoke_fraction` (invalid = 0) is **at least 0.05 higher** than A1's, **AND**
> 2. T's valid count is **at least A1's minus 1**, **AND**
> 3. on **`dev-lms-1` (held-out genre)** T's mean is **not lower than A1's by more than 0.05**.
>
> Otherwise **A1** is chosen. **T0 is reported as an ablation and is never chosen.**

Computed and reported only. **`FROZEN.json` is NOT written.** No test task, no paid model, no other
model, no further tuning of any arm.

## 6. Hashes

```
evaluation_agent/smoke_crud_v2.py            066d051e4db286e44e2b2c2cdbc84d2479d8e7d16c70d35c3391a565b68904d2
evaluation_agent/rescore_crud_v2.py          0b7d07958abe898070d1b3ecfbdd999d14dce4a45de2ff186cb6ae31fd8d7e3e
evaluation_agent/validate_crud_fixtures.py   527a1c2076f49e2b924d687d3469a2e8502416738850d7b70894275e0148185e
evaluation_agent/validate_kit_fixtures.py    4f5d115470e0e54407b72a64a95cd8ca1474083652f25396aa97364109cc2283
evaluation_agent/smoke-crud-v2-rescore.csv   7e40c1a67b7f72293a7cab43009bfa1eb902566e8bda2d5298c15d1da2be8f7a
agent-system/daedalus_agent/checks.py        6742f884ae7279b23a8b8d247e6a0a27fb08e74e4b766ce77932197304df78c1
agent-system/config/agent_config.json        e92e8499df68210140b395afd2b4b1e95169439cc714c17f912d85918be23afd
```

`smoke_crud.py` (v1) is **unchanged**: sha256 `92fa4cf1b171c97ff6eb820b89153d94a6a9fe504728fd4b5507953b7e310d2d`.
The kit's 15 files are unchanged from addendum 9 (hashes there), and `runner/` is untouched.
