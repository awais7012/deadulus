# sys-domain experiment — addendum 2 (Ollama version amendment)

**Pre-registered before any generation on 0.40.11.** `evaluation/sys-domain-plan-addendum-2.md.sha256`
holds the sha256 of this file as written. Committed before the first resumed generation. Date: 2026-10-26.

## What happened

Ollama auto-updated **0.40.8 → 0.40.11** during the thermal pause between the first run and the
resume. The pre-registered stop condition in `evaluation/sys-domain-plan.md` fired on resume and
aborted the stage before any generation. This addendum amends that condition for this stage only.

## Which cells ran on which build

| set | cells | Ollama build |
|---|---|---|
| V1-B-t1..t3, V1-D-t1..t3 | 6 | 0.40.8 |
| V2-B-t1..t3, V2-D-t1..t3 | 6 | 0.40.8 |
| V3-B-t1..t3, V3-D-t1..t3 | 6 | 0.40.8 |
| V4-B-t1 | 1 | 0.40.8 |
| **all remaining cells** (V4-B-t1 regenerated, V4-B-t2..t3, V4-D-t1..t3, V5-B-t1..t3, V5-D-t1..t3) | 11 | 0.40.11 |

**19 cells were generated on 0.40.8** (all of V1, V2, V3, plus V4-B-t1). Every remaining cell runs
on **0.40.11**.

## Amendments

1. **Version pin.** The pinned version for the resumed cells is changed to **0.40.11**, explicitly.
   The pin is **not removed**: the driver still compares the live `/api/version` against a pinned
   value before the stage and after every trial, and it still aborts on drift. The pinned value is
   now recorded per cell alongside the observed version.
2. **Held-out comparability.** The decision rule compares **B vs D within the held-out set** (V4,
   V5). Both conditions of the held-out set run on **0.40.11**, so the B-vs-D comparison inside the
   held-out set is made on a single build and is internally valid.
3. **V4-B-t1.** Its 0.40.8 run is **regenerated on 0.40.11**. The original is **kept** on disk as a
   labelled extra under `results-sys-domain/V4/B/extra-0.40.8-trial-1/` and is **excluded from all
   analysis** — it is not in the 30 cells, not in any table, and not in the blind pack.
4. **In-domain vs held-out.** The in-domain set (V1–V3) is on **0.40.8** and the held-out set (V4–V5)
   is on **0.40.11**. **The two sets are on different builds and must be reported as such.** No
   cross-set comparison of absolute numbers is made; only B-vs-D within a set is compared.
5. **Drift probe.** V1-B-t1 and V1-D-t1 are regenerated on 0.40.11 with the same seeds and settings
   into `results-sysdomain-probe/`, a separate tree that is **never mixed into analysis**. It exists
   to measure how much 0.40.11 changes the output for an otherwise identical request. Reported in
   `logs/challenges.md`.

## Unchanged

Every generation setting is unchanged: `qwen2.5-coder:7b`, temperature 0.2, `num_ctx` 12288,
`num_predict` 8192, seed = trial number, the `sys-domain` system prompt (sha256
`f128f5cdcb94fa9789e833e1f796aa8a18a2aaee982a8bddb84be6dc8b64c8e1`), the variant prompts
(`config/prompts_v2set.json`, file sha256
`be23db14a7bddad007c4f0fcc25bb1dbdd30a57de9598d64c9b5b8772b352b0a`), the extractor, the
TEMPLATE_DEFAULT gate, the strict 404 rule, the 3-attempt repair loop with the verbatim mechanical
error only, and the 20 s pause between generations.

## Metrics, decision rule and other stop conditions

Unchanged from `evaluation/sys-domain-plan.md`. The decision rule is applied to the held-out set
only. All other stop conditions remain in force and this stage stops on any of them:

- any result file would be overwritten;
- free disk below 5 GB;
- three consecutive generations crash;
- any harness failure that cannot be recorded.

If a generation takes more than **2×** its matching in-domain time, that is **logged but is not a
stop condition** — wall times in the resumed cells may differ because the machine started cooler.

## Thermal note

The stage was interrupted once, after V4-B-t1, because the laptop was overheating. The resumed cells
start from a cooler machine, so their generation wall times may be shorter than they would have been
in one continuous run. Seeds and settings are unchanged, so this affects timing only.
