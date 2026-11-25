import { useMemo, useState } from "react";
import { FIXTURE_CATEGORIES, fixtureImage } from "@/lib/shop/fixture";
import { useCatalog } from "@/lib/shop/catalog";
import { ProductCard } from "@/components/blocks/product-card";
import { useCart } from "@/lib/cart";

export function ShopGridPage() {
  const cart = useCart();
  const products = useCatalog();
  const [category, setCategory] = useState("all");
  const [query, setQuery] = useState("");
  const [maxPrice, setMaxPrice] = useState<number | "">("");
  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      const inCategory = category === "all" || p.category === category;
      const inText = !q || `${p.name} ${p.category} ${p.copy}`.toLowerCase().includes(q);
      const inPrice = maxPrice === "" || p.price <= Number(maxPrice);
      return inCategory && inText && inPrice;
    });
  }, [category, query, products, maxPrice]);
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Shop</h1>
      <div className="flex flex-wrap items-center gap-3 py-5">
        <select aria-label="Category" value={category} onChange={(e) => setCategory(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm">
          <option value="all">All categories</option>
          {FIXTURE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <input aria-label="Max price" type="number" min={0} value={maxPrice} placeholder="Max price"
               onChange={(e) => setMaxPrice(e.target.value === "" ? "" : Number(e.target.value))}
               className="w-32 rounded-md border border-border bg-background px-3 py-2 text-sm" />
        <input aria-label="Search" type="search" value={query} placeholder="Search shirts"
               onChange={(e) => setQuery(e.target.value)}
               className="w-full max-w-xs rounded-md border border-border bg-background px-3 py-2 text-sm" />
        <span data-count="true" className="text-sm text-muted-foreground">{items.length} shown</span>
      </div>
      {items.length === 0 ? (
        <p data-empty="true" className="py-10 text-sm text-muted-foreground">No shirts match that search.</p>
      ) : (
        <div data-grid="true" className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {items.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              imageSrc={fixtureImage(product)}
              href={`/store/product/${product.id}`}
              sizes={product.sizes}
              onAdd={() => cart.add({ id: product.id, name: product.name, price: product.price, size: "M" })}
            />
          ))}
        </div>
      )}
    </section>
  );
}
