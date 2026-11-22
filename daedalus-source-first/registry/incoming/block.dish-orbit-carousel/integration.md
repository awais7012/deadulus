# Integration recipe — Dish Orbit Carousel

Data-driven: pass `Dish[]` and the block renders the pinned stage. Map your rows with the bundled
adapter, or pass literal dishes.

```tsx
import { useEffect, useState } from "react";
import { DishOrbitCarousel, type Dish } from "@/components/blocks/dish-orbit-carousel/dish-orbit-carousel";
import { toOrbitDishes } from "@/components/blocks/dish-orbit-carousel/adapter";
import { api } from "@/lib/api";

function MenuStage() {
  const [dishes, setDishes] = useState<Dish[]>([]);
  useEffect(() => { api.products().then((rows) => setDishes(toOrbitDishes(rows))); }, []);
  return <DishOrbitCarousel dishes={dishes} height="100svh" backdrop="/kitchen.jpg" onOrder={(dish) => addToOrder(dish)} />;
}
```

## Placement

- It pins against the **document scroll**. Put it where the window (or the page's own scroller) is
  the thing that scrolls; an inner `overflow:auto` container will not drive it.
- `height` must be a definite length (`"100svh"`, `"720px"`). The component reserves
  `height * (1 + steps * 0.7)` of scroll for the track, so give it a section of its own.
- One instance per page — two pinned stages would compete for the scroll.

## Data — Express + MySQL recipe

The orbit card shows editorial fields beyond a bare price. Serve them from a table shaped like this
(or add the columns to an existing menu table); the list endpoint is what the adapter consumes:

```sql
CREATE TABLE IF NOT EXISTS dishes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(160) NOT NULL,              -- split into the two title lines
  description VARCHAR(2000) NOT NULL,
  category VARCHAR(80) NOT NULL,
  price_cents INT UNSIGNED NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  image_url VARCHAR(500) NULL,             -- top-down cut-out; falls back to the local plate
  chef VARCHAR(120) NULL,
  kitchen VARCHAR(160) NULL,
  rating DECIMAL(2,1) NULL,
  likes INT UNSIGNED NULL,
  accent CHAR(7) NULL,                     -- band + badge hex, e.g. '#f6a37c'
  ingredients JSON NULL,                   -- ["Ribeye","Fries", ...]
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
```

```ts
router.get("/dishes", async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT id, name, description, category, price_cents, currency, image_url,
            chef, kitchen, rating, likes, accent, ingredients FROM dishes ORDER BY id`);
  res.json(rows.map((r) => ({
    id: r.id, name: r.name, description: r.description, category: r.category,
    price: r.price_cents / 100, currency: r.currency, image_url: r.image_url,
    chef: r.chef, kitchen: r.kitchen, rating: Number(r.rating), likes: r.likes,
    accent: r.accent, ingredients: r.ingredients ?? undefined,
  })));
});
```

Pass those rows through `toOrbitDishes(rows, { imageFallback: "/your-plate.svg" })`. Keep all SQL
parameterized for any filtered variant. The actions (`onOrder`, `onPlay`) are presentational —
persist them with your own handlers.

## Theme

- Uses `--color-background`, `--color-foreground`, `--color-primary` (focus) and
  `--color-muted-foreground`, all provided by the foundation tokens. The `backdrop`, when present,
  is washed and multiplied so a dark theme dims it automatically.
- Pass `fontSrc={null}` to drop the embedded Outfit font and inherit the host font.

## Reduced motion

- `prefers-reduced-motion: reduce` makes every swap instant (no orbit, wipe, arc morph or card
  stagger) and removes transitions. Keep this behaviour when customising.
