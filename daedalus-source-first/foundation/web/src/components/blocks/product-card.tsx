// Frozen product-card primitive for the shop grid. Image, name, price, optional size chips, ADD button.
// It owns no cart state: the caller passes an onAdd callback wired to the frozen cart.
import { resolveAsset } from "@/lib/asset-url";

export interface ProductCardProduct {
  id: string;
  name: string;
  price: number;
}

export interface ProductCardProps {
  product: ProductCardProduct;
  imageSrc: string;
  sizes?: string[];
  onAdd: () => void;
  /** When set, the product name links to the product page. */
  href?: string;
  /** Page base for resolving imageSrc; defaults to the runtime base. */
  base?: string;
  added?: boolean;
}

export const formatPrice = (value: number): string => `$${value.toFixed(2)}`;

function defaultBase(): string {
  return (import.meta as ImportMeta & { env?: { BASE_URL?: string } }).env?.BASE_URL ?? "/";
}

export function ProductCard({ product, imageSrc, sizes, onAdd, base, added, href }: ProductCardProps) {
  const src = resolveAsset(imageSrc, base ?? defaultBase()) ?? "";
  return (
    <article data-card={product.id} className="flex h-full flex-col overflow-hidden rounded-xl border border-border bg-card">
      <img src={src} alt={product.name} loading="lazy" className="aspect-[4/5] w-full object-cover" />
      <div className="flex flex-1 flex-col gap-2 p-3">
        <h3 className="text-sm font-medium">
          {href ? <a href={href} className="underline-offset-4 hover:underline">{product.name}</a> : product.name}
        </h3>
        <p data-price="true" className="text-sm text-muted-foreground">{formatPrice(product.price)}</p>
        {sizes && sizes.length > 0 ? (
          <ul data-sizes="true" className="flex flex-wrap gap-1 text-[11px] text-muted-foreground">
            {sizes.map((size) => (
              <li key={size} className="rounded border border-border px-1.5 py-0.5">{size}</li>
            ))}
          </ul>
        ) : null}
        <button
          type="button"
          onClick={onAdd}
          className="mt-auto rounded-md border border-border px-3 py-2 text-sm font-medium"
        >
          {added ? "ADDED" : "ADD TO CART"}
        </button>
      </div>
    </article>
  );
}
