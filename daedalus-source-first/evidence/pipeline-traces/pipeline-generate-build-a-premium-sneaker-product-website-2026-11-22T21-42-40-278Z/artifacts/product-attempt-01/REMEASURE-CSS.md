# Re-measurement after a controller-CSS fix (no new inference)

The first measurement passed 16/16, but the screenshot showed the controller's replacement CTA label
clipped to "PURCHASE UNAV" (the component's own `.snp-cta` has `min-width: max(150px, 11.6cqw)` and
`overflow: hidden`). The label was shortened to "UNAVAILABLE" and the verifier now asserts
`scrollWidth <= clientWidth + 2` so a clipped label fails.

The generated module, the model prompt and the model responses are untouched; only the controller-owned
stylesheet and the verifier changed, and the page was re-measured against the same generated artifact.
See CONTENT-FINDINGS.md for the model-copy defect recorded with this run.
