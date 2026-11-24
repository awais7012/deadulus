// Controller-authored product page. The controller owns this file, the route, the data binding and the
// mount of the verified Sneaker Product Hero; the model authors only @/components/generated/ProductContent.
import { useCallback, useEffect, useRef, useState } from "react";
import SneakerProductHero from "@/components/blocks/sneaker-product-hero/sneaker-product-hero";
import {
  SNEAKER_UNSUPPORTED,
  toSneakerHeroFromCatalogue,
  type SneakerResult,
} from "@/components/blocks/sneaker-product-hero/adapter";
import { content as authored, ProductStory } from "@/components/generated/ProductContent";
import { reviewCopy, reviewDetails } from "@/lib/customer-copy";
import { useCart } from "@/lib/cart";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import "@/components/generated/product-page.css";

type Phase = "loading" | "ready" | "incompatible" | "empty" | "error";

export function GeneratedProductPage() {
  const inspect = new URLSearchParams(window.location.search).has("inspect");
  const brand = reviewCopy(authored.brand);
  const eyebrow = reviewCopy(authored.eyebrow);
  const heading = reviewCopy(authored.heading);
  const intro = reviewCopy(authored.intro);
  const note = reviewCopy(authored.note);
  const details = reviewDetails(authored.details);
  const withheld = [authored.brand, authored.eyebrow, authored.heading, authored.intro, authored.note]
    .filter((value) => reviewCopy(value).withheld);
  const [phase, setPhase] = useState<Phase>("loading");
  const [result, setResult] = useState<SneakerResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cartEvents, setCartEvents] = useState<string[]>([]);

  const cart = useCart();
  const resultRef = useRef<SneakerResult | null>(null);
  const onAddToCart = useCallback((info: { variant: { name: string; src?: string }; size: string; price: number }) => {
    // Wired to the frozen cart primitive: this is a demo cart in localStorage, not a purchase.
    const row = (resultRef.current && "source" in resultRef.current ? resultRef.current.source.rows : [])
      .find((r) => r.name === info.variant.name);
    // The cart key is the catalogue row id, not the display name.
    cart.add({ id: String(row?.id ?? info.variant.name), name: info.variant.name, price: info.price,
               size: info.size || undefined, image: info.variant.src });
    setCartEvents((previous) => [...previous, `${info.variant.name} · ${info.size || "no size"} · ${info.price}`]);
  }, [cart]);

  const load = useCallback(async () => {
    setPhase("loading");
    setError(null);
    try {
      const products = await api.products();
      if (products.length === 0) {
        setPhase("empty");
        return;
      }
      const chosen = toSneakerHeroFromCatalogue(products, { onAddToCart });
      setResult(chosen);
      resultRef.current = chosen;
      setPhase(chosen.compatible ? "ready" : "incompatible");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The catalogue is unavailable");
      setPhase("error");
    }
  }, [onAddToCart]);

  useEffect(() => {
    void load();
  }, [load]);

  if (phase === "loading") {
    return (
      <div data-state="loading" className="grid min-h-svh place-items-center bg-background p-8">
        <div className="w-full max-w-3xl space-y-4">
          <Skeleton className="h-10 w-1/3" />
          <Skeleton className="h-64 w-full" />
          <p className="text-sm text-muted-foreground">Loading products…</p>
        </div>
      </div>
    );
  }

  if (phase === "error") {
    return (
      <div data-state="error" className="grid min-h-svh place-items-center bg-background p-8">
        <div className="w-full max-w-xl space-y-4 text-center">
          <h1 className="text-2xl font-semibold">The catalogue is unavailable</h1>
          <p role="alert" className="text-sm text-destructive">{error ?? "Unknown error"}</p>
          <Button onClick={() => void load()}>Retry</Button>
        </div>
      </div>
    );
  }

  if (phase === "empty") {
    return (
      <div data-state="empty" className="grid min-h-svh place-items-center bg-background p-8">
        <h1 className="text-2xl font-semibold">No catalogue rows yet</h1>
      </div>
    );
  }

  if (!result || !result.compatible) {
    return (
      <div data-state="incompatible" className="grid min-h-svh place-items-center bg-background p-8">
        <p className="text-sm text-muted-foreground">{result ? result.reason : "No product binding was produced."}</p>
      </div>
    );
  }

  return (
    <div
      data-state="ready"
      data-generated="product"
      className="shop-surface"
      style={{
        ["--color-background" as string]: "#2b211b",
        ["--color-foreground" as string]: "#f3e9df",
        ["--color-muted-foreground" as string]: "#d8c6b6",
        ["--color-border" as string]: "color-mix(in oklab, #f3e9df 18%, #2b211b)",
        background: "radial-gradient(120% 90% at 50% 0%, #3d2c24 0%, #2b211b 60%, #241a14 100%)",
        color: "#f3e9df",
      } as React.CSSProperties}
    >
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <span className="text-sm font-semibold tracking-wide uppercase">{brand.text || "Studio"}</span>
          <nav aria-label="Page sections" className="flex gap-6 text-sm text-muted-foreground">
            <a href="#product">Product</a>
            <a href="#story">Story</a>
            <a href="#details">Details</a>
          </nav>
        </div>
      </header>

      <section id="product" className="border-b border-border">
        <div className="mx-auto w-full max-w-6xl px-6 pt-12">
          <p data-generated-eyebrow="true" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{eyebrow.text || "Product"}</p>
          {/* The mounted hero owns the visual anchor; the page heading must stay below its title (was text-4xl = 36px). */}
          <h1 className="text-2xl font-semibold tracking-tight">{heading.text || "Product"}</h1>
          <p data-generated-intro="true" className="max-w-2xl pt-4 text-sm text-muted-foreground">{intro.text}</p>
        </div>
        {result.degraded && (
          <p data-fidelity="degraded" className="mx-auto w-full max-w-6xl px-6 pt-3 text-sm text-muted-foreground">
            Image fidelity is degraded: {result.degradedReasons[0]}
          </p>
        )}
        <SneakerProductHero {...result.props} className="snp-inventory-unknown" />
        <p data-asset-treatment="framed-photo" className="mx-auto w-full max-w-6xl px-6 pt-3 text-xs text-muted-foreground">
          Framed product photograph. The asset library has no transparent cut-out, so the hero shows a framed
          photo rather than the template's floating cut-out.
        </p>
      </section>

      <ProductStory />

      <section id="details" className="mx-auto w-full max-w-6xl px-6 pb-16">
        <h2 className="text-3xl font-semibold">Details</h2>
        <dl data-generated-details="true" className="grid gap-x-12 gap-y-3 pt-6 sm:grid-cols-2">
          {details.kept.map((row) => (
            <div key={row.label} className="flex justify-between gap-6 border-b border-border pb-2 text-sm">
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="text-right">{row.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="border-t border-border bg-background">
        <div className="mx-auto w-full max-w-6xl space-y-2 px-6 py-8 text-sm text-muted-foreground">
          {note.text && <p data-generated-note="true" className="font-medium text-foreground">{note.text}</p>}
          <p data-purchase-note="true">Demo cart: items are kept in this browser only. No payment is processed.</p>
          <p data-withheld-note="true">
            Availability, pricing and colourways come from our catalogue; sizes and stock are not shown.
          </p>
          {inspect && (
            <div data-inspector="true" className="space-y-1 border-t border-border pt-3 font-mono text-xs">
              <p>INSPECTOR (development only) — hidden from customers</p>
              <p data-unsupported="true">Unsupported in this source: {SNEAKER_UNSUPPORTED.join(", ")}.</p>
              <p data-backed-by="true">
                Rows: {result.source.rows.map((row) => `#${row.id}`).join(", ")}
                {result.source.testData ? " (clearly-marked test data; the pottery records are untouched)" : ""}
              </p>
              <p data-cart-events={cartEvents.length}>Cart: local-only, no cart table. Events: {cartEvents.length}</p>
              <p data-component="true">Hero: block.sneaker-product-hero, component source unmodified; two derived status nodes hidden by a scoped controller stylesheet.</p>
              <p data-assets="true">Imagery: bundled neutral silhouettes; the original demo’s inline WebP colourway images were never delivered, so no pixel equivalence is claimed.</p>
              {withheld.length > 0 && <p data-withheld="true">Withheld model copy ({withheld.length}): {withheld.join(" | ").slice(0, 300)}</p>}
              {details.withheld.length > 0 && <p data-withheld-details="true">Withheld detail rows: {details.withheld.map((row) => row.label).join(", ")}</p>}
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
