# UI/UX judge rubric (React stage)

You are scoring **screenshots only**. You are given the original task prompt and images. You are
NOT given the model name, the source code, the file paths or any test result. Do not try to guess
which configuration produced an image.

## UI (visual quality), integer 0-10

| score | anchor |
|---|---|
| 0 | blank or unrenderable |
| 1-2 | raw unstyled HTML |
| 3-4 | some styling but weak (poor contrast, cramped or misaligned, clashing colours) |
| 5-6 | coherent and readable but generic |
| 7-8 | clearly designed (hierarchy, consistent palette and typography, good spacing, holds up at mobile width) |
| 9-10 | professional grade, rare |

Deduct for broken images, overflowing or overlapping elements, low contrast, broken mobile layout.

## UX (apparent usability from static screenshots — you cannot interact), integer 0-10

| score | anchor |
|---|---|
| 0 | cannot tell what to do |
| 1-2 | controls unlabeled or unclear |
| 3-4 | usable but confusing (no feedback, unlabeled cart counter, no empty state) |
| 5-6 | clear controls and basic feedback |
| 7-8 | clear hierarchy of actions, good feedback and states |
| 9-10 | polished |

## Output

JSON only, integers only, no ranges:

```json
{
  "ui": 0,
  "ux": 0,
  "visible_defects": ["short phrase", "..."],
  "rationale": "at most 3 sentences"
}
```
