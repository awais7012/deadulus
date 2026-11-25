// Admin: the registered dashboard template + CRUD over the browser catalogue. Front end only.
import { useState } from "react";
import { GlassyDashboard } from "@/components/blocks/glassy-dashboard/glassy-dashboard";
import { catalog, useCatalog } from "@/lib/shop/catalog";
import { FIXTURE_CATEGORIES, MODEL_BRAND } from "@/lib/shop/fixture";

export function ShopAdminPage() {
  const items = useCatalog();
  const [form, setForm] = useState({ name: "", price: "39", category: FIXTURE_CATEGORIES[0] ?? "shirts", copy: "" });
  return (
    <section className="mx-auto w-full max-w-6xl px-6 py-8">
      <div data-harness="admin-dashboard">
        <GlassyDashboard workspaceName={MODEL_BRAND} initialTheme="dark" panelFrost={10} />
      </div>
      <h1 className="pt-8 text-2xl font-semibold">Products ({items.length})</h1>
      <form className="flex flex-wrap items-end gap-2 py-4" onSubmit={(e) => {
        e.preventDefault();
        const price = Number(form.price);
        if (!form.name.trim() || !Number.isFinite(price) || price <= 0) return;
        catalog.add({ id: `item-${Date.now()}`, name: form.name.trim(), price, category: form.category,
                      copy: form.copy.trim() || form.name.trim(), assetId: items[0]?.assetId ?? "shirts-01",
                      sizes: ["S", "M", "L", "XL"] });
        setForm({ name: "", price: "39", category: form.category, copy: "" });
      }}>
        <label className="text-sm">Name<input aria-label="New product name" className="ml-2 border px-2 py-1" value={form.name}
               onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
        <label className="text-sm">Price<input aria-label="New product price" className="ml-2 w-20 border px-2 py-1" value={form.price}
               onChange={(e) => setForm({ ...form, price: e.target.value })} /></label>
        <label className="text-sm">Copy<input aria-label="New product copy" className="ml-2 border px-2 py-1" value={form.copy}
               onChange={(e) => setForm({ ...form, copy: e.target.value })} /></label>
        <select aria-label="New product category" className="border px-2 py-1" value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {FIXTURE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button type="submit" className="border px-3 py-1">Add product</button>
        <button type="button" className="border px-3 py-1" onClick={() => catalog.reset()}>Reset catalogue</button>
      </form>
      <table className="w-full text-sm">
        <tbody>
          {items.map((p) => (
            <tr key={p.id} data-admin-row={p.id} className="border-t">
              <td className="py-2"><input aria-label={`name ${p.id}`} className="border px-2 py-1" defaultValue={p.name}
                    onBlur={(e) => catalog.update(p.id, { name: e.target.value })} /></td>
              <td><input aria-label={`price ${p.id}`} className="w-20 border px-2 py-1" defaultValue={String(p.price)}
                    onBlur={(e) => catalog.update(p.id, { price: Number(e.target.value) || p.price })} /></td>
              <td className="text-muted-foreground">{p.category}</td>
              <td className="text-right"><button type="button" className="border px-2 py-1" onClick={() => catalog.remove(p.id)}>Delete</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="pt-4 text-xs text-muted-foreground">Demo admin — changes are kept in this browser only (localStorage), no server.</p>
    </section>
  );
}
