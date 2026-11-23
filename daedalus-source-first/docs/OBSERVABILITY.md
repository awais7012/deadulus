# Model I/O observability and knowledge-graph evidence

## Instrumentation (implemented, tested)

`scripts/lib/ollama-client.mjs` is the single Ollama boundary. Every call writes
`calls/NNN-<stage>.json` plus a line in `trace.jsonl` containing:

- stage name and parent/child stage id;
- the **exact outbound payload** (model, prompt, stream, options), with system/user prompts saved
  separately and redacted;
- settings (temperature, seed, num_predict, num_ctx) and the endpoint;
- retrieved source: id, provider, path, SHA-256, excerpt text, excerpt length and approximate tokens,
  plus `included`/`missing` flags;
- knowledge records: id, title, full body text, approximate tokens, `included`/`missing`;
- raw response, output token count, `prompt_eval_count` when the server reports it, duration, and the
  parsed form (or parse error);
- errors, with the call record still written.

`scripts/compose-run.mjs` now delegates to this client; the planner and coder calls pass their real
context, so what the trace records is what the model received.

`tests/observability.test.mjs` (6 tests, fake transport) proves: exact payload capture; source excerpts
visible in both payload and record; knowledge visible; missing context reported; output/repair linkage
via call ids; secret redaction.

## X-Ray audit

There is **no X-Ray parser in this checkout** (no `xray`/`x-ray` files). The reported “zero prompts /
zero stage events” matches the old runner exactly: `trace.modelCalls` stripped `prompt` and `raw`, and no
outbound prompt was ever written to disk. That was a data-capture defect, not a parser-format issue.
No parser was fixed because none exists to fix; the capture gap is what was fixed.

## What can and cannot be reconstructed for A / B / C (commit 35eb478)

| item | A | B | C |
| --- | --- | --- | --- |
| model calls recorded | 4 | 3 | 4 |
| outbound prompts | ✗ never written | ✗ | ✗ |
| raw responses (`*.model.txt`) | 4 | 3 | 4 |
| source excerpts on disk | 0 | 7 | 7 |
| knowledge records included | 0 | 0 | 1 file (8 records) |
| plan / transfer decisions | ✓ | ✓ | ✓ |
| authored file hashes | ✓ | ✓ | ✓ |
| repair patches | files only | — | files only |
| build errors | ✓ | ✓ | ✓ |
| browser results | — (no build) | ✓ | ✓ |

Not reconstructable: outbound prompts, prompt-side token counts, unified diffs. These are not invented.

## Knowledge-graph experiments (real qwen2.5-coder:7b, temp 0, seed 1, 340 tokens, ctx 4 096)

Question 1 — “List every metric that the verified Glassy Dashboard v1.1.0 data binding marks as
unsupported.” Required: the ten metrics in K-DASH-DATA (≥7 to pass).

| condition | score | what the model did |
| --- | --- | --- |
| no knowledge | 0/10 | invented hardware metrics (CPU, memory, disk I/O, network) |
| real retrieval (K-DASH-DATA ranked 1) | 0/10 | returned the record **ids** as if they were metrics |
| verified record supplied directly | 0/10 | gave one generic sentence (“unsupported metrics show an em dash”) |

Question 2 — “What exact rule decides whether a catalogue row may be rendered by the Sneaker Product
Hero, and what must a non-compliant product have?” (question deliberately does not contain the answer).

| condition | score | detail |
| --- | --- | --- |
| no knowledge | 0/3 | no rule, no rejection behaviour, no requirement |
| real retrieval (K-SNEAKER-GATE ranked 1) | 1/3 | mentioned the gate, no accept pattern, no requirement |
| verified record supplied directly | 2/3 | named the rejection state and the adaptation requirement; still no exact pattern |

**Verdict.** Observability is now verified. The knowledge graph has a **measurable but insufficient**
effect: placing the verified record in context moved the second answer from 0/3 to 2/3, retrieval alone
only to 1/3, and the first question failed in every condition. This is a negative result for relying on
the 7B model to *use* retrieved engineering knowledge without stronger prompting or a different decoding
strategy. One run per condition; not a general claim.

Note: the first version of question 2 leaked its own answer (“non-footwear”, “rejected”) and scored 67%
in every condition; it was replaced, and the replacement overwrote that run's per-call files. The leaky
version is recorded here for completeness, not as evidence.
