# SHIRT-SLOT-DESIGN — decision recorded before building Part 3

Date 2026-11-24 · branch `feature/shirt-slot-test` · no model call, no network.

## The decision: which copy is the source of truth

**The mounted runtime files are the source of truth for the byte-identity check**, because the pipeline
mounts those exact files into the page. The release under `registry/releases/**` stays **immutable and
authoritative for provenance** (it is what a release hash and the intake record describe), but it is not
what renders.

The check therefore hashes the four files the mount recipe names for this template — component, adapter,
page, stylesheet — **as the pipeline mounts them**, before and after filling. The mounted paths come from
the recorded mount recipe
`evidence/pipeline-traces/…/artifacts/composition-mounts.json` (`component`, `adapter`, `page`,
`stylesheet`, and `contentFile` as the single writable slot).

## The known divergence, and why the claim stays honest

| file | runtime (mounted) | release | identical? |
| --- | --- | --- | --- |
| `sneaker-product-hero.tsx` | `a04878c1ae0fb618…` | `a04878c1ae0fb618…` | **yes** |
| `adapter.ts` | `44aa9aac76d75a5b…` | `6b6a9341bc6d5dae…` | **no — listed divergence** |
| `GeneratedProduct.tsx` (page) | `72bb15cd413c604a…` | — (no release copy) | n/a |
| `product-page.css` (stylesheet) | `373bca2862c72fca…` | — (no release copy) | n/a |

The single divergence is the Part 1.2 fidelity fix in the runtime adapter (silent silhouette substitution →
`photoFidelity` + `degraded`/`degradedReasons`). It is a **controller-side presentation fix**; the immutable
release copy was not touched. Handling:

1. The slot schema pins the **runtime** hashes as the baseline, and separately records the release hash of
   each file that has one, plus the divergence reason. Drift is reported, never silently accepted.
2. The verifier fails when a **template file changes during filling** (relative identity) and, with
   `--strict-baseline`, also fails when a template file differs from the pinned runtime hash (absolute pin).
3. The identity claim is honest in this exact form: *"filling the declared slots changes no template file;
   the mounted template is the pinned runtime set, whose one difference from the release is listed with
   both hashes."* It is **not** a claim that runtime equals release.

## Consequence for the release

The divergence must be reviewed before any re-verification of `block.sneaker-product-hero`. The correct
follow-up (not done here) is a `1.2.0` release that promotes the runtime adapter, with the usual
`intake.py release/verify/review` cycle. Until then the release hash remains the provenance anchor and the
runtime hash is the rendering anchor.
