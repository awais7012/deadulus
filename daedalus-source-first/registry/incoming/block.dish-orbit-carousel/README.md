# Dish Orbit Carousel

A full-viewport, scroll-driven kitchen display. The plated dish sits on the left of a 960x520 design
canvas; as the page scrolls the stage pins and each stretch of scroll brings the next dish — the
outgoing plate swings out over the top on a wide orbit while the next swings in from the far side.
A pastel arc behind the scene turns with the plates and morphs into the dish's colour. The header
wipes out and in (a thin line from the right, a heavy line from the left), the chef card cross-fades,
and a thumbnail strip, side pager, arrow keys and swipes jump between dishes.

## Visual identity (preserved from the original)

- A measured 960x520 canvas scaled with `--dsh-s` to fit the root, with a `@container` phone layout.
- Orbit projection (`transform-origin: 69% -217%`) so plates travel a large arc, not a straight swap.
- Two-weight title: a light first line and a heavy second line, each wiped with a directional clip.
- A tapered arc band whose endpoints and colour animate per dish (measured rest angles + a sweep).
- A glass chef card with a coloured rating badge, overview/ingredients tabs and like/dislike pills.
- A masked thumbnail strip that keeps the current dish in view.

## Props

| prop | type | default | meaning |
|---|---|---|---|
| `dishes` | `Dish[]` | — | the dishes (title, subtitle, image, rating, chef, description, likes, accent…) |
| `height` | `string` | `"100svh"` | root height; must be a definite length |
| `backdrop` | `string` | — | optional photo behind the display, washed by the theme |
| `loop` | `boolean` | `true` | scroll on forever, both ways |
| `fontSrc` | `string \| null` | embedded Outfit | display font; `null` uses the host font |
| `onPlay` | `(dish: Dish, index: number) => void` | — | “Play video” action |
| `onOrder` | `(dish: Dish, index: number) => void` | — | “Order food” action |
| `onChange` | `(index: number) => void` | — | fired when the dish changes |
| `className` | `string` | — | extra class on the track wrapper |

Extra exports: `Dish`, `DishOrbitCarouselProps`, `wrapIndex`, `stepDirection`, `scrollSteps`,
`segmentFor`, `stripStart`, `fitSize`, `arcPath`, `arcRest`, `ARC_REST`, `ARC_SWEEP`.
The block also exports an adapter: `toOrbitDishes(rows, options)` (and `splitTitle`).

## Behaviour and accessibility

- The stage is a focusable `region` (`aria-roledescription="carousel"`); `←`/`→` step dishes.
- Side pager buttons are `role="tab"`; the dish title is an `aria-live="polite"` region.
- Swipes (horizontal > 40px) step; thumbnails and “Previous/Next” buttons jump to a dish.
- Respects `prefers-reduced-motion`: swaps are instant, transitions are disabled, but scroll still
  changes the dish.

## Attribution / licence

Supplied by the workspace owner (cloned repo `awais7012/screenshot-perfect`); the upstream commit
and source hash are recorded in `intake.json`. No LICENSE file upstream — keep private until
reviewed. The embedded Outfit font is SIL OFL 1.1.
