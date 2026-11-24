// Controller-owned adapter: real Express/MySQL catalogue rows -> the typed Sneaker Product Hero contract.
//
// Two responsibilities:
//  1. a DOMAIN GATE: the hero assumes footwear/apparel. A row whose category is not footwear-like is
//     rejected with a reason instead of being rendered as a shoe (a pottery mug is not a sneaker);
//  2. an honest binding: only name, description, category, price, currency and image_url exist in the
//     schema, so colourways are separate rows, sizes/stock/ratings/reviews stay unsupported and the
//     add-to-cart callback is local-only (no cart table).
import type { Product } from "@/lib/contracts/products";
import { resolveAsset } from "@/lib/asset-url";
import { isTestDataCategory } from "@/lib/catalogue-provenance";
import type { SneakerProductHeroProps, SneakerSize, SneakerVariant } from "./sneaker-product-hero";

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

/** Footwear assumptions the component carries. Kept next to the visual capabilities in the registry. */
export const SNEAKER_DOMAIN_ASSUMPTIONS = [
  "shows one product line in colourways, not a product list",
  "size labels are footwear/apparel sizes",
  "the giant word behind the shoe is a colourway name",
  "copy reads as a single-product detail page",
] as const;

/** Category pattern the hero can render without a separately verified adaptation. */
export const SNEAKER_ACCEPTS = /footwear|shoe|sneaker|trainer|apparel|garment/i;

export interface SneakerBinding {
  compatible: true;
  /** True when at least one bound row has no photograph, so a placeholder is shown instead. */
  degraded: boolean;
  degradedReasons: string[];
  props: SneakerProductHeroProps;
  unsupported: SneakerUnsupported[];
  notes: string[];
  source: { rows: { id: string | number; name: string; category?: string }[]; testData: boolean };
}

export interface SneakerRejection {
  compatible: false;
  reason: string;
  rejected: { id: string | number; name: string; category?: string };
}

export type SneakerResult = SneakerBinding | SneakerRejection;

const SYMBOL: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", PKR: "₨" };

/**
 * Photo fidelity of a binding. The bundled silhouettes used to be substituted silently; a caller can
 * now see that fidelity is degraded and why, and the page states it to the customer.
 */
export function photoFidelity(rows: Pick<Product, "imageUrl">[]): { degraded: boolean; missing: number; reasons: string[] } {
  const missing = rows.filter((row) => !row.imageUrl).length;
  return {
    degraded: missing > 0,
    missing,
    reasons: missing
      ? [`${missing} of ${rows.length} product${rows.length === 1 ? "" : "s"} have no photograph yet, so a placeholder silhouette is shown.`]
      : [],
  };
}

/** Bundled neutral silhouettes (locally authored). Used only when a row has no photo. */
export const NEUTRAL_SHOE = "/media/sneaker-silhouette-a.svg";
export const NEUTRAL_SHOE_ALT = "/media/sneaker-silhouette-b.svg";

export interface SneakerBindOptions {
  imageFallback?: string;
  swatch?: string;
  onAddToCart?: SneakerProductHeroProps["onAddToCart"];
  onLikeChange?: SneakerProductHeroProps["onLikeChange"];
  height?: number | string;
}

/** Whether the hero may render this row without a separately verified adaptation. */
export function isSneakerCompatible(product: Pick<Product, "category"> & Partial<Product>): boolean {
  return SNEAKER_ACCEPTS.test(product.category ?? "");
}

function reject(product: Product): SneakerRejection {
  const category = product.category?.trim() || "no category";
  return {
    compatible: false,
    reason:
      `"${product.name}" is filed under ${category}, which the Sneaker Product Hero cannot represent: ` +
      `it assumes footwear/apparel (${SNEAKER_ACCEPTS.source}). Rendering it would present a non-shoe ` +
      `product as a shoe, so it is rejected — bind it to a footwear row, or a separately verified adaptation.`,
    rejected: { id: product.id, name: product.name, category: product.category },
  };
}

const PALETTE = ["#a8a29e", "#c2703f", "#6b7280", "#7c8ea0"];

function variantOf(product: Product, index: number, options: SneakerBindOptions): SneakerVariant {
  return {
    name: product.name,
    swatch: index === 0 ? options.swatch ?? PALETTE[0] : PALETTE[index % PALETTE.length],
    src: resolveAsset(product.imageUrl, (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL ?? "/") ?? (index === 0 ? options.imageFallback ?? NEUTRAL_SHOE : NEUTRAL_SHOE_ALT),
  };
}

function notesFor(rows: Product[], testData: boolean): string[] {
  const notes = [
    "colourways are not a schema concept: each compatible row is exposed as one swatch (recorded convention)",
    "no size, per-size price, stock, rating or review columns exist, so none are passed to the hero",
    "onAddToCart is a callback only — the schema has no cart table, so nothing is persisted",
  ];
  if (rows.some((row) => !row.imageUrl)) {
    notes.push("products.image_url is NULL for at least one bound row; a bundled neutral silhouette is shown instead");
  }
  if (testData) notes.push("bound rows are clearly-marked test data, not real inventory");
  return notes;
}

function binding(rows: Product[], primary: Product, options: SneakerBindOptions, testData: boolean): SneakerBinding {
  const fidelity = photoFidelity(rows);
  return {
    compatible: true,
    props: {
      variants: rows.map((row, index) => variantOf(row, index, options)),
      title: primary.name,
      description: primary.description?.trim() || "No description in the catalogue.",
      eyebrow: primary.category ?? "Catalogue",
      // Sizes may come from the bound row; when the data has none we pass none (no size ⇒ the hero
      // reports SOLD OUT, which is honest for a product with no size data).
      sizes: Array.isArray((primary as { sizes?: SneakerSize[] }).sizes)
        ? ((primary as { sizes?: SneakerSize[] }).sizes as SneakerSize[])
        : [],
      price: primary.price,
      currency: SYMBOL[(primary.currency ?? "USD").toUpperCase()] ?? "$",
      rating: 0,
      reviews: 0,
      height: options.height ?? "100svh",
      onAddToCart: options.onAddToCart,
      onLikeChange: options.onLikeChange,
    },
    unsupported: [...SNEAKER_UNSUPPORTED],
    degraded: fidelity.degraded,
    degradedReasons: fidelity.reasons,
    notes: notesFor(rows, testData),
    source: { rows: rows.map((row) => ({ id: row.id, name: row.name, category: row.category })), testData },
  };
}

const isTestData = (product: Product) => isTestDataCategory(product.category);

/** Bind one specific row (used when a caller/pipeline names a product id). Rejected unless footwear-like. */
export function toSneakerHero(product: Product, options: SneakerBindOptions = {}): SneakerResult {
  if (!isSneakerCompatible(product)) return reject(product);
  return binding([product], product, options, isTestData(product));
}

/**
 * Bind a whole catalogue: every compatible row becomes one colourway, and the first compatible row
 * supplies the hero copy and price. Returns a rejection when nothing in the catalogue is footwear-like.
 */
export function toSneakerHeroFromCatalogue(products: Product[], options: SneakerBindOptions = {}): SneakerResult {
  const compatible = products.filter(isSneakerCompatible);
  if (compatible.length === 0) {
    return {
      compatible: false,
      reason:
        `The catalogue has no footwear/apparel rows (${products.length} rows, categories: ` +
        `${[...new Set(products.map((product) => product.category ?? "—"))].join(", ")}). ` +
        `The Sneaker Product Hero is not mounted rather than showing a non-shoe product as a shoe.`,
      rejected: { id: products[0]?.id ?? "-", name: products[0]?.name ?? "—", category: products[0]?.category },
    };
  }
  return binding(compatible, compatible[0], options, compatible.some(isTestData));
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
