# Content findings — first (and only) product generation

Functional acceptance: **16/16**, one model call, no repairs, component reused with zero geometry delta.

**Open defect (content honesty).** The model-authored `content.note` asserts availability and a shipping
promise the catalogue cannot back:

> "Available in select sizes and colourways. Order now and get free shipping!"

Matched phrases: ['available', 'order now', 'free shipping', 'select sizes', 'colourways']

The pipeline's static guard rejected stock/inventory/rating words but not availability or shipping
promises, so this copy passed. The run is preserved as first-attempt evidence and was **not** re-run
(the brief allows one run). The guard has since been tightened (`productModuleProblems`) so a future run
rejects this class of copy; this artifact predates that change. The pages' own purchase note
(`data-purchase-note`) still states that inventory is unknown and purchase is unavailable, so the page
contradicts itself in the footer — recorded here rather than hidden.
