import { ProductDetail } from "@/components/blocks/product-detail/product-detail";
import { toDetailItem } from "@/components/blocks/product-detail/adapter";
import type { Product } from "@/lib/contracts/products";

export function QuickView({ product, close }: { product: Product | null; close: () => void }) {
  return <ProductDetail item={product && toDetailItem(product)} onDismiss={close} />;
}
