#!/usr/bin/env node
// Part 4 — deterministic asset-retrieval precision. No model, no network.
// Scores the retriever against the pre-registered list in tests/asset-queries.json and writes the raw
// per-query record, so misses can be inspected without re-running anything.
import { readFileSync, writeFileSync } from "node:fs";
import { argv } from "node:process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { loadLibrary, search } from "../scripts/lib/asset-search.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const { queries } = JSON.parse(readFileSync(join(ROOT, "tests/asset-queries.json"), "utf8"));
const library = loadLibrary(ROOT);
const K = [3, 5];
const rows = [];
for (const { query, expected } of queries) {
  const res = search(query, { library, limit: 5 });
  const got = (res.candidates ?? []).map((c) => c.category);
  const topical = Boolean(expected);
  const row = { query, expected, detected_category: res.requested_category,
    top: got, ids: (res.candidates ?? []).map((c) => c.id) };
  for (const k of K) {
    row[`p${k}`] = topical ? got.slice(0, k).filter((c) => c === expected).length / Math.min(k, k) : null;
  }
  rows.push(row);
}
const p = (k) => {
  const vals = rows.filter((r) => r[`p${k}`] !== null).map((r) => r[`p${k}`]);
  return vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
};
const byCategory = {};
for (const cat of [...new Set(rows.filter((r) => r.expected).map((r) => r.expected))]) {
  const sub = rows.filter((r) => r.expected === cat);
  byCategory[cat] = { queries: sub.length,
    p3: sub.reduce((a, r) => a + r.p3, 0) / sub.length,
    p5: sub.reduce((a, r) => a + r.p5, 0) / sub.length };
}
const misses = rows.filter((r) => r.expected && (r.p3 < 1));
const out = { ran_with: "scripts/lib/asset-search.mjs", library_size: library.length, k: K,
  overall: { p3: p(3), p5: p(5) }, by_category: byCategory,
  misses: misses.map((m) => ({ query: m.query, expected: m.expected, detected: m.detected_category, top: m.top })),
  distractors: rows.filter((r) => !r.expected).map((r) => ({ query: r.query, detected: r.detected_category, top: r.top })),
  rows };
const outIdx = argv.indexOf("--out");
const outPath = outIdx >= 0 ? argv[outIdx + 1] : "docs/asset-precision-results.json";
writeFileSync(join(ROOT, outPath), JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${outPath}`);
console.log(`library=${library.length}  precision@3=${out.overall.p3.toFixed(3)}  precision@5=${out.overall.p5.toFixed(3)}`);
for (const [c, v] of Object.entries(byCategory)) console.log(`  ${c.padEnd(12)} n=${v.queries} p@3=${v.p3.toFixed(3)} p@5=${v.p5.toFixed(3)}`);
console.log(`  misses: ${misses.length} — ${misses.map((m) => m.query + "→" + m.detected).join(", ")}`);
for (const d of out.distractors) console.log(`  distractor ${d.query}: detected=${d.detected} top=${d.top.join(",") || "none"}`);
