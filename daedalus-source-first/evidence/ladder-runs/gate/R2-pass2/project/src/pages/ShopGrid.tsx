import { useMemo, useState } from "react";
import { FIXTURE_PRODUCTS, fixtureImage } from "@/lib/shop/fixture";
import { ProductCard } from "@/components/blocks/product-card";
import { useCart } from "@/lib/cart";

export function ShopGrid() {
  const cart = useCart();
  const [query, setQuery] = useState("");
  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FIXTURE_PRODUCTS.filter((p) => !q || `${p.name} ${p.category} ${p.copy}`.toLowerCase().includes(q));
  }, [query]);
  return (
    <section style={{ padding: 16 }}>
      <h1 style={{ fontSize: 24, fontWeight: 600 }}>Shirts</h1>
      <label style={{ display: "block", margin: "12px 0" }}>
        Search
        <input aria-label="Search" type="search" value={query} placeholder="Search shirts"
               onChange={(e) => setQuery(e.target.value)}
               style={{ marginLeft: 8, border: "1px solid #ccc", padding: "6px 8px" }} />
      </label>
      <p>{items.length} shown</p>
      <div data-grid="true" style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
        {items.map((p) => (
          <ProductCard key={p.id} product={p} imageSrc={fixtureImage(p)} sizes={p.sizes}
                       href={`/store/product/${p.id}`}
                       onAdd={() => cart.add({ id: p.id, name: p.name, price: p.price, size: "M" })} />
        ))}
      </div>
    </section>
  );
}
