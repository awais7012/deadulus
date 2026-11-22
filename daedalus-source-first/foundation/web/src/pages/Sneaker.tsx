// Controller-authored page: binds the verified Sneaker Product Hero to the real Express/MySQL catalogue.
// `?mode=fixture` mounts the component's documented sample content (interaction harness);
// `?product=<id>` forces one row through the domain gate (used to prove incompatible rows are rejected);
// the default path binds every compatible footwear row and states exactly what the schema cannot supply.
import { useCallback, useEffect, useState } from "react";
import SneakerProductHero from "@/components/blocks/sneaker-product-hero/sneaker-product-hero";
import {
  SNEAKER_FIXTURE,
  SNEAKER_UNSUPPORTED,
  toSneakerHero,
  toSneakerHeroFromCatalogue,
  type SneakerRejection,
  type SneakerResult,
} from "@/components/blocks/sneaker-product-hero/adapter";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";
import type { Product } from "@/lib/contracts/products";

type Phase = "loading" | "ready" | "incompatible" | "empty" | "error";

export function SneakerPage() {
  const params = new URLSearchParams(window.location.search);
  const fixture = params.get("mode") === "fixture";
  const forced = params.get("product");
  const inspect = params.has("inspect");
  const [phase, setPhase] = useState<Phase>("loading");
  const [result, setResult] = useState<SneakerResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cartEvents, setCartEvents] = useState<string[]>([]);
  const [liked, setLiked] = useState(false);

  const onAddToCart = useCallback((info: { variant: { name: string }; size: string; price: number }) => {
    setCartEvents((previous) => [...previous, `${info.variant.name} · ${info.size || "no size"} · ${info.price}`]);
  }, []);

  const onLikeChange = useCallback((next: boolean) => setLiked(next), []);

  const load = useCallback(async () => {
    setPhase("loading");
    setError(null);
    try {
      const products = await api.products();
      if (products.length === 0) {
        setPhase("empty");
        return;
      }
      const chosen: SneakerResult = forced
        ? toSneakerHero(
            products.find((product: Product) => String(product.id) === forced) ?? products[0],
            { onAddToCart, onLikeChange },
          )
        : toSneakerHeroFromCatalogue(products, { onAddToCart, onLikeChange });
      setResult(chosen);
      setPhase(chosen.compatible ? "ready" : "incompatible");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The catalogue is unavailable");
      setPhase("error");
    }
  }, [forced, onAddToCart, onLikeChange]);

  useEffect(() => {
    if (fixture) setPhase("ready");
    else void load();
  }, [fixture, load]);

  if (!fixture && phase === "loading") {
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
        <div className="w-full max-w-xl space-y-4 text-center">
          <h1 className="text-2xl font-semibold">No catalogue rows yet</h1>
          <p className="text-sm text-muted-foreground">The products table is empty, so there is no product to show.</p>
          <Button onClick={() => void load()}>Reload</Button>
        </div>
      </div>
    );
  }

  if (!fixture && result && !result.compatible) {
    const rejection = result as SneakerRejection;
    return (
      <div
        data-state="incompatible"
        data-sneaker-incompatible="true"
        className="grid min-h-svh place-items-center bg-background p-8"
      >
        <div className="mx-auto w-full max-w-2xl space-y-4">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Component binding rejected</p>
          <h1 className="text-3xl font-semibold">This product is not compatible with the Sneaker Product Hero</h1>
          <p data-sneaker-reason="true" className="text-sm text-muted-foreground">{rejection.reason}</p>
          <dl className="grid gap-1 text-sm">
            <div className="flex gap-2">
              <dt className="text-muted-foreground">Row</dt>
              <dd>#{rejection.rejected.id} — {rejection.rejected.name}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="text-muted-foreground">Category</dt>
              <dd>{rejection.rejected.category ?? "—"}</dd>
            </div>
          </dl>
          <p className="text-sm text-muted-foreground">
            The hero was not mounted. Using a non-footwear row here needs a separately verified adaptation.
          </p>
          <p className="text-sm">
            <a className="underline" href="/sneaker">Show the footwear binding</a>
          </p>
        </div>
      </div>
    );
  }

  const props = fixture
    ? { ...SNEAKER_FIXTURE, onAddToCart, onLikeChange }
    : result && result.compatible
      ? result.props
      : null;
  if (!props) {
    return (
      <div data-state="empty" className="grid min-h-svh place-items-center bg-background p-8">
        <p className="text-sm text-muted-foreground">No product binding was produced.</p>
      </div>
    );
  }

  const binding = !fixture && result && result.compatible ? result : null;

  return (
    <div data-state="ready" data-mode={fixture ? "fixture" : "live"}>
      <SneakerProductHero {...props} />
      <aside
        data-sneaker-source="true"
        className="border-t border-border bg-background px-6 py-6 text-sm text-muted-foreground"
      >
        <p className="font-medium text-foreground">
          {fixture
            ? "Sample content — not live data"
            : `Source: Express + MySQL catalogue — row(s) ${(binding?.source.rows ?? []).map((row) => `#${row.id}`).join(", ")}`}
        </p>
        {binding?.source.testData && (
          <p data-sneaker-test-data="true" className="font-medium text-foreground">
            Clearly-marked test data (seed-footwear-test-data.mjs); the catalogue’s pottery records are untouched.
          </p>
        )}
        <p>Online purchase isn’t available yet.</p>
        {inspect && (
          <div data-inspector="true" className="space-y-1 font-mono text-xs">
            {binding?.source.testData && (
              <p data-sneaker-test-data="true">Clearly-marked test data (seed-footwear-test-data.mjs); the pottery records are untouched.</p>
            )}
            {(binding?.notes ?? ["Verification harness: the component’s documented sample content."]).map((note) => (
              <p key={note} data-sneaker-note="true">{note}</p>
            ))}
            {!fixture && <p data-sneaker-unsupported="true">Unsupported in this source: {SNEAKER_UNSUPPORTED.join(", ")}.</p>}
            <p data-cart-events={cartEvents.length}>Cart: local-only, no cart table. Events: {cartEvents.length}</p>
            <p data-like-state={liked ? "liked" : "idle"}>Like callback: {liked ? "saved" : "idle"}</p>
          </div>
        )}
      </aside>
    </div>
  );
}
