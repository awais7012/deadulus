# D1b-B — corrected evaluation of the saved artifact (no regeneration)

The generation and build in `attempt-01` are valid: `tsc` passed and `vite build` passed
(`attempt-01/build.log`). The browser stage produced no checks because of an **instrument defect**,
not a model failure. Two instrument bugs were found and fixed in `scripts/verify_generated.py`:

1. **Query ordering.** The verifier read the `products` table immediately after `reset-db` (which
   drops tables) and before starting the API server that migrates and seeds. The query threw and the
   verifier exited before writing a report. Fixed: start the server, wait for health, then query.
2. **Relative project path.** A relative `--project` produced a relative `WEB_DIST`, so Express
   `res.sendFile` returned 500. Fixed: `Path.resolve()` the project.

The corrected verifier was then re-run against the **preserved** artifact
(`generated-projects/d1b-b/project`) with **no new model call**. Raw output below
(`attempt-01-reeval/report.json`):

```
PASS  page renders content
PASS  catalogue API used (GET /api/products 2xx)
PASS  product menu shows catalogue items
PASS  navigation present (2+ links)
PASS  call-to-action button present
PASS  product descriptions present
PASS  no horizontal overflow at 375px
PASS  no horizontal overflow at 768px
PASS  no horizontal overflow at 1280px
9/9 generated-page checks passed
```

Screenshot `attempt-01-reeval/generated-1280.png` was visually confirmed: a rendered catalogue of six
MySQL-backed products (badges, descriptions, prices, Add buttons, responsive grid, app header/footer).

## Honest qualification

The 9 structural checks pass, but the **user-requirement coverage is 4/5**: the animated call-to-action
was **not** produced — Qwen used `ProductCatalogue` (correctly) but did not use the available
`MagneticButton`, and there is no restaurant hero/headline. The page is a working catalogue, not a
complete restaurant site. This is reported as such, not as full success.
