// Browser-side catalogue with no backend: one array in localStorage, versioned key.
// Knowledge K9/K10 applied: seed only when absent, stable ids, write on every mutation.
import { useSyncExternalStore } from "react";
import { FIXTURE_PRODUCTS, type FixtureProduct } from "./fixture";

const KEY = "daedalus.shop.catalog.v1";
const seed = (): FixtureProduct[] => FIXTURE_PRODUCTS.map((p) => ({ ...p }));
let items: FixtureProduct[] = load();
const subs = new Set<() => void>();

function load(): FixtureProduct[] {
  try {
    const raw = typeof localStorage === "undefined" ? null : localStorage.getItem(KEY);
    if (raw) { const parsed = JSON.parse(raw); if (Array.isArray(parsed) && parsed.length) return parsed as FixtureProduct[]; }
  } catch { /* corrupt storage falls back to the seed */ }
  return seed();
}
function save() { try { if (typeof localStorage !== "undefined") localStorage.setItem(KEY, JSON.stringify(items)); } catch { /* denied storage */ } subs.forEach((fn) => fn()); }

export function useCatalog(): FixtureProduct[] {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => items, () => items);
}
export const catalog = {
  all: () => items,
  add: (p: FixtureProduct) => { items = [...items, p]; save(); },
  update: (id: string, patch: Partial<FixtureProduct>) => { items = items.map((x) => (x.id === id ? { ...x, ...patch } : x)); save(); },
  remove: (id: string) => { items = items.filter((x) => x.id !== id); save(); },
  reset: () => { items = seed(); save(); },
};
