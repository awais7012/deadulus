# CONTENT-RULE-AMENDMENT-1 — the repeated-category ceiling (committed BEFORE the re-run)

Date 2026-11-25. Motivated by two runs on the plain-prompt path: the clothing prompt (12 calls) and the
labels/about/contact prompt (16 calls) both failed on a **repeated category slot** — the model returns one name
("Urban Canvas", "Oxford Leather Wallet") and cannot produce a second distinct one, and when pushed at a higher
temperature it starts writing reasoning prose instead of JSON.

**Rule change (this path only; the pinned ladder protocol is untouched):**
1. Up to **4 attempts** per piece (was 3). Temperatures 0, 0.4, 0.4, 0.6 — a repair that cannot change cannot repair.
2. The per-product prompt now states the constraint explicitly and lists the forbidden words: *"the name must not
   contain any of these words already used: …"*, in addition to the existing exact-name check.
3. Code repair stays allowed **only** for the mechanical length rule (copy > 90 chars) and is labelled
   `code_repair` in the trace; names are never invented or edited by code.
4. A run with any REJECTED piece is still not rendered.
