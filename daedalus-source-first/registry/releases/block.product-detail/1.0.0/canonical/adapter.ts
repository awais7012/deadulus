import type { Product } from "@/lib/contracts/products";
import type { DetailItem } from "./product-detail";

export function toDetailItem(product: Product, locale = "en-US"): DetailItem {
  const currency = product.currency ?? "USD";
  if (!/^[A-Z]{3}$/.test(currency) || !Number.isFinite(product.price)) {
    throw new Error("The product has an invalid price or currency.");
  }
  return { id: product.id, title: product.name, description: product.description,
    category: product.category, image: product.imageUrl ?? undefined,
    priceLabel: new Intl.NumberFormat(locale, {style: "currency", currency}).format(product.price) };
}
