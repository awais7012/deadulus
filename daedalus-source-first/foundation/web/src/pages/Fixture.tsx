// CONTROLLER-AUTHORED INTEGRATION FIXTURE (not model output).
// Purpose: prove that verified components can be installed, mounted in a suitable layout, given
// compatible data, and keep their canonical design/interactions — independently of Qwen.
// Provenance: all composition and data here is controller-authored; component source is the verified
// registry release; the dish dataset is the documented fixture dataset in src/lib/fixture-dishes.ts.
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DishOrbitCarousel } from "@/components/blocks/dish-orbit-carousel/dish-orbit-carousel";
import { ProductDetail, type DetailItem } from "@/components/blocks/product-detail/product-detail";
import { SushiConveyorMenu } from "@/components/blocks/sushi-conveyor/sushi-conveyor-menu";
import { useProductCatalogue } from "@/lib/blocks/hooks";
import { FIXTURE_CONVEYOR, FIXTURE_ORBIT, fixtureDetail } from "@/lib/fixture-dishes";
import { checkCompatibility } from "@/lib/semantics";

const LINKS = [
  { label: "Menu", href: "#menu" },
  { label: "Showcase", href: "#showcase" },
  { label: "Gate", href: "#gate" },
];

export function Fixture() {
  const [detail, setDetail] = useState<DetailItem | null>(null);
  const catalogue = useProductCatalogue();

  const gate = useMemo(() => {
    const rows = catalogue.items.map((row) => ({ id: row.id, name: row.name, category: row.category, description: row.description }));
    return {
      sushi: checkCompatibility("block.sushi-conveyor", rows),
      orbit: checkCompatibility("block.dish-orbit-carousel", rows),
      catalogue: checkCompatibility("block.product-catalogue", rows),
    };
  }, [catalogue.items]);

  return (
    <div className="min-h-svh bg-background text-foreground antialiased">
      <header data-fixture="nav" className="border-b border-border">
        <div className="container-shell flex flex-wrap items-center justify-between gap-4 py-4">
          <div className="flex items-center gap-3">
            <span className="text-lg font-semibold tracking-tight">Ember &amp; Oak</span>
            <Badge variant="secondary">controller fixture</Badge>
          </div>
          <nav className="flex items-center gap-6 text-sm">
            {LINKS.map((link) => (
              <a key={link.href} href={link.href} className="text-muted-foreground transition-colors hover:text-foreground">
                {link.label}
              </a>
            ))}
            <Link to="/" className="text-muted-foreground transition-colors hover:text-foreground">
              Back to app
            </Link>
          </nav>
        </div>
      </header>

      <section id="menu" data-fixture="menu" className="bg-background">
        <div className="container-shell py-16">
          <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">Kaiten · today</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">From the counter</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            Verified Sushi Conveyor Menu with its own heading, caption and per-plate prices — composed the
            way the canonical component intends, not as a bare widget.
          </p>
          <div className="mt-8">
            <SushiConveyorMenu
              items={FIXTURE_CONVEYOR}
              eyebrow="Chef's selection"
              heading="Five plates on the belt"
              caption="Hover to stop the belt, flick to spin it, pick a plate to order."
              autoplay
              onAdd={(dish) => {
                const item = fixtureDetail(dish.id);
                if (item) setDetail(item);
              }}
            />
          </div>
        </div>
      </section>

      <section id="showcase" data-fixture="showcase">
        <div className="container-shell pb-10 pt-4">
          <p className="text-xs font-medium uppercase tracking-[0.28em] text-muted-foreground">Showcase</p>
          <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">The dish orbit</h2>
        </div>
        <DishOrbitCarousel dishes={FIXTURE_ORBIT} height="100svh" />
      </section>

      <section id="gate" data-fixture="gate" className="bg-muted">
        <div className="container-shell py-16">
          <h2 className="text-2xl font-semibold tracking-tight">Semantic compatibility gate</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            The project's MySQL catalogue is a pottery studio. The gate below is evaluated against the
            live rows from <code>/api/products</code>: food-bound components reject them instead of
            rendering "Studio apron" as a chef's dish.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {(["sushi", "orbit", "catalogue"] as const).map((key) => {
              const result = gate[key];
              return (
                <Card key={key} data-gate-result={key} data-gate-ok={result.ok}>
                  <CardHeader>
                    <CardTitle className="text-base">{result.component}</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <p className={result.ok ? "text-emerald-600" : "text-destructive"}>{result.verdict}</p>
                    <p className="text-muted-foreground">accepts: {result.requirement?.accepts.join(", ") ?? "any"}</p>
                    {result.rejected.slice(0, 3).map((row) => (
                      <p key={String(row.id)} className="text-xs text-muted-foreground">
                        rejected {row.name} ({row.domain})
                      </p>
                    ))}
                    {result.accepted.length > 0 && (
                      <p className="text-xs text-muted-foreground">accepted {result.accepted.length} rows</p>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
          <p className="mt-4 text-xs text-muted-foreground" data-catalogue-status>
            catalogue status: {catalogue.status} · {catalogue.items.length} live rows
          </p>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="container-shell flex flex-wrap items-center justify-between gap-3 py-6 text-sm text-muted-foreground">
          <span>Controller integration fixture · components from the verified registry</span>
          <span>No model-generated code on this page</span>
        </div>
      </footer>

      <ProductDetail
        item={detail}
        onDismiss={() => setDetail(null)}
        action={{ label: "Add to order", onActivate: (item) => toast.success(`Added ${item.title}`) }}
      />
    </div>
  );
}
