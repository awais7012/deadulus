import type { Product } from "@/lib/contracts/products";
import { AdapterError } from "@/lib/contracts/products";
import type { ConveyorDish, DishTier } from "./sushi-conveyor-menu";

export interface ConveyorDishOptions {
  /** Image used when a product has no photo. Defaults to the bundled neutral plate. */
  imageFallback?: string;
  /** Price bands, cheapest first. A price at or below a band gets that tier (1–5). */
  tierBands?: number[];
}

const DEFAULT_BANDS = [30, 55, 90, 130, Number.POSITIVE_INFINITY];

function formatPrice(price: number, currency: string | undefined): string {
  const code = currency && currency.length === 3 ? currency : "USD";
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: code, maximumFractionDigits: 2 }).format(price);
  } catch (cause) {
    throw new AdapterError(`Invalid currency "${code}": ${cause instanceof Error ? cause.message : String(cause)}`);
  }
}

/** Map a price to a 1–5 plate tier so the kaiten colour ring follows the price. */
export function tierForPrice(price: number, bands: number[] = DEFAULT_BANDS): DishTier {
  for (let index = 0; index < Math.min(5, bands.length); index += 1) {
    if (price <= bands[index]) return (index + 1) as DishTier;
  }
  return 5;
}

/**
 * Adapt validated catalogue products into conveyor plates. The menu is data-driven: the plate
 * name, price text, description, tier ring and photo all come from the row, with a local plate
 * as the photo fallback. No row is dropped; malformed rows raise `AdapterError` upstream.
 */
export function toConveyorDishes(products: Product[], options: ConveyorDishOptions = {}): ConveyorDish[] {
  const imageFallback = options.imageFallback ?? "/sushi-plate.svg";
  const bands = options.tierBands ?? DEFAULT_BANDS;
  return products.map((product) => {
    if (typeof product.name !== "string" || product.name.length === 0) {
      throw new AdapterError("Catalogue row has no name");
    }
    const price = Number(product.price);
    if (!Number.isFinite(price) || price < 0) {
      throw new AdapterError(`Catalogue row "${product.name}" has an invalid price`);
    }
    const details = [product.category].filter((value): value is string => typeof value === "string" && value.length > 0);
    return {
      id: String(product.id),
      name: product.name,
      description: product.description,
      price: formatPrice(price, product.currency),
      tier: tierForPrice(price, bands),
      image: product.imageUrl && product.imageUrl.length > 0 ? product.imageUrl : imageFallback,
      details: details.length > 0 ? details : undefined,
    };
  });
}
