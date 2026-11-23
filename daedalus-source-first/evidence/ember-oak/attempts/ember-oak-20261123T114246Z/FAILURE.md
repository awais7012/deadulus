# Ember & Oak one-attempt run — FAILED before build (MODEL_CODE_FAILED)

Real local inference, no mocks: **qwen2.5-coder:7b** via Ollama, three calls —
planner **610** tokens, coder-tsx **1 385** tokens, coder-css **843** tokens, all `done_reason: stop`.
Nine capability retrievals ran through `scripts/suitability-candidates.mjs` and their evidence is preserved
in `retrieval/`.

The runner stopped at its own verifier, before copying the foundation or building:

    MODEL_CODE_FAILED: App must import ./ember-oak.css

Two independent defects in the model output:

1. **The TSX still carries its Markdown fence** (` ```tsx ` on line 1), so it is not valid source.
2. **The required stylesheet import is absent**, and instead the component imports five modules that were
   never generated — `./components/{home-hero,navigation-menu,product-card,newsletter-form,footer}`. Those
   names come from the candidate references in the prompt, not from files in the project, so even with the
   CSS import fixed the build would fail with unresolved modules.

Nothing was built, no website exists for this attempt, and no browser check or screenshot was produced.
Per the kit's own honesty boundary, this is **not** a generated website. The model did produce a plausible
coffee catalogue structure (roast filter, search, sort, five products) — it simply did not produce a
compilable one.
