# Routing audit — every task in `agent-system/tasks/`

Read-only diagnosis (no model calls, no code change). The router
(`daedalus_agent/router.py`, config `config/site_types.json`) is a **deterministic keyword
match**: every keyword of every site type is a plain **substring** test against the lower-cased
task text, the type with the most matches wins, ties go to `precedence` order
(`ecommerce, dashboard, portfolio, landing, blog`), and a total score of 0 falls back to
`other` → `site-generic`. The router always adds the four `design-*` playbooks and the
`behaviour-*` playbooks listed for the chosen type.

Reproduce: `python tools_cli/…` does not cover this; the audit was run directly against
`router.route(task["prompt"])` for the 7 task files (a scratch script, not committed).

## Each task → routed playbooks and keywords

| task | set | declares | routed | site playbook | matched keywords | score |
|---|---|---|---|---|---|---|
| dev-ecom-V1 | dev | ecommerce | ecommerce | `site-ecommerce` | shop, store, storefront, cart, product, products, e-commerce, price | 8 |
| dev-ecom-V2 | dev | ecommerce | ecommerce | `site-ecommerce` | store, storefront, cart, product, products, e-commerce, price | 7 |
| dev-ecom-V3 | dev | ecommerce | ecommerce | `site-ecommerce` | store, storefront, cart, product, products, e-commerce, price, order | 8 |
| dev-portfolio-1 | dev | portfolio | portfolio | `site-portfolio` | portfolio, personal, projects, freelance | 4 |
| dev-landing-1 | dev | landing | landing | `site-landing` | landing, landing page, signup, hero | 4 |
| test-ecom-V4 | test | ecommerce | ecommerce | `site-ecommerce` | shop, store, storefront, cart, product, products, e-commerce, price | 8 |
| test-ecom-V5 | test | ecommerce | ecommerce | `site-ecommerce` | store, storefront, cart, product, products, e-commerce, price, stock | 8 |

Full playbook list per task (deduped, in injection order):

| task | playbooks |
|---|---|
| dev-ecom-V1/V2/V3, test-ecom-V4/V5 | `site-ecommerce`, `design-layout`, `design-typography`, `design-responsive`, `design-colour`, `behaviour-state`, `behaviour-forms`, `behaviour-states` (8) |
| dev-portfolio-1 | `site-portfolio`, `design-layout`, `design-typography`, `design-responsive`, `design-colour`, `behaviour-state`, `behaviour-forms` (7) |
| dev-landing-1 | `site-landing`, `design-layout`, `design-typography`, `design-responsive`, `design-colour`, `behaviour-state`, `behaviour-forms` (7) |

**Every task routes to the site type it declares, and exactly one `site-*` playbook is selected
in every case.** No task needed the fallback.

## Flags

### No site-type playbook — none
No task scored 0, so `site-generic` (the fallback and the `blog` playbook) was never selected and
`site_type=other` never occurred. The fallback path is therefore **untested by any task in the
repo**.

### Conflicting (more than one site type scores > 0) — 4 of 7 tasks
| task | winner | other type | keyword that matched | where it came from in the prompt |
|---|---|---|---|---|
| dev-ecom-V1 | ecommerce 8 | dashboard 1 | `panel` | "…a cart **panel** where quantity can be increased…" |
| dev-ecom-V2 | ecommerce 7 | dashboard 1 | `panel` | same sentence |
| dev-ecom-V3 | ecommerce 8 | dashboard 1 | `panel` | same sentence |
| test-ecom-V4 / V5 | ecommerce 8 | dashboard 1 | `panel` | same sentence |
| dev-portfolio-1 | portfolio 4 | landing 1 | `hero` | "include a **hero** with her name and a tagline…" |

`panel` (dashboard) and `hero` (landing) are legitimate words in an e-commerce/portfolio prompt,
so these are **cross-type keyword collisions**: `panel` belongs to the *dashboard* list, yet the
cart panel is a core e-commerce element. Harmless in outcome here — the winner leads 4-8 to 1, and
**no task produced a tie**, so `precedence` never actually decided anything. It is one prompt
revision away from mattering (e.g. a dashboard task that mentions "cart" once).

### Substring false positives — 1 real, 2 benign
The match is `keyword in text`, not word-boundary, so:

* **real false positive:** `dev-ecom-V3` scores `order` from "…sort-by-price toggle **reorders** the
  grid…". The keyword list has `order`; "reorders" is a different word. (+1 to the ecommerce score.)
* benign double counts: `store` inside "**store**front" and `product` inside "**product**s" — both
  of those are also keywords, so the score is inflated by 1 twice without any effect.

(No other matched keyword was a substring-only hit: `cart`, `price`, `hero`, `panel`, `stock`,
`portfolio`… all appear as whole words.)

### Unrelated playbooks — none
Every selected playbook is either the routed `site-*` playbook, one of the four `design-*`, or one
of the `behaviour-*` listed for that site type in `behaviour_by_type`. Nothing was injected that
does not belong to the routed type.

### Playbooks never selected — 2 of 12
| playbook | why |
|---|---|
| `site-dashboard` | no task routes to `dashboard`; only keyword collisions put it on the scoreboard |
| `site-generic` | it is the fallback **and** the `blog` playbook; no task is a blog and none fell back |

Also never exercised: `behaviour-states` is selected **only** for ecommerce/dashboard, and
`site_types.json`'s `"blog"` type, `smoke_sections`, and the router's `smoke_check` field are not
used by anything — `smoke_check`/`smoke_sections` are computed (or simply declared) and never read;
the smoke suite picks its checks from `site_type` (`CORE + ECOM`), not from this config.

## Finding that changes what "the routed playbooks" means for arm A2

`arms.py::_run_a2` does:

```python
playbooks = (plan or {}).get("playbooks") or state.route["playbooks"]
```

so **for A2 the planner's list overrides the router's**. In all five A2 sweep runs the plan
echoed the routed list minus one:

| run | router | plan | missing from the plan |
|---|---|---|---|
| A2/dev-ecom-V1/t1 | 8 | 7 | `behaviour-states` |
| A2/dev-ecom-V1/t2 | 8 | 7 | `behaviour-states` |
| A2/dev-ecom-V1/t3 | 8 | 7 | `behaviour-states` |
| A2/dev-ecom-V2/t1 | 8 | 7 | `behaviour-states` |
| A2/dev-ecom-V2/t2 | 8 | 7 | `behaviour-states` |

`playbook_inject` confirms the coder received 7 playbooks, without `behaviour-states`. So the
router's selection is **advisory for A2**, and A2 systematically injected one playbook less than
the audit table above says. Arms A1/B/D use `state.route["playbooks"]` directly and are unaffected.

## Recommendations (no change made in this stage)

1. Match on word boundaries (`\b`) instead of substrings, or at least drop the collision keywords
   that belong to another site type's domain (`panel`, `hero`) — they fire on every e-commerce and
   portfolio prompt respectively.
2. Give the winner a margin rule (e.g. require `best >= 2 * runner_up`) and log
   "ambiguous" instead of silently taking the max, so a collision becomes visible in the trace.
3. Either validate the plan's `playbooks` against the route in A2, or drop the field from the
   schema — today the planner can silently change the injected set (it did, 5 of 5 times).
4. Delete `smoke_check`/`smoke_sections` from `site_types.json` or make the smoke suite read them;
   right now they are dead config that reads like it drives the checks.
5. `site-dashboard` and `site-generic` are unreachable with the current task set; `site-generic`
   is only reachable through the fallback, which no task exercises. The `blog` type is dead.
