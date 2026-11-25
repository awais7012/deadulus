import { MODEL_BRAND, MODEL_CONTACT } from "@/lib/shop/fixture";

export function ShopContactPage() {
  const rows = [["Email", MODEL_CONTACT.email], ["Phone", MODEL_CONTACT.phone],
                ["Address", MODEL_CONTACT.address], ["Hours", MODEL_CONTACT.hours]];
  return (
    <section className="mx-auto w-full max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Contact {MODEL_BRAND}</h1>
      <dl className="pt-4 text-sm leading-6">
        {rows.map(([k, v]) => (<div key={k} className="flex gap-3 py-1"><dt className="w-24 text-muted-foreground">{k}</dt><dd>{v}</dd></div>))}
      </dl>
    </section>
  );
}
