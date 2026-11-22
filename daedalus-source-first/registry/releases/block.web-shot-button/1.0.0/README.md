# Web Shot Button

A glass pill CTA that shoots silk threads at the pointer. When the cursor comes within `reach`
pixels, thin threads leave the edge of the pill facing the pointer, meet at the pointer and hang
with slack; moving away lets them spring back. The threads are drawn on a canvas behind the pill.

## Visual identity (preserved from the original)

- Frosted glass body (`backdrop-blur`, saturated), bright top rim and soft inner shade.
- Default tint is a saturated red; `color="clear"` renders untinted glass.
- Pointer-following threads that anchor on the pill's outline nearest the cursor.
- The label flips to black on light tints so it stays readable.

## Props

| prop | type | default | meaning |
|---|---|---|---|
| `size` | `"md" \| "lg"` | `"lg"` | 44px or 56px pill |
| `color` | `string` | red `#E0242F` | hex/rgb tint, or `"clear"` for untinted glass |
| `reach` | `number` | `140` | pointer distance (px) at which threads appear |
| `threads` | `number` | `5` | number of threads |
| …rest | `ButtonHTMLAttributes` | — | `onClick`, `disabled`, `className`, `aria-*`, … |

Extra exports: `WebShotButtonProps`, and `Component` (alias of `WebShotButton`).

## Behaviour and accessibility

- A resting button costs nothing: rendering happens only while the pointer is in reach or threads
  are springing back.
- Only the pill is clickable; threads never intercept the pointer (`pointer-events-none`).
- Respects `prefers-reduced-motion`: the canvas and springs are dropped, the glass remains.
- Keyboard focus shows a `:focus-visible` ring.

## Attribution / licence

User-supplied in chat for local research. Original source hash is recorded in `intake.json`.
Upstream redistribution rights are unconfirmed; keep private until reviewed.
