# Sushi Conveyor Menu

A kaiten sushi belt rendered with SVG geometry and DOM plates. Plates ride a stadium-shaped
loop: they are small and shaded on the back lane, grow as they swing to the front, then travel
right to left. Each plate carries a price-tier ring and, on hover, lifts and shows a chip with
its name and price. Picking a plate opens a dish dialog that animates out of the plate.

## Visual identity (preserved from the original)

- A belt drawn from a stadium path with rails, an inner island wall and moving crescent slat
  seams that travel with the plates (and round the curves).
- Perspective projection: the back lane shrinks, the depth axis is foreshortened, and a soft
  contact shadow sits under every plate.
- Per-plate easing: the front plate lifts, scales slightly and unshades; the others settle back.
- A price-tier ring in `chart-1..5` colours, matched by a dot in the caption and the dialog.
- A seasonal backdrop wash and a large ghost word behind the stage.

## Props

| prop | type | default | meaning |
|---|---|---|---|
| `items` | `ConveyorDish[]` | — | the plates (name, price text, tier, image, description, details) |
| `eyebrow` | `string` | — | small label above the heading |
| `heading` | `string` | — | section heading |
| `caption` | `string` | — | shown under the belt while no plate is picked |
| `action` | `ReactNode` | — | call to action under the caption |
| `speed` | `number` | `26` | belt cruise speed in px/s |
| `paused` | `boolean` | — | controlled belt pause |
| `onPausedChange` | `(paused: boolean) => void` | — | pause toggle callback |
| `autoplay` | `boolean` | `false` | bring plates to the front one after another |
| `interval` | `number` | `3000` | ms between autoplay plates |
| `active` | `number \| null` | — | controlled lifted plate index |
| `onActiveChange` | `(index: number \| null) => void` | — | lifted plate callback |
| `onOpenChange` | `(index: number \| null) => void` | — | dialog open callback |
| `onAdd` | `(item: ConveyorDish) => void` | — | fired by the dialog add button |
| `legend` | `{ [tier: number]: string }` | derived | price label per tier |
| `labels` | `SushiConveyorMenuLabels` | English defaults | button/aria strings |
| …rest | `ComponentProps<"section">` | — | `className`, `id`, `aria-*`, … |

Extra exports: `ConveyorDish`, `DishTier`, `SushiConveyorMenuProps`, `SushiConveyorMenuLabels`.
The block also exports an adapter: `toConveyorDishes(products, options)` maps validated
`Product` rows to plates (and `tierForPrice`).

## Behaviour and accessibility

- Plates are buttons with a roving tabindex; `←`/`→`/`Home`/`End` move between them and the
  arrow keys also seek the belt so the focused plate comes to the front.
- The dialog is a modal with focus trapping, `Escape` to dismiss and focus returned to the plate.
- The belt pauses when the tab is hidden or the section scrolls out of view.
- Respects `prefers-reduced-motion`: the belt holds still, autoplay is disabled and plates
  change in place without the fly-in.
- Plate photos fall back to a bordered placeholder when an image fails to load.

## Attribution / licence

User-supplied in chat for local research. Original source hash is recorded in `intake.json`.
Upstream redistribution rights are unconfirmed; keep private until reviewed. The bundled
`/sushi-plate.svg` is a neutral local placeholder (the original demo used remote CDN photos).
