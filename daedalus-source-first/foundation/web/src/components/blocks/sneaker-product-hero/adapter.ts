// Controller-owned adapter: real Express/MySQL catalogue rows -> the typed Sneaker Product Hero contract.
// It exposes only what the schema actually has (name, description, category, price, currency, image_url)
// and names every field the database cannot back.
import type { Product } from "@/lib/contracts/products";
import type { SneakerProductHeroProps, SneakerVariant } from "./sneaker-product-hero";

/** Capabilities the current MySQL schema cannot back for this component. */
export const SNEAKER_UNSUPPORTED = [
  "colourways",
  "image-gallery",
  "sizes",
  "per-size-price",
  "per-size-stock",
  "inventory",
  "ratings",
  "reviews",
  "cart-persistence",
] as const;
export type SneakerUnsupported = (typeof SNEAKER_UNSUPPORTED)[number];

export interface SneakerBinding {
  props: SneakerProductHeroProps;
  unsupported: SneakerUnsupported[];
  notes: string[];
}

const SYMBOL: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", PKR: "₨" };

/** Bundled neutral silhouettes (locally authored). Used when a row has no photo. */
export const NEUTRAL_SHOE = "/media/sneaker-silhouette-a.svg";
export const NEUTRAL_SHOE_ALT = "/media/sneaker-silhouette-b.svg";

export interface SneakerBindOptions {
  imageFallback?: string;
  swatch?: string;
  onAddToCart?: SneakerProductHeroProps["onAddToCart"];
  onLikeChange?: SneakerProductHeroProps["onLikeChange"];
  height?: number | string;
}

/**
 * Bind one real catalogue row to the hero. `products` has no variant, gallery, size, stock, rating or
 * review columns, so: one colourway built from the real row, an empty size list (the add-to-cart button
 * therefore stays disabled), and zeroed rating/review counts.
 */
export function toSneakerHero(product: Product, options: SneakerBindOptions = {}): SneakerBinding {
  const notes: string[] = [];
  if (!product.imageUrl) notes.push("products.image_url is NULL for this row; a bundled neutral silhouette is shown instead");
  const variant: SneakerVariant = {
    name: (product.category ?? "").trim() || product.name,
    swatch: options.swatch ?? "#a8a29e",
    src: product.imageUrl ?? options.imageFallback ?? NEUTRAL_SHOE,
  };
  return {
    props: {
      variants: [variant],
      title: product.name,
      description: product.description?.trim() || "No description in the catalogue.",
      eyebrow: product.category ?? "Catalogue",
      sizes: [],
      price: product.price,
      currency: SYMBOL[(product.currency ?? "USD").toUpperCase()] ?? "$",
      rating: 0,
      reviews: 0,
      height: options.height ?? "100svh",
      onAddToCart: options.onAddToCart,
      onLikeChange: options.onLikeChange,
    },
    unsupported: [...SNEAKER_UNSUPPORTED],
    notes,
  };
}

/**
 * The component's own documented sample content (its default props), with bundled neutral images.
 * Verification-harness only: it exercises size pricing, sold-out and low-stock states, the colourway
 * swap and the gallery. Never mounted on a live-data route.
 */
export const SNEAKER_FIXTURE: SneakerProductHeroProps = {
  variants: [
    { name: "Stone", swatch: "#a8a29e", src: NEUTRAL_SHOE },
    { name: "Terracotta", swatch: "#c2703f", src: NEUTRAL_SHOE_ALT },
  ],
  eyebrow: "Sample — component defaults",
  title: "Kestrel Vapor Pace 3",
  description:
    "The Vapor Pace 3 pairs a springy foam core with a featherweight knit, so it gives back on race day and still feels kind on an easy Tuesday jog.",
  sizes: [
    { label: "36", price: 240, rating: 4.2, reviews: 86, stock: 12 },
    { label: "37", price: 250, rating: 4.6, reviews: 142, stock: 3 },
    { label: "38", soldOut: true },
    { label: "39", price: 265, rating: 4.8, reviews: 59, stock: 8 },
  ],
  price: 250,
  rating: 4.5,
  reviews: 120,
  currency: "$",
};
