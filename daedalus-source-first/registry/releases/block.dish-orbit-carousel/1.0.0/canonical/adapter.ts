import type { Product } from "@/lib/contracts/products";
import { AdapterError } from "@/lib/contracts/products";
import type { Dish } from "./dish-orbit-carousel";

/** A catalogue row plus the editorial fields the orbit card needs. */
export interface DishRow extends Product {
  chef?: string;
  kitchen?: string;
  rating?: number;
  likes?: number;
  accent?: string;
  ingredients?: string[];
  eyebrow?: string;
}

export interface DishOrbitOptions {
  /** Image used when a row has no photo. Defaults to the bundled neutral plate. */
  imageFallback?: string;
  /** Band/badge colours cycled per row when a row has no `accent`. */
  accentPalette?: string[];
  defaultChef?: string;
  defaultRating?: number;
}

const DEFAULT_PALETTE = ["#f6a37c", "#f2a6c6", "#bcd98e", "#f5d26a", "#9fcbe8"];
const DEFAULT_FALLBACK = "/sushi-plate.svg";

/** Split "Char grill Ribeye" style names into the thin first line and the heavy second line. */
export function splitTitle(name: string): [string, string] {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return [parts[0], parts[0]];
  return [parts[0], parts.slice(1).join(" ")];
}

/**
 * Adapt validated catalogue rows (or a richer dishes table) into orbit dishes. Presentation-only
 * fields the database does not carry (chef, rating, likes, accent) fall back to documented defaults
 * so the block always renders; pass a table with those columns for full editorial control.
 */
export function toOrbitDishes(rows: DishRow[], options: DishOrbitOptions = {}): Dish[] {
  const palette = options.accentPalette ?? DEFAULT_PALETTE;
  const fallback = options.imageFallback ?? DEFAULT_FALLBACK;
  const chef = options.defaultChef ?? "House kitchen";
  const rating = options.defaultRating ?? 4.5;
  return rows.map((row, index) => {
    if (typeof row.name !== "string" || row.name.length === 0) {
      throw new AdapterError("Dish row has no name");
    }
    const price = Number(row.price);
    if (!Number.isFinite(price) || price < 0) {
      throw new AdapterError(`Dish row "${row.name}" has an invalid price`);
    }
    const [title, subtitle] = splitTitle(row.name);
    const rowRating = typeof row.rating === "number" && Number.isFinite(row.rating) ? row.rating : rating;
    return {
      title,
      subtitle,
      label: row.name,
      image: row.imageUrl && row.imageUrl.length > 0 ? row.imageUrl : fallback,
      alt: row.description ?? row.name,
      eyebrow: row.eyebrow,
      rating: Math.min(5, Math.max(0, rowRating)),
      chef: row.chef ?? chef,
      kitchen: row.kitchen,
      description: row.description ?? "",
      likes: typeof row.likes === "number" && Number.isFinite(row.likes) ? row.likes : 0,
      ingredients: row.ingredients,
      accent: row.accent ?? palette[index % palette.length],
    };
  });
}
