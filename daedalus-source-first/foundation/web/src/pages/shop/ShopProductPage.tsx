import { Link, useParams } from "react-router-dom";
import { FIXTURE_PRODUCTS } from "@/lib/shop/fixture";
import { ShopHero } from "./ShopHero";

export function ShopProductPage() {
  const { id } = useParams();
  const product = FIXTURE_PRODUCTS.find((p) => p.id === id) ?? FIXTURE_PRODUCTS[0];
  return (
    <div>
      <div className="mx-auto w-full max-w-6xl px-6 pt-6">
        <Link to="/store/shop" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
          Back to shop
        </Link>
      </div>
      <ShopHero product={product} />
    </div>
  );
}
