# sys-domain experiment — pre-registered plan and metrics

**Frozen before the first generation.** `evaluation/sys-domain-plan.sha256` holds the sha256 of this
file as written. Committed to git before any generation. Date: 2026-10-26.

## Question

Does a *domain* system prompt (concrete storefront structure, visual system and behaviour rules)
help `qwen2.5-coder:7b` build e-commerce apps, compared with no system prompt — and does any gain
generalise to product domains the system prompt never mentions?

## Conditions

| condition | first message | rest |
|---|---|---|
| **B** | one `HumanMessage` = the variant prompt | identical to the baseline |
| **D** | `SystemMessage(sys-domain)` then the same `HumanMessage` | system message kept on repair attempts |

Everything else identical to the p3 local React runs: `temperature=0.2`, `num_ctx=12288`,
`num_predict=8192`, `seed = trial number`, the same extractor, the same TEMPLATE_DEFAULT gate, the
same strict 404 rule, 3-attempt repair loop fed the verbatim mechanical error only, pinned Ollama
0.40.8, the same pristine Vite React scaffold, `ollama stop` on completion.

**Model:** `qwen2.5-coder:7b` only. No qwen3, no paid models.

## Variants (config/prompts_v2set.json)

Each variant text is p3's wording adapted to the product domain plus p3's react output-format
section copied verbatim. **In-domain = V1–V3** (the system prompt describes a storefront in the same
style as these). **Held-out = V4–V5** (domains and extra requirements it never mentions).

| id | domain | fields | extra requirement | chars | sha256 |
|---|---|---|---|---|---|
| V1 | coffee shop | name, roast level (light/medium/dark), weight, price | roast-level filter chips | 770 | `77ba9e71…` |
| V2 | sneaker store | name, brand, price, available sizes | must pick a size before add to cart; cart line shows size | 788 | `4daca4d5…` |
| V3 | bookstore | title, author, genre, rating, price | search by title/author + sort-by-price toggle | 758 | `31167206…` |
| V4 | plant shop | name, light need (low/medium/bright), price | category filter + wishlist heart with header count | 812 | `8e86ea68…` |
| V5 | gadget store | name, short specs, price, stock | "Sold out" cannot be added; cart qty can't exceed stock | 792 | `98c06006…` |

`config/prompts_v2set.json` file sha256: `be23db14a7bddad007c4f0fcc25bb1dbdd30a57de9598d64c9b5b8772b352b0a`

## The system prompt (id `sys-domain`, config/system_prompts.json)

- **sha256: `f128f5cdcb94fa9789e833e1f796aa8a18a2aaee982a8bddb84be6dc8b64c8e1`**
- 1937 characters, 21 lines, no trailing newline.

## Seeds and order

Trials 1, 2, 3 per variant per condition (seed = trial number), 5 variants × 2 conditions × 3 = **30
generations**. Order is **interleaved** (V1-B-t1, V1-D-t1, V1-B-t2, V1-D-t2, V1-B-t3, V1-D-t3, then
V2, …) so a crash leaves balanced cells. 20 s sleep between generations. Sequential: one generation
at a time.

## Metrics

Per variant set (in-domain V1–V3, held-out V4–V5), for each condition:

- **(a) valid apps** — extracted, builds, passes the TEMPLATE_DEFAULT gate, loads with no console
  error, no page error, no failed request and no HTTP ≥ 400 (the baseline's `passed` definition).
- **(b) attempt-1 passes** — trials whose first attempt passed the mechanical check.
- **(c) smoke-check mean** — mean of the 0–5 smoke score over valid apps (checks below).
- **(d) human UI/UX median** — from the blind pack, 1–5 scales. Collected, not computed here.

All denominators are stated explicitly. **n = 3 per cell is descriptive only; ceilings may hide
effects** (B may already be near the maximum, which compresses any difference).

### Smoke checks (variant-agnostic, score 0–5 = number passed)

Applied to every valid app:

1. the app mounts with no console errors;
2. at least 6 product cards render;
3. "add to cart" on a card changes a visible cart count;
4. the cart total contains no NaN and no undefined;
5. removing the item reduces the count.

Selectors are generic (button/label text and structure), never variant-specific. A check that cannot
be evaluated is recorded as **NOT_FOUND and does not count as a pass** (it lowers the score); it is
never silently treated as a failure of the app either — the status is recorded per check.

## Pre-registered decision rule

Compare D against B on the **held-out** set (V4–V5):

- **HELPFUL** — valid apps not lower than B **and** smoke-check mean not lower than B **and** median
  human UI higher than B by **≥ 1 point** on the 1–5 scale.
- **HARMFUL** — mirrored: valid apps lower than B by **≥ 2 of 6** **or** median human UI lower than B
  by **≥ 1 point**.
- Otherwise **NO CLEAR EFFECT**.

In-domain and held-out are reported separately. The decision rule is applied only to held-out; the
in-domain numbers are reported alongside for contrast.

## What may not change after seeing results

No metric may be added, removed or redefined once generation starts. Specifically: no re-scoring, no
re-run of a failed or truncated trial, no hand-editing of any generated file, and no threshold or
agreement metric invented afterwards. A truncated response, a TIMEOUT, an infrastructure error, a
template-default build and an extraction failure are all results: recorded and counted.

## Stop conditions (log, then stop)

- Ollama server version differs from `0.40.8` before the stage or after any generation.
- Any result file would be overwritten.
- Free disk below 5 GB.
- Three consecutive generations crash.
