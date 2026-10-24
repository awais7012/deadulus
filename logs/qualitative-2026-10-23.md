
## R1 infrastructure crash -- Ollama restarted and changed version
R1 had completed three of five configs when Ollama dropped the connection mid-generation:
  qwen2.5-coder-7b  UNRESOLVED at cap (3/3 attempts failed at BUILD, not extraction)
  llama3.1-8b       UNRESOLVED at cap (3/3 attempts failed at BUILD)
  deepseek-coder-6.7b PASSED attempt 1, required features 3/4 PASS, 0 NOT_FOUND
then qwen3-8b-nothink crashed with httpx.RemoteProtocolError and the stage died.
/数次/ check after the crash: ollama /api/version now says 0.40.8 (was 0.40.6). So the server was
restarted/updated underneath the run. Logged in methodology-changes.md.
Also notable, and the opposite of P1: React is HARD for these models where vanilla was easy.
Two of three configs could not produce a React project that even BUILDS, after all three attempts.

[correction to the entry directly above: a garbled token "/数次/" was written where the text
should read "/api/version". The line intended was: `ollama /api/version now says 0.40.8 (was
0.40.6)`. Nothing else in that entry is affected. Recorded here rather than rewriting the entry,
to keep this log append-only.]

## R1 -- qwen3-8b-nothink: a REAL format failure, deliberately NOT absorbed
All three attempts failed extraction with "No fenced code block could be found". Inspection of
attempt-3.raw.txt (4,807 bytes) shows the model wrote the files as
    // filepath: src/App.jsx
    import React, { useState } from 'react';
    ...
    // filepath: src/index.css
    body { ... }
with NO ``` fences anywhere. The paths are labelled, but the required output contract ("each in
its own fenced code block") is not met at all.
Decision: NOT widened. The operator approved accepting label PLACEMENT and DECORATION, where the
path was unambiguous. This is a different class: no block structure at all. It is also not a
one-off -- the repair message explicitly said no fenced code block was found, and the model
repeated the same structure on attempts 2 and 3. So this is recorded as a genuine inability to
follow the output contract, and the trial stands as UNRESOLVED at cap.

## R1 final -- React todo, trial 1, all five configs
| config | outcome | attempts | failure stage |
|---|---|---|---|
| deepseek-coder-6.7b | PASSED (attempt 1) | 1 | - |
| llama3.1-8b | UNRESOLVED at cap | 3 | build every attempt |
| qwen2.5-coder-7b | UNRESOLVED at cap | 3 | build every attempt |
| qwen3-8b-nothink | UNRESOLVED at cap | 3 | extraction every attempt (no code fences at all) |
| qwen3-8b | UNRESOLVED at cap | 3 | extraction every attempt (no code fences at all) |

Only deepseek-coder-6.7b produced a React project that builds, and of its four required todo
features 3 passed and 0 were NOT_FOUND.

THE CONTRAST WITH P1 IS THE STORY: on the vanilla single-file todo, four of four configs produced
a mechanically passing artifact (with repair). On the React todo -- same CRUD task, same models --
only one of five did. The framework + multi-file + build-step requirement is where the small
models fall over, and they fall over in two distinct ways: qwen2.5 and llama3.1 emit code that
does not compile, while both qwen3 variants cannot even follow the file/fence output contract.

Note on qwen3: BOTH qwen3 variants failed on the same thing (no fences), so turning thinking off
did NOT fix format compliance here -- it only fixed the empty-answer problem. Worth saying
explicitly, because the nothink variant beat default decisively on P1 and does not here.

## R1 close-out -- what exists to spot-check
Only deepseek-coder-6.7b produced a buildable React artifact, so only its screenshots were
captured and only it was judged (blind id Z76: UI runs [2,2] mean 2, UX runs [3,3] mean 3).
The other four trials failed BEFORE any test or screenshot could run, so they have no feature
counts and no images; they are recorded as failures, not omitted.
Judge consistency on this single artifact: mean absolute difference between passes = 0 for both
scales. That number is near-meaningless with one artifact and is reported only for completeness;
it also reflects that the three passes are the same judge looking at the same images, so they are
correlated rather than independent.

## Repair regeneration complete (step 4) @ 2026-10-23
24 of 24 affected trials processed: 12 passed, 12 UNRESOLVED at cap.
Attempts 2-3 were regenerated from the CORRECTED error only where the rebuilt attempt 1 failed;
the two qwen3 e-commerce trials that never ran were generated from scratch.
Old repair attempts were not reused (they were driven by the false build error).

## Paid model batch @ 2026-10-23 (credit topped up)
Credit before the run: total_credits 10.0, total_usage 5.133473232 -> remaining 4.866527 USD.
Per-key limit 1.00 USD with 0.9958897 remaining at the key level.

Runs (primary = matched condition, max_tokens 8192; supplementary = 32768):
| kind | prompt | trial | attempts | mechanical | frozen | v2 | E7 | cost |
|---|---|---|---|---|---|---|---|---|
| primary | p3 | 2 | 3 | passed | 1/6 | 2/6 | NOT_FOUND | $0.0123761 |
| primary | p3 | 3 | 1 | passed | 4/6 | 6/6 | **FAIL** | $0.0041103 |
| primary | p2 | 1 | 1 | passed | 0/4 | n/a | n/a | $0.0041081 |
| primary | p2 | 2 | 1 | passed | 0/4 | n/a | n/a | $0.0041081 |
| primary | p2 | 3 | 3 | passed | 4/4 | n/a | n/a | $0.0125101 |
| SUPPLEMENTARY | p3 | 1 | 1 | passed | 2/6 | 5/6 | NOT_FOUND | $0.0048588 |
Total for the batch: $0.042071. No API errors; guard untouched.

NOTABLE
1. The supplementary 32768 run now SUCCEEDS (finish_reason=stop, 9689 output tokens) where the
   earlier attempt was blocked by HTTP 402. It is a different condition and is kept separate.
2. p3 trial 3 passes v2 E1-E6 but FAILS E7: after one increase the total reads 76.0 while
   price x quantity is 152.0. That is exactly the instability E7 exists to catch, and the frozen
   E1-E6 cannot see it.
3. p2 trial 3 needed 3 attempts: attempt 2 was caught by the TEMPLATE_DEFAULT gate, attempt 3
   produced a real app scoring 4/4 on the frozen todo suite.
4. Every primary run was truncated on at least one attempt (finish_reason=length at 8192), yet
   4 of 5 still passed the mechanical check. Truncation is a condition of this experiment, not an
   accident: the answer is cut mid-file and only the JSX-complete cases survive.
