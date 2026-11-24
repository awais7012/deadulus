# SHIRT PART 6 PROTOCOL — written and committed before any run

Date 2026-11-24 · branch `feature/shirt-slot-test` · local Ollama only (`qwen2.5-coder:7b`, pin 0.40.15).

## What this tests, and what it does not

**Tested:** can the local 7B produce the **content object** that the Part 3 filler accepts (brand, headline,
intro, and 3 products: name, price, one-line copy)? Templates, slots, assets and rendering are all code.

**NOT tested:** the 7B building a website, choosing components, choosing assets, or writing JSX. It writes
text fields only. Assets are selected by `scripts/lib/asset-search.mjs`, never by the model.

## Fixed prompt (one version; no tuning afterwards)

System: `You are a content writer for a small online shop. Reply with ONE JSON object only, no prose, no markdown fences.`

User (identical for every run except `{REQUEST}`):

```
Write the storefront content for this request:
{REQUEST}

Return exactly this JSON shape:
{"brand": string, "headline": string, "intro": string,
 "products": [{"name": string, "price": number, "copy": string}]}

Rules:
- exactly 3 products, each with a name, a numeric price in USD (no currency symbol), and a one-line copy (max 90 characters);
- all strings non-empty; headline max 60 characters; intro 20-40 words;
- do not reuse any of these strings: Kestrel, Vapor Pace, Onyx, Trail, Cloud, Cobalt, pottery, seed-footwear, XYZ, Everyday Oxford, Weekend Tee, Field Shirt;
- no reviews, ratings, stock counts, shipping promises or discounts.
```

Requests: **shirt** = `Make an e-commerce website for a shirt shop.` · **sneaker control** = the verbatim
request recorded in `docs/SHIRT-TEST-SPEC.md`.

Settings: `temperature 0`, `num_ctx 4096`, `num_predict 600`, seeds **1, 2, 3**, `stream:false`.

## Validation (the acceptance rule)

Valid iff: parses as JSON; top-level keys exactly `brand, headline, intro, products`; `products` has exactly
3 entries with keys `name, price, copy`; every string non-empty and trimmed; `headline` ≤ 60 chars; `copy`
≤ 90 chars; `price` is a number (or numeric string converted) > 0; no banned substring from the prompt's
list (case-insensitive).

**Max 2 attempts per run.** Attempt 2 receives the same user prompt plus `VALIDATION ERROR: {verbatim error}`
and nothing else (the A1 repair-loop rule). No other feedback, no examples.

## Outcome labels (fixed now)

| label | meaning |
| --- | --- |
| **ACCEPTED** | valid on attempt 1 |
| **ACCEPTED_AFTER_REPAIR** | invalid on attempt 1, valid on attempt 2 |
| **REJECTED** | still invalid after attempt 2 |

A REJECTED run is **not** rendered and **not** counted as model output. A fallback render is not produced.

## Runs and storage

6 runs under `evidence/part6-runs/<request>-seed<N>/` (write-once): `attempt-1.prompt.txt`,
`attempt-1.response.txt`, optional `attempt-2.*`, `validation.json`, `run.json` (label, tokens, seconds).
Accepted runs are then filled, built, rendered at 375/1280 with **shuffled screenshot names**; the mapping
lives in `evidence/part6-shots/MAPPING.json`, which the student opens only after blind scoring.

Criterion (d) stays **not measured (stub)**. No inferential claims; n = 3 per request; exploratory.
