# R3B-AMENDMENT — **post-failure amendment, motivated by the R3 rejections**

Date 2026-11-24. Committed **before any call**. Local Ollama only (`qwen2.5-coder:7b`, 0.40.15); no network.

## Why
The monolithic R3 content run was REJECTED three times: the model returned the right top-level shape but a short
intro and fewer than 12 products, and a repair fixed one dimension while losing another. This amendment keeps the
same task and acceptance rules but **decomposes the content into small calls orchestrated by code**.

## Design
For each run, code makes:
1. **one meta call** → `{brand, headline, footer_tagline}`;
2. **one intro call** → `{intro}` (20-40 words);
3. **twelve product calls**, one per product. Each prompt states the **category to cover** (a fixed 12-slot sequence
   over the allowed categories) and the **names already used**, and asks for `{name, price, copy, category}`.

**Validation is the monolithic rule, applied per piece**: non-empty strings, length limits, intro 20-40 words, price
numeric > 0, copy ≤ 90 chars, category exactly the assigned one, unique names (code checks against names used so
far), no banned strings. **Up to 2 attempts per piece**; attempt 2 receives the verbatim validation error only.

## Assembly
Code assembles the content object, assigns ids (`shirt-01…12`), images (`shirts-01…12` from asset-search) and sizes
(`S/M/L/XL`, no stock). The model writes text only.

## Outcomes
Per piece and per run: **ACCEPTED** (valid on attempt 1) / **ACCEPTED_AFTER_REPAIR** (valid on attempt 2) /
**REJECTED** (invalid after 2). A run with **any REJECTED piece is not rendered** and is not counted as model
content. A run is ACCEPTED only if every piece is accepted (attempt 1 or 2).

## Runs
3 runs with the three fixed wordings A/B/C from `docs/LADDER-PROTOCOL.md` (seeds were shown not to vary output).

## Logging
Every call is a trace stage: `content.meta`, `content.intro`, `content.product.NN`, each with prompt hash, raw
output, tokens, duration, attempt number and the verbatim validation error. If a run is accepted it also records
`shop.build` and `shop.checks`. One viewer per run; one viewer is opened.

## Checks (accepted runs only)
The same 13 behaviour checks as Stage 6, run against a temp copy built with that run's content. If accepted, the
shop is served locally and opened. **No fallback content is ever rendered as model output.**

---

## Dated amendment — C06 and C08 reconciliation (2026-11-24, after the 6b checks)

The same check code was run in the same harness against (a) the fixture shop (`127.0.0.1:4120`, built from
`FIXTURE_PRODUCTS`) and (b) the r3b-content-A shop (`127.0.0.1:4130`, built from the model's accepted
`content.json`). Raw results: `evidence/r3b-reconcile.json`.

| check | fixture shop | r3b-A shop | verdict |
| --- | --- | --- | --- |
| C06 cart lines + total | **FAIL** (`lines: 0`, DOM "Your cart is empty.") | **FAIL** (same) | **check defect** — it opened an empty cart and demanded lines |
| C08 search changes the grid | **PASS** (12 → 11) | **FAIL** (12 → 12) | **shop difference**, not a check defect |

**C06 fixed (the check, not the shop):** it now seeds the cart by clicking the first card's ADD before opening
`/store/cart`; the assertion (`Total` present and at least one quantity control) is unchanged. Validated: the
**fixture build passes**, and a **mutant cart page that is forced empty fails**. 

**C08 left unchanged** because it passes on the fixture: the fixture's names include "Weekend Tee" (no letter
"a"), so the query `"a"` is selective there; every product name the model chose contains "a", so the same query
is non-selective and a working search legitimately returns all 12. That is a data-dependent limitation of the
query, recorded here rather than fixed by changing the check.

---

## Dated amendment — C08 made data-driven (2026-11-24, no model call)

The query was the literal `"a"`. It is now derived from the **first product's own name**: the first word of 4+
letters that does not appear in every visible name; the check asserts the grid shrinks **and** still contains a
product matching that word.

Validated with the same code in the same harness: **fixture PASS** (`"Everyday"`, 12 → 1), **r3b-content-A PASS**
(`"Classic"`, 12 → 3), **mutant "search ignored" FAIL** (12 → 12). Evidence: `evidence/r3b-c08.json`.

Re-ran the 13 checks for all three 6b runs from their **saved content** (no model call): A: 13/13, B: 13/13, C: 13/13.
Evidence: `evidence/ladder-runs/r3b-recheck.json`.
