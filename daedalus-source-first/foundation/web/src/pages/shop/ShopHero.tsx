// Controller-assembled hero for one fixture product: the frozen component, the frozen cart, fixture data.
import "@/styles/hero-parts.css";
import { HERO_HIDE } from "@/lib/shop/fixture";
import { TEMPLATE_PLAN } from "@/lib/shop/plan";
import SneakerProductHero from "@/components/blocks/sneaker-product-hero/sneaker-product-hero";
import { toSneakerHero } from "@/components/blocks/sneaker-product-hero/adapter";
import { useCart } from "@/lib/cart";
import { fixtureImage, type FixtureProduct } from "@/lib/shop/fixture";

const SURFACE = {
  ["--color-background" as string]: "#2b211b",
  ["--color-foreground" as string]: "#f3e9df",
  ["--color-muted-foreground" as string]: "#d8c6b6",
  ["--color-border" as string]: "color-mix(in oklab, #f3e9df 18%, #2b211b)",
  background: "radial-gradient(120% 90% at 50% 0%, #3d2c24 0%, #2b211b 60%, #241a14 100%)",
  color: "#f3e9df",
} as React.CSSProperties;

export function ShopHero({ product }: { product: FixtureProduct }) {
  const cart = useCart();
  const asProduct = {
    id: product.id,
    name: product.name,
    description: product.copy,
    price: product.price,
    currency: "USD",
    // The hero's domain gate accepts apparel; the fixture's own category is for filtering.
    category: "apparel",
    imageUrl: fixtureImage(product),
    sizes: product.sizes.map((label) => ({ label })),
  } as unknown as Parameters<typeof toSneakerHero>[0];
  const bound = toSneakerHero(asProduct, {
    onAddToCart: (info) => cart.add({
      id: product.id, name: product.name, price: info.price,
      size: info.size || undefined, image: info.variant.src,
    }),
  });
  if (!bound.compatible) return <p className="px-6 py-10 text-sm text-muted-foreground">{bound.reason}</p>;
  // parts hidden at the user's request; the frozen component is not edited, only its parts are hidden
  const hide = new Set<string>([...(HERO_HIDE as string[]), ...(TEMPLATE_PLAN.parts_off as readonly string[])]);
  const hideClass = hide.size && ["sizes", "reviews", "price", "colour"].some((h) => hide.has(h)) ? "hero-hide-labels" : "";
  const parts = [hideClass, hide.has("sizes") && "hero-hide-sizes", hide.has("reviews") && "hero-hide-reviews",
                 hide.has("price") && "hero-hide-price"].filter(Boolean).join(" ");
  return (
    <div className={"shop-surface " + parts} style={SURFACE}>
      <SneakerProductHero {...bound.props} className="snp-inventory-unknown" />
      <p className="mx-auto w-full max-w-6xl px-6 pb-6 text-xs text-muted-foreground">
        Framed product photograph (the library has no transparent cut-out). Demo sizes S/M/L/XL; no stock figure
        is claimed.
      </p>
    </div>
  );
}
