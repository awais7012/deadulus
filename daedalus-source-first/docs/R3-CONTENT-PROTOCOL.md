# R3 CONTENT PROTOCOL — fixed before any model run

Date 2026-11-24. Local Ollama only (`qwen2.5-coder:7b`, 0.40.15). No network, no paid calls.

## What R3 tests
The code-assembled shop is the ceiling: templates, components, cart and pages are code. The model writes **only**
the content object. This run measures whether the 7B can produce that object in the accepted schema.

## Fixed prompt (one version)
System: `You are a content writer for an online shirt shop. Reply with ONE JSON object only, no prose, no markdown fences.`

User:
```
Write the storefront content for this request:
{REQUEST}

Return exactly:
{"brand": string, "headline": string, "intro": string, "footer_tagline": string,
 "products": [{"name": string, "price": number, "copy": string, "category": string}]}

Rules:
- exactly 12 products; unique names; price is a number in USD (no symbol); copy <= 90 chars; category is one of
  oxford, tee, flannel, poplin, chambray, linen, overshirt, henley, camp, knit;
- brand <= 24 chars; headline <= 60; intro 20-40 words; footer_tagline <= 80;
- do not reuse: Kestrel, Vapor Pace, Onyx, Trail, Cloud, Cobalt, pottery, seed-footwear;
- no reviews, ratings, stock, shipping or discounts.
```
Settings: temperature 0, num_ctx 4096, num_predict 900. Max **2 attempts**; attempt 2 receives the same prompt plus
`VALIDATION ERROR: {verbatim error}` and nothing else.

## Validation (acceptance rule)
Parses as JSON (fences stripped); keys exactly `brand, headline, intro, footer_tagline, products`; 12 products with
keys `name, price, copy, category`; all strings non-empty; unique product names; price numeric > 0; lengths within
the limits; category in the allowed set; no banned substring. Failure text is returned verbatim for attempt 2.

## Outcomes
**ACCEPTED** (valid attempt 1) · **ACCEPTED_AFTER_REPAIR** (valid attempt 2) · **REJECTED** (invalid after 2). A
REJECTED run is not rendered and never counted as model output.

## Code assigns, the model does not
Ids (`shirt-01…12`), images (`shirts-01…12` from asset-search), sizes (`S/M/L/XL`, no stock) and the component props.

## Seed probe
Three identical calls with `options.seed` 1/2/3. If the raw outputs are byte-identical, seeds do not vary the model's
output here and the three runs use the three fixed wordings from `docs/LADDER-PROTOCOL.md` instead.
