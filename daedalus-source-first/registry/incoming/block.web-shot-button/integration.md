# Integration recipe — Web Shot Button

The button is presentational; the caller owns the action.

```tsx
import { ArrowRight } from "lucide-react";
import { WebShotButton } from "@/components/blocks/web-shot-button/web-shot-button";

<WebShotButton onClick={() => joinWaitlist()} size="lg" color="#E0242F" reach={150} threads={6}>
  Join the waitlist <ArrowRight />
</WebShotButton>
```

## Placement

- Put it in a hero or CTA band with enough surrounding space: the threads extend up to `reach`
  pixels beyond the pill, so avoid clipping parents (`overflow-hidden` on an ancestor will cut them).
- Centre it in a container with padding; the canvas is positioned absolutely around the pill.

## Data / events

- Emits `onClick` (a normal button click). There is no data contract and no API call; connect it to
  your own handler (navigation, waitlist POST, toast).
- Do not nest it inside a `<button>` or a link; it renders a native `<button>`.

## Theme

- Uses `--foreground` for the thread ink and the glass text, `--ring` for the focus ring.
- The tint defaults to red; pass `color="clear"` for untinted glass or a hex/rgb token value.

## Reduced motion

- `prefers-reduced-motion: reduce` removes the canvas and springs; keep this behaviour when
  customising — do not re-add threads under reduced motion.
