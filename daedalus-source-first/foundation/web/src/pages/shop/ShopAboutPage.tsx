import { MODEL_ABOUT, MODEL_BRAND } from "@/lib/shop/fixture";
import { useCatalog } from "@/lib/shop/catalog";

export function ShopAboutPage() {
  const items = useCatalog();
  const prices = items.map((p) => p.price);
  const facts = [["Products in the catalogue", String(items.length)],
                 ["Categories", [...new Set(items.map((p) => p.category))].join(", ")],
                 ["Price range", prices.length ? `$${Math.min(...prices)} – $${Math.max(...prices)}` : "—"],
                 ["Where the data lives", "This browser only (localStorage); no server, no orders"]];
  return (
    <section className="mx-auto w-full max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold">About {MODEL_BRAND}</h1>
      <p className="pt-4 text-sm leading-6">{MODEL_ABOUT}</p>
      <h2 className="pt-6 text-lg font-medium">This shop at a glance</h2>
      <dl className="pt-2 text-sm leading-6">
        {facts.map(([k, v]) => (<div key={k} className="flex gap-3 py-1"><dt className="w-56 text-muted-foreground">{k}</dt><dd>{v}</dd></div>))}
      </dl>
      <h2 className="pt-6 text-lg font-medium">How this site is put together</h2>
      <p className="pt-2 text-sm leading-6">
        The pages are assembled by the harness from frozen components; the hero is the supplied template mounted
        unmodified; product text comes from the local model; images are chosen deterministically from the local asset
        library. Nothing here is claimed about stock, delivery or payment, because none of it exists in this demo.
      </p>
    </section>
  );
}
