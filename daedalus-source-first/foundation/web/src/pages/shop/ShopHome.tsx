import { Link } from "react-router-dom";
import { FIXTURE_PRODUCTS, fixtureImage } from "@/lib/shop/fixture";
import { ProductCard } from "@/components/blocks/product-card";
import { useCart } from "@/lib/cart";
import { ShopHero } from "./ShopHero";

export function ShopHome() {
  const cart = useCart();
  const featured = FIXTURE_PRODUCTS[0];
  return (
    <>
      <ShopHero product={featured} />
      <section className="mx-auto w-full max-w-6xl px-6 py-12">
        <div className="flex items-end justify-between gap-4 pb-6">
          <h1 className="text-2xl font-semibold">Shirts</h1>
          <Link to="/store/shop" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
            View all 12
          </Link>
        </div>
        <div data-grid="true" className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {FIXTURE_PRODUCTS.slice(1, 5).map((product) => (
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
      </section>
    </>
  );
}
