# `src/components/generated/` — MODEL-OWNED zone

Files in this directory belong to the generated application. The model may create, edit and delete
anything here.

Rules for this zone:

- Import from `@/components/ui` (protected) and `@/components/shared` (controlled). Never copy a
  protected component into this folder to "fix" it — if a primitive is genuinely missing, record the
  request (see `COMPONENT-USAGE.md`, "Extending the library") instead of reimplementing it.
- One component per file, default export, named export after it.
- Keep components presentational; data loading and state live in the page or in a shared hook.
- No new npm dependencies.

The protection verifier (`tools/verify_protection.py`) hashes `src/components/ui/**` and the style
tokens; anything written here is not covered by it, which is the point.
