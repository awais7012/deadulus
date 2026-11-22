# Integration recipe — Sushi Conveyor Menu

The menu is data-driven: give it `ConveyorDish[]` and it renders the belt. Map your own rows with
the bundled adapter, or pass literal plates.

```tsx
import { useEffect, useState } from "react";
import { SushiConveyorMenu, type ConveyorDish } from "@/components/blocks/sushi-conveyor/sushi-conveyor-menu";
import { toConveyorDishes } from "@/components/blocks/sushi-conveyor/adapter";
import { api } from "@/lib/api";

function LiveMenu() {
  const [dishes, setDishes] = useState<ConveyorDish[]>([]);
  useEffect(() => { api.products().then((rows) => setDishes(toConveyorDishes(rows))); }, []);
  return (
    <SushiConveyorMenu
      items={dishes}
      eyebrow="Kaiten · Today's belt"
      heading="Pick a plate"
      caption="Hover to stop the belt, flick to spin it."
      autoplay
      onAdd={(dish) => addToOrder(dish)}
    />
  );
}
```

## Placement

- Give the stage a determinate width (a grid/flex column, not `width: max-content`); the belt is
  positioned from a measured stage width.
- Widths ≥ 1024px switch to the two-column wide layout (copy left, belt right); below that the
  heading, belt and controls stack.
- Keep an ancestor from clipping the belt vertically: the lift, shadow and dialog toast need room.

## Data — Express + MySQL recipe

The adapter expects the product shape already returned by the foundation catalogue API. On the
server, a menu is any table with a price; the example below mirrors `foundation/api`:

```sql
CREATE TABLE IF NOT EXISTS menu_items (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(160) NOT NULL,
  description VARCHAR(2000) NOT NULL,
  category VARCHAR(80) NOT NULL,        -- used as the dish detail chip
  price_cents INT UNSIGNED NOT NULL,    -- tier is derived from price
  currency CHAR(3) NOT NULL DEFAULT 'USD',
  image_url VARCHAR(500) NULL,          -- top-down photo; falls back to the local plate
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
```

```ts
router.get("/menu/items", async (_req, res) => {
  const [rows] = await pool.query(
    `SELECT id, name, description, category, price_cents, currency, image_url FROM menu_items ORDER BY id`);
  res.json(rows.map((r) => ({
    id: r.id, name: r.name, description: r.description, category: r.category,
    price: r.price_cents / 100, currency: r.currency, image_url: r.image_url,
  })));
});
```

Point the client at it (`api.products()` in the foundation reads `/api/products`) and pass the
rows through `toConveyorDishes(rows, { imageFallback: "/your-plate.svg" })`. All SQL is
parameterless here but keep parameterized queries for any filtered variant. The order action
(`onAdd`) is presentational — persist it with your own `POST /api/orders` handler.

## Theme

- Uses `--foreground`, `--background`, `--muted-foreground`, `--card`, `--border`, `--ring` and
  the tier colours `--chart-1..5` (provided by the foundation tokens). The belt tones are derived
  from the foreground/background mix and flip for dark mode automatically.
- `legend` overrides the price label per tier; otherwise it is derived from the items.

## Reduced motion

- `prefers-reduced-motion: reduce` stops the belt, disables autoplay and changes plates in place.
  Keep this behaviour when customising — do not re-add the cruise or the fly-in.
