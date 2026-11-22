// Controller-authored page: binds the verified Sneaker Product Hero to the real Express/MySQL catalogue.
// `?mode=fixture` mounts the component's documented sample content so its interactions can be verified;
// the default path binds a real catalogue row and states exactly what the schema cannot supply.
import { useCallback, useEffect, useState } from "react";
import SneakerProductHero from "@/components/blocks/sneaker-product-hero/sneaker-product-hero";
import {
  SNEAKER_FIXTURE,
  toSneakerHero,
  type SneakerBinding,
} from "@/components/blocks/sneaker-product-hero/adapter";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/lib/api";

type Phase = "loading" | "ready" | "empty" | "error";

export function SneakerPage() {
  const fixture = new URLSearchParams(window.location.search).get("mode") === "fixture";
  const [phase, setPhase] = useState<Phase>("loading");
  const [binding, setBinding] = useState<SneakerBinding | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cartEvents, setCartEvents] = useState<string[]>([]);
  const [liked, setLiked] = useState(false);

  const onAddToCart = useCallback<NonNullable<SneakerBinding["props"]["onAddToCart"]>>((info) => {
    setCartEvents((previous) => [
      ...previous,
      `${info.variant.name} · ${info.size || "no size"} · ${info.price}`,
    ]);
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
      setBinding(toSneakerHero(products[0], { onAddToCart, onLikeChange }));
      setPhase("ready");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The catalogue is unavailable");
      setPhase("error");
    }
  }, [onAddToCart, onLikeChange]);

  useEffect(() => {
    if (!fixture) void load();
    else setPhase("ready");
  }, [fixture, load]);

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
        <div className="w-full max-w-xl space-y-4 text-center">
          <h1 className="text-2xl font-semibold">No catalogue rows yet</h1>
          <p className="text-sm text-muted-foreground">The products table is empty, so there is no product to show.</p>
          <Button onClick={() => void load()}>Reload</Button>
        </div>
      </div>
    );
  }

  const props = fixture ? { ...SNEAKER_FIXTURE, onAddToCart, onLikeChange } : binding?.props;
  if (!props) {
    return (
      <div data-state="empty" className="grid min-h-svh place-items-center bg-background p-8">
        <p className="text-sm text-muted-foreground">No product binding was produced.</p>
      </div>
    );
  }

  const unsupported = fixture ? [] : (binding?.unsupported ?? []);
  const notes = fixture ? ["Verification harness: the component’s documented sample content."] : (binding?.notes ?? []);

  return (
    <div data-state="ready" data-mode={fixture ? "fixture" : "live"}>
      <SneakerProductHero {...props} />
      <aside
        data-sneaker-source="true"
        className="border-t border-border bg-background px-6 py-6 text-sm text-muted-foreground"
      >
        <p className="font-medium text-foreground">
          {fixture ? "Sample content — not live data" : "Source: Express + MySQL catalogue (products row 1)"}
        </p>
        {notes.map((note) => (
          <p key={note} data-sneaker-note="true">{note}</p>
        ))}
        {unsupported.length > 0 && (
          <p data-sneaker-unsupported="true">Not available in this source: {unsupported.join(", ")}.</p>
        )}
        <p data-cart-events={cartEvents.length}>
          Add to cart is local-only — the schema has no cart table, so nothing is persisted. Events fired:{" "}
          {cartEvents.length === 0 ? "none" : cartEvents.join(" | ")}
        </p>
        <p data-like-state={liked ? "liked" : "idle"}>Like callback: {liked ? "saved" : "idle"}</p>
      </aside>
    </div>
  );
}
