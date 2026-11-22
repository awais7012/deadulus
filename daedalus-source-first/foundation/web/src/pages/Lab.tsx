import { useMemo, useState } from "react";
import { ProductDetail, type DetailItem } from "@/components/blocks/product-detail/product-detail";
import { toDetailItem } from "@/components/blocks/product-detail/adapter";
import { SushiConveyorMenu } from "@/components/blocks/sushi-conveyor/sushi-conveyor-menu";
import { toConveyorDishes } from "@/components/blocks/sushi-conveyor/adapter";
import { DishOrbitCarousel } from "@/components/blocks/dish-orbit-carousel/dish-orbit-carousel";
import { toOrbitDishes } from "@/components/blocks/dish-orbit-carousel/adapter";
import { SendMessageDemo } from "./SendMessageDemo";
import { AnalyticsMetrics } from "@/components/blocks/analytics-metrics";
import { ChatThread } from "@/components/blocks/chat-thread";
import { MagneticButton } from "@/components/blocks/magnetic-button";
import { ProductCatalogue } from "@/components/blocks/product-catalogue";
import { WebShotButton } from "@/components/blocks/web-shot-button/web-shot-button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAnalyticsMetrics, useChatThread, useProductCatalogue } from "@/lib/blocks/hooks";
import { toast } from "sonner";

export function Lab() {
  const [detail, setDetail] = useState<DetailItem | null>(null);
  const [plates, setPlates] = useState(0);
  const catalogue = useProductCatalogue();
  const analytics = useAnalyticsMetrics();
  const chat = useChatThread();
  const dishes = useMemo(
    () => (catalogue.status === "ready" ? toConveyorDishes(catalogue.items) : []),
    [catalogue.status, catalogue.items],
  );
  const orbitDishes = useMemo(
    () => (catalogue.status === "ready" ? toOrbitDishes(catalogue.items.slice(0, 5)) : []),
    [catalogue.status, catalogue.items],
  );

  return (
    <div className="space-y-12">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Component lab</h1>
        <p className="max-w-2xl text-muted-foreground">
          Browse product details, explore collection metrics and send a message to the reference assistant.
        </p>
      </header>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">Product catalogue</h2>
        <ProductCatalogue
          items={catalogue.items}
          status={catalogue.status}
          error={catalogue.error}
          onRetry={catalogue.reload}
          onAdd={(item) => toast.success(`Added ${item.name}`)}
          onSelect={item => {
            try { setDetail(toDetailItem(item)); }
            catch (error) { toast.error(error instanceof Error ? error.message : "Invalid product"); }
          }}
        />
      </section>

      <ProductDetail
        item={detail}
        onDismiss={() => setDetail(null)}
        action={{ label: "Add to cart", onActivate: (item) => toast.success(`Added ${item.title}`) }}
      />
      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">Analytics</h2>
        {analytics.status === "error" ? (
          <p role="alert" className="text-sm text-destructive">{analytics.error}</p>
        ) : analytics.status === "loading" ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <AnalyticsMetrics
            title="Collection analytics"
            description="Aggregated from MySQL through the Express API."
            metrics={analytics.metrics}
            series={analytics.series}
            seriesLabel="Records"
          />
        )}
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">Conversation</h2>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Persistent message thread</CardTitle>
          </CardHeader>
          <CardContent>
            <ChatThread
              messages={chat.messages}
              pending={chat.pending}
              error={chat.error}
              onSend={chat.send}
              placeholder="Message the reference assistant…"
              emptyLabel="No messages yet — send one to persist it in MySQL."
            />
          </CardContent>
        </Card>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">Send a message</h2>
        <SendMessageDemo />
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">Animated control</h2>
        <div className="grid place-items-center rounded-lg border border-dashed py-12">
          <MagneticButton onClick={() => toast("Magnetic button clicked")}>
            Magnetic button
          </MagneticButton>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">Web shot button</h2>
        <div className="grid place-items-center overflow-hidden rounded-lg border border-dashed py-16">
          <WebShotButton onClick={() => toast("Web shot button clicked")}>
            Explore components
          </WebShotButton>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold tracking-tight">Sushi conveyor</h2>
          <span data-order-count className="rounded-full border border-border px-3 py-1 text-sm tabular-nums text-muted-foreground">
            {plates} {plates === 1 ? "plate" : "plates"} ordered
          </span>
        </div>
        {catalogue.status === "error" ? (
          <p role="alert" className="text-sm text-destructive">{catalogue.error}</p>
        ) : catalogue.status === "loading" ? (
          <Skeleton className="h-[22rem] w-full" />
        ) : (
          <SushiConveyorMenu
            items={dishes}
            eyebrow="Kaiten · Live belt"
            heading="A sushi belt that keeps turning, right on the page."
            caption="Hover to stop the belt, flick to spin it, pick a plate to order."
            autoplay
            onAdd={(dish) => {
              setPlates((count) => count + 1);
              toast.success(`Added ${dish.name}`);
            }}
          />
        )}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-semibold tracking-tight">Dish orbit carousel</h2>
          <span data-orbit-count className="rounded-full border border-border px-3 py-1 text-sm tabular-nums text-muted-foreground">
            {orbitDishes.length} dishes
          </span>
        </div>
        {catalogue.status === "error" ? (
          <p role="alert" className="text-sm text-destructive">{catalogue.error}</p>
        ) : catalogue.status === "loading" ? (
          <Skeleton className="h-[28rem] w-full" />
        ) : (
          <DishOrbitCarousel
            dishes={orbitDishes}
            height="100svh"
            onOrder={(dish) => toast.success(`Ordered ${dish.title} ${dish.subtitle}`)}
          />
        )}
      </section>
    </div>
  );
}
