// Deterministic asset choice for N products: one search per product, excluding ids already taken.
// Usage: node scripts/asset-pick.mjs '<json array of {query, category, exclude}>'  → prints JSON ids.
import { loadLibrary, search } from "./lib/asset-search.mjs";
import { readFileSync } from "node:fs";
const root = process.cwd();
const library = loadLibrary(root);
const reqs = JSON.parse(process.argv[2]);
const out = [];
for (const r of reqs) {
  const res = search(r.query, { library, category: r.category ?? null, exclude: r.exclude ?? [], limit: 6, usage: "product card" });
  out.push({ query: r.query, category: r.category, requested: res.requested_category, no_match: res.no_match,
             id: res.candidates[0]?.id ?? null, score: res.candidates[0]?.score ?? null,
             reasons: res.candidates[0]?.reasons ?? [], considered: res.considered, rejected_count: res.rejected_count });
}
console.log(JSON.stringify(out, null, 1));
