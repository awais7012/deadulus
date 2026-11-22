// Controller-authored product page. The controller owns this file, the route, the data binding and the
// mount of the verified Sneaker Product Hero; the model authors only @/components/generated/ProductContent.
import { useCallback, useEffect, useState } from "react";
import SneakerProductHero from "@/components/blocks/sneaker-product-hero/sneaker-product-hero";
import {
  SNEAKER_UNSUPPORTED,
  toSneakerHeroFromCatalogue,
  type SneakerResult,
} from "@/components/blocks/sneaker-product-hero/adapter";
import { content, ProductStory } from "@/components/generated/ProductContent";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import "@/components/generated/product-page.css";

type Phase = "loading" | "ready" | "incompatible" | "empty" | "error";

export function GeneratedProductPage() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [result, setResult] = useState<SneakerResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cartEvents, setCartEvents] = useState<string[]>([]);

  const onAddToCart = useCallback((info: { variant: { name: string }; size: string; price: number }) => {
    setCartEvents((previous) => [...previous, `${info.variant.name} · ${info.size || "no size"} · ${info.price}`]);
  }, []);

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
          <p className="text-sm text-muted-foreground">Loading the catalogue from Express / MySQL…</p>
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
    <div data-state="ready" data-generated="product">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <span className="text-sm font-semibold tracking-wide uppercase">{content.brand}</span>
          <nav aria-label="Page sections" className="flex gap-6 text-sm text-muted-foreground">
            <a href="#product">Product</a>
            <a href="#story">Story</a>
            <a href="#details">Details</a>
          </nav>
        </div>
      </header>

      <section id="product" className="border-b border-border">
        <div className="mx-auto w-full max-w-6xl px-6 pt-12">
          <p data-generated-eyebrow="true" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{content.eyebrow}</p>
          <h1 className="text-4xl font-semibold tracking-tight">{content.heading}</h1>
          <p data-generated-intro="true" className="max-w-2xl pt-4 text-sm text-muted-foreground">{content.intro}</p>
        </div>
        <SneakerProductHero {...result.props} className="snp-inventory-unknown" />
      </section>

      <ProductStory />

      <section id="details" className="mx-auto w-full max-w-6xl px-6 pb-16">
        <h2 className="text-3xl font-semibold">Details</h2>
        <dl data-generated-details="true" className="grid gap-x-12 gap-y-3 pt-6 sm:grid-cols-2">
          {content.details.map((row) => (
            <div key={row.label} className="flex justify-between gap-6 border-b border-border pb-2 text-sm">
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="text-right">{row.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <footer className="border-t border-border bg-background">
        <div className="mx-auto w-full max-w-6xl space-y-2 px-6 py-8 text-sm text-muted-foreground">
          <p data-generated-note="true" className="font-medium text-foreground">{content.note}</p>
          <p data-purchase-note="true">
            Purchase is unavailable: the catalogue has no size or inventory columns, so the hero shows neither a
            confirmed stock state nor a sold-out state. Inventory is unknown, not zero.
          </p>
          <p data-backed-by="true">
            Source: Express + MySQL catalogue — row(s) {result.source.rows.map((row) => `#${row.id}`).join(", ")}
            {result.source.testData ? " · clearly-marked test data; the pottery records are untouched" : ""}
          </p>
          <p data-unsupported="true">Not available in this source: {SNEAKER_UNSUPPORTED.join(", ")}.</p>
          <p data-cart-events={cartEvents.length}>
            Add to cart is local-only — no cart table exists, so nothing is persisted. Events fired:{" "}
            {cartEvents.length === 0 ? "none" : cartEvents.join(" | ")}
          </p>
          <p data-component="true">
            Hero: verified block.sneaker-product-hero (component source unmodified; two derived status nodes hidden by a
            scoped controller stylesheet). Imagery: bundled neutral silhouettes — the original demo's inline WebP
            colourway images were never delivered, so no pixel equivalence with them is claimed.
          </p>
        </div>
      </footer>
    </div>
  );
}
