# Gate D.1c — fair constrained-composition comparison (report)

**Both arms succeeded on the first attempt (0 repairs, 9/9 structural checks).** This is an
**exploratory paired experiment**: it does **not** show retrieval superiority. The verified blocks
were available in D1c-B but **neither arm used them**.

- Pre-registration (frozen before inference): `experiments/gate-d1c/PRE_REGISTRATION.md`, sha256
  `f99ff18e1ee42f56b9b2a818138892095b895f89a2d8274a00722dfd5a5a261f` (commit `b7ed057`).
- Model `qwen2.5-coder:7b`, digest `dae161e2…`; temp 0, seed 1, num_ctx 6144, num_predict 2048.
- Historical runs D (`ff20b3f`), D.1 (`be6245e`), D.1b (`c0c2fc6`) preserved unchanged.

## Harness correction (no change to the task)

`scaffold.mjs` derives the wrapper imports **and** the advertised component symbols from the same
canonical, TS-derived source (`foundation/web/component-manifest.json` + parsed block/hook exports).
A deterministic `preflight()` fails **before inference** if any advertised symbol is not imported
exactly once (`foundation/api/test/scaffold.test.mjs`: 8/8, including the negative case that the D.1b
defect would have tripped). This fixes the D.1b baseline defect (advertised `CardDescription`,
unimported).

## Post hoc harness-corrected replay of D.1b (no model calls)

The preserved D.1b bodies were rebuilt through the corrected harness
(`evidence/gate-d1b-harness-replay/`, labelled post hoc, not original D.1b results):

| Replayed body | Build | Browser | Meaning |
|---|---|---|---|
| D1b-A | passed | 9/9 | the baseline TSX **was valid**; only the missing controller import blocked it |
| D1b-B | passed | 9/9 | consistent with the D.1b success |

## D.1c results (new inference, corrected harness)

| Metric | D1c-A (baseline) | D1c-B (source-first) |
|---|---|---|
| First-attempt build | **passed** | **passed** |
| Final build (after repairs) | passed (0 repairs) | passed (0 repairs) |
| Browser checks | **9/9** | **9/9** |
| `ProductCatalogue` used | no | **no** |
| `MagneticButton` used | no | **no** |
| Composed from primitives | yes | yes |
| Navigation | app shell | app shell |
| MySQL catalogue data | 6 products | 6 products |
| Requirement coverage | **4/5** | **4/5** |
| Model calls / tokens | 1 / 322 | 1 / 288 |
| Repairs | 0 | 0 |

### Requirement coverage (5 stated requirements)

Both arms: product menu ✓ · navigation ✓ (trusted app shell) · product descriptions ✓ · catalogue API
✓ (GET /api/products 2xx, six MySQL rows rendered) · **animated call-to-action ✗** — neither produced
a hero or used `MagneticButton`. Both are working catalogue grids, **not complete restaurant sites**.

### Visual quality (inspected screenshots, 375/768/1280)

- D1c-A: clean 3×2 card grid, category badges, prices, Add buttons; no hero; grey "300×300" image
  placeholders.
- D1c-B: same structure; images are **broken** (`placeholder.jpg` relative path 404s); no badges.
- Neither has a headline/hero or an animated CTA; both look like a functional product catalogue.

## Comparison — fair, and negative for the retrieval hypothesis

On the corrected harness both arms build, render, and load MySQL data on the first attempt. But:

- **Neither arm used the verified components.** D1c-B had `ProductCatalogue` and `MagneticButton`
  advertised and imported, yet still hand-composed the grid from `Card`/`Badge`/`Button`.
- **Retrieval did not improve completeness or quality** in this single paired comparison (both 4/5;
  B's images were broken).
- Therefore this is **not** evidence that source-first retrieval helps; if anything, the 7B ignored
  the offered blocks.

What *did* improve dramatically versus Gate D/D.1 is **reliability of constrained composition**: both
arms went from "malformed / unbuildable" to "builds and runs on the first attempt with zero repairs".

## Smallest next intervention (to improve website completeness)

The gap is **page-level composition**, not data or props: the model reliably renders the catalogue
but omits the hero and CTA and ignores the offered blocks. The smallest intervention is to make the
page skeleton explicit rather than freeform — a **two-slot page**:

1. A controller-provided **hero slot** that must contain a headline and the `MagneticButton` CTA.
2. A controller-provided **catalogue slot** where the model wires `ProductCatalogue` (or fills the
   grid) using `catalogue`.

i.e. fix the *page structure* (hero + menu sections and required block usage) in the scaffold, and
let Qwen author the copy and the catalogue presentation — without changing the model or the prompt
task. This should be pre-registered as `gate-d1d`.

## Compliance

Prompt, model, parameters, arms, evaluator and allowed path frozen before inference; `gate-d1c` not
re-run. No new agents, DB changes, knowledge-graph rewrite or primitive changes. Original D.1b
findings, the harness-corrected replay, and D.1c results are reported separately.

## Evidence

```
experiments/gate-d1c/PRE_REGISTRATION.md (+ .sha256)
evidence/gate-d1b-harness-replay/{d1b-a,d1b-b}/    (post hoc replay, 0 model calls)
evidence/gate-d1c/{report.json,d1c-a/**,d1c-b/**}  (per attempt: prompt, response, body, assembled, tsc, build, report, screenshots)
foundation/api/scripts/{scaffold.mjs,gate-d1c.mjs,replay-d1b.mjs}
foundation/api/test/scaffold.test.mjs
```
