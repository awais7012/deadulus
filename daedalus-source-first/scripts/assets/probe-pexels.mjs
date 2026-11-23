#!/usr/bin/env node
// Probe candidate Pexels photo ids (anchor neighbourhoods + a seeded pool), verify each by HTTP,
// download small previews, and write the raw results. Category assignment is deliberately NOT assumed
// here — the previews are classified from the actual pixels in the next step.
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const LIB = join(ROOT, "assets/library");
const PREV = join(LIB, ".tmp/previews");
const OUT = join(LIB, "probe-results.json");
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126 Safari/537.36";
const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const concurrency = Number(arg("--concurrency", "8"));

// Verified live anchors from the user's supplied shirt photos.
const ANCHORS = [28576622, 11674381, 10131161, 9594681, 35750806, 5698856];
// Seeded pool: real Pexels ids to verify. Wrong ids 404 and are dropped; right ids are kept and
// only used for a category after the actual pixels have been checked.
const POOL = {
  footwear: [2529148, 1598505, 2048548, 1456706, 2929998, 2673209, 1478442, 19090, 1240892, 7862456, 2421374, 2047902],
  pants: [1082528, 4210867, 322207, 934070, 2096773, 6764007, 1040945, 1895019],
  fitness: [1552242, 1552252, 1229356, 2261477, 416778, 703012, 841130, 949126, 3838389, 4056723],
  electronics: [18105, 205421, 265087, 7974, 1229861, 812264, 577585, 4158, 459653, 18109],
  accessories: [904350, 1152077, 1545996, 2905238, 1204464, 934673, 2692626, 994523],
  editorial: [1181686, 1926769, 996329, 157675, 291762, 1043474, 2043590, 1755428],
};

const url = (id, w) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
async function probe(id) {
  try {
    const res = await fetch(url(id, 400), { headers: { "user-agent": UA, accept: "image/*" }, signal: AbortSignal.timeout(12000) });
    if (!res.ok) return { id, status: res.status };
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 5000) return { id, status: `small ${buf.length}` };
    const file = join(PREV, `${id}.jpg`);
    writeFileSync(file, buf);
    return { id, status: "ok", preview: relative(ROOT, file), bytes: buf.length };
  } catch (error) { return { id, status: `error ${String(error).slice(0, 40)}` }; }
}

rmSync(PREV, { recursive: true, force: true }); mkdirSync(PREV, { recursive: true });
const ids = new Map(); // id -> seeds
for (const anchor of ANCHORS) for (let d = -7; d <= 7; d++) {
  const id = anchor + d;
  if (!ids.has(id)) ids.set(id, []);
  ids.get(id).push({ kind: "anchor", anchor });
}
for (const [category, list] of Object.entries(POOL)) for (const id of list) {
  if (!ids.has(id)) ids.set(id, []);
  ids.get(id).push({ kind: "pool", category });
  for (let d = -2; d <= 2; d++) {
    const n = id + d;
    if (d !== 0 && !ids.has(n)) ids.set(n, []);
    if (d !== 0) ids.get(n).push({ kind: "pool-neighbour", category, of: id });
  }
}
const queue = [...ids.entries()].map(([id, seeds]) => ({ id, seeds }));
console.log(`probing ${queue.length} candidate ids with concurrency ${concurrency}...`);
const results = [];
let index = 0;
async function worker() {
  while (index < queue.length) {
    const item = queue[index++];
    const r = await probe(item.id);
    r.seeds = item.seeds;
    results.push(r);
  }
}
await Promise.all(Array.from({ length: concurrency }, worker));
const ok = results.filter((r) => r.status === "ok");
writeFileSync(OUT, JSON.stringify({ probed_at: new Date().toISOString(), probed: results.length, ok: ok.length, results }, null, 1) + "\n");
console.log(`verified ${ok.length} live photos out of ${results.length} probed`);
const bySeed = {};
for (const r of ok) for (const s of r.seeds) {
  const key = s.kind === "anchor" ? "anchor" : s.category;
  bySeed[key] = (bySeed[key] ?? 0) + 1;
}
console.log("live-by-seed:", bySeed);
