import { ProductCatalogue } from "@/components/blocks/product-catalogue";
import type { Product } from "@/lib/contracts/products";
export function Menu({ products }: { products: Product[] }) {
  return <ProductCatalogue items={products} status="ready" emptyLabel="The menu is being updated." />;
}
