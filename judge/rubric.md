# UI/UX judge rubric (frozen after Gate 1)

You are scoring **screenshots only**. You are given the original task prompt and images.
You are NOT given the model name, the source code, or any test result. Do not try to guess
which model produced an image.

Score two dimensions independently.

## UI (visual quality) 0-10

| score | anchor |
|---|---|
| 0 | blank or broken render |
| 2 | unstyled default HTML |
| 4 | basic styling with clear flaws (poor colour contrast, misalignment, inconsistent spacing) |
| 6 | clean, consistent, nothing notable wrong |
| 8 | polished, good hierarchy and colour |
| 10 | professional-grade |

## UX (usability) 0-10

| score | anchor |
|---|---|
| 0 | unusable |
| 2 | barely usable |
| 4 | usable with confusing or missing feedback |
| 6 | clear and workable |
| 8 | smooth, good feedback and empty or error states |
| 10 | excellent |

## Rules

- Judge only what is visible. If a state was not captured, do not assume it.
- A blank or near-blank page is UI 0 and UX 0.
- Consider both the desktop and the mobile capture when scoring.
- List at most 3 observed issues per dimension, each a short phrase.

## Output

Return JSON only, exactly this shape and nothing else:

```json
{
  "ui": 0,
  "ux": 0,
  "ui_reason": "one or two sentences",
  "ux_reason": "one or two sentences",
  "issues": ["max 3 short phrases"]
}
```
