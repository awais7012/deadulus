# sys-generic experiment — baseline (n=5) vs sys-generic (n=5)

Facts only, from the saved records. No interpretation and no human metric.

Primary metrics exactly as pre-registered in `evaluation/sys-generic-plan.md`.
`valid` = builds + passes the TEMPLATE_DEFAULT gate + loads with no console/page error and no failed resource (strict 404 rule). `a1` = passed on attempt 1. `v2` = mean PASS count over the frozen v2 checks excluding E7. `not recorded` means the field is absent from the saved records, never 0.

## qwen2.5-coder-7b

| condition | n | valid apps | attempt-1 passes | v2 mean | E7 statuses | failure stages | avg input tok | avg output tok | avg wall s |
|---|---|---|---|---|---|---|---|---|---|
| baseline | 5 | 5/5 | 5/5 | 5.0/6 | NOT_FOUND, NOT_FOUND, PASS, PASS, PASS | none | 166.0 | 1076.5 | 99.6 |
| sys-generic | 5 | 5/5 | 5/5 | 6.0/6 | PASS, PASS, PASS, PASS, PASS | none | 388.0 | 1079.6 | 94.7 |

- baseline: v2 per valid artifact = 4/6, 3/6, 6/6, 6/6, 6/6
- sys-generic: v2 per valid artifact = 6/6, 6/6, 6/6, 6/6, 6/6

## qwen3-8b

| condition | n | valid apps | attempt-1 passes | v2 mean | E7 statuses | failure stages | avg input tok | avg output tok | avg wall s |
|---|---|---|---|---|---|---|---|---|---|
| baseline | 5 | 2/5 | 0/5 | 6.0/6 | PASS, PASS | extract | 6797.5 | 14371.5 | 1665.2 |
| sys-generic | 5 | 1/5 | 1/5 | 6.0/6 | NOT_FOUND | extract | 6508.0 | 8557.0 | 986.7 |

- baseline: v2 per valid artifact = 6/6, 6/6
- sys-generic: v2 per valid artifact = 6/6

## Notes on the records

- Baseline trials 1–3 come from the existing, unchanged `results-fixed/<model>/p3-storefront/`; trials 4–5 are the new `baseline-extra` runs.
- v2 and E7 for `sys-generic` and `baseline-extra` come from `evaluation/v2/results-sys/` and `evaluation/results-e7-sys/`; baseline v2/E7 come from the existing `evaluation/v2/results/` and `evaluation/results-e7/` files, where present.
