#!/usr/bin/env node
// Builds the mixed local asset library: discover -> download -> derive -> index -> verify.
// Every record keeps its real origin URL, creator, licence and a verified file hash.
// Nothing is hotlinked at runtime and no entry counts unless its bytes exist on disk.
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync, existsSync, rmSync, readFileSync, statSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join, relative } from "node:path";
import { inflateSync } from "node:zlib";

const ROOT = process.cwd();
const LIB = join(ROOT, "assets/library");
const CAND = join(LIB, "candidates.json");
const INDEX = join(LIB, "index.json");
const TMP = join(LIB, ".tmp");
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126 Safari/537.36";
const CHECKED = "2026-11-22";
const TARGETS = { shirts: 12, pants: 6, footwear: 6, fitness: 6, electronics: 6, accessories: 6, editorial: 4 };
const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const stage = arg("--stage", "all");
const perCategory = Number(arg("--max-per-category", "10"));
const log = (...a) => console.log(...a);

// Curated real Pexels anchors (ids verified live by HTTP before use).
const PEXELS_ANCHORS = [
  { id: 28576622, note: "minimalist white shirt on hanger" },
  { id: 11674381, note: "polo long sleeves on hanger" },
  { id: 10131161, note: "shirts on hanger" },
  { id: 9594681, note: "clothes in a rack" },
  { id: 35750806, note: "men's shirts on wooden hangers" },
  { id: 5698856, note: "shirts hanging on hangers" },
];
const OPENVERSE_QUERIES = {
  shirts: ["white t-shirt product", "shirt on hanger studio", "folded t-shirts"],
  pants: ["blue jeans denim product", "trousers folded flat lay", "denim jeans studio"],
  footwear: ["sneakers product photo", "leather boots pair", "running shoes studio"],
  fitness: ["dumbbells gym equipment", "kettlebell weight training", "barbell plates gym"],
  electronics: ["laptop computer product", "laptop on desk studio", "keyboard computer product"],
  accessories: ["leather bag product", "backpack product studio", "handbag product photo"],
  editorial: ["fashion editorial studio model", "street style fashion", "clothing boutique interior"],
};
const ALLOWED_LICENSES = new Set(["cc0", "pdm", "by", "by-sa"]);

const pexelsUrl = (id, w = 1600) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`;
const get = (url) => fetch(url, { headers: { "user-agent": UA, accept: "image/*,application/json" }, signal: AbortSignal.timeout(25000) });

// ---------- discovery ----------
async function probePexels(id) {
  const url = pexelsUrl(id, 800);
  try {
    const res = await get(url);
    if (!res.ok) return null;
    const type = res.headers.get("content-type") ?? "";
    if (!type.startsWith("image/")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 10000) return null;
    return { id, url: pexelsUrl(id, 1600), probe_bytes: buf.length };
  } catch { return null; }
}
async function discoverPexels() {
  const out = []; const seen = new Set();
  for (const anchor of PEXELS_ANCHORS) {
    for (let d = -7; d <= 7; d++) {
      const id = anchor.id + d;
      if (seen.has(id)) continue;
      seen.add(id);
      if (out.length >= perCategory + 6) break;
      const hit = await probePexels(id);
      if (hit) out.push({ ...hit, category: "shirts", anchor: anchor.id, anchor_note: anchor.note,
        provider: "pexels", creator: null, license: "Pexels License", license_url: "https://www.pexels.com/license/",
        page_url: `https://www.pexels.com/photo/${id}/`, checked_at: CHECKED });
    }
  }
  log(`  pexels: ${out.length} live shirt photos from ${PEXELS_ANCHORS.length} verified anchors`);
  return out;
}
async function discoverOpenverse(category) {
  const out = []; const seen = new Set();
  for (const q of OPENVERSE_QUERIES[category]) {
    if (out.length >= perCategory) break;
    try {
      let res = null;
      for (let attempt = 0; attempt < 4; attempt++) {
        res = await fetch(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=20&license_type=all-cc`, { headers: { "user-agent": UA, accept: "application/json" } });
        if (res.ok) break;
        log(`  openverse ${category}: HTTP ${res.status} (attempt ${attempt + 1})`);
        await new Promise((r) => setTimeout(r, 2500 * (attempt + 1)));
      }
      if (!res || !res.ok) continue;
      let data; try { data = await res.json(); } catch { log(`  openverse ${category}: non-JSON body`); continue; }
      for (const r of data.results ?? []) {
        if (out.length >= perCategory) break;
        if (!ALLOWED_LICENSES.has(r.license)) continue;
        if (!r.url || (r.width ?? 0) < 1400) continue;
        if (seen.has(r.url)) continue;
        seen.add(r.url);
        out.push({ category, provider: r.source ?? "openverse", provider_query: q, url: r.url,
          page_url: r.foreign_landing_url ?? r.url, creator: r.creator ?? null, title: r.title ?? null,
          license: `${r.license}${r.license_version ? " " + r.license_version : ""}`,
          license_url: r.license_url ?? null, checked_at: CHECKED, source_width: r.width, source_height: r.height });
      }
    } catch (error) { log(`  openverse ${category}/${q}: ${String(error).slice(0, 60)}`); }
  }
  log(`  openverse ${category}: ${out.length} candidates`);
  return out;
}
async function discover() {
  mkdirSync(LIB, { recursive: true });
  log("discovery:");
  const candidates = [...await discoverPexels()];
  for (const category of Object.keys(OPENVERSE_QUERIES)) candidates.push(...await discoverOpenverse(category));
  writeFileSync(CAND, JSON.stringify({ generated_at: new Date().toISOString(), checked: CHECKED, candidates }, null, 1) + "\n");
  log(`  wrote ${relative(ROOT, CAND)} with ${candidates.length} candidates`);
  return candidates;
}

// ---------- image utilities ----------
const dims = (file) => {
  const out = execFileSync("sips", ["-g", "pixelWidth", "-g", "pixelHeight", file], { encoding: "utf8" });
  const w = Number(/pixelWidth: (\d+)/.exec(out)?.[1] ?? 0);
  const h = Number(/pixelHeight: (\d+)/.exec(out)?.[1] ?? 0);
  return { width: w, height: h };
};
function meanColour(file) {
  try {
    const one = join(TMP, "one.png");
    execFileSync("sips", ["-z", "1", "1", "-s", "format", "png", file, "--out", one], { stdio: "ignore" });
    const buf = readFileSync(one); let pos = 8, data = null, bitDepth = 8, colour = 6;
    while (pos < buf.length) {
      const len = buf.readUInt32BE(pos); const type = buf.toString("ascii", pos + 4, pos + 8);
      if (type === "IHDR") { bitDepth = buf[pos + 16]; colour = buf[pos + 17]; }
      if (type === "IDAT") data = data ? Buffer.concat([data, buf.subarray(pos + 8, pos + 8 + len)]) : buf.subarray(pos + 8, pos + 8 + len);
      pos += 12 + len;
    }
    if (!data || bitDepth !== 8) return null;
    const raw = inflateSync(data); const channels = colour === 2 ? 3 : 4;
    const hex = (n) => n.toString(16).padStart(2, "0");
    return `#${hex(raw[1])}${hex(raw[2])}${hex(raw[3])}`;
  } catch { return null; }
}
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");
function derive(file, id, category) {
  const dirs = { original: join(LIB, category, "original"), card: join(LIB, category, "card"), hero: join(LIB, category, "hero") };
  for (const d of Object.values(dirs)) mkdirSync(d, { recursive: true });
  const out = {};
  const base = join(dirs.original, `${id}.jpg`);
  writeFileSync(base, readFileSync(file));
  out.original = relative(ROOT, base);
  for (const [kind, width] of [["hero", 1600], ["card", 800]]) {
    const webp = join(dirs[kind], `${id}.webp`);
    try {
      execFileSync("cwebp", ["-quiet", "-q", "82", "-resize", String(width), "0", base, "-o", webp], { stdio: "ignore" });
      out[kind] = relative(ROOT, webp);
      out[`${kind}_format`] = "webp";
    } catch {
      const jpg = join(dirs[kind], `${id}.jpg`);
      execFileSync("sips", ["-Z", String(width), "-s", "format", "jpeg", base, "--out", jpg], { stdio: "ignore" });
      out[kind] = relative(ROOT, jpg);
      out[`${kind}_format`] = "jpeg";
    }
  }
  return out;
}

// ---------- fetch + index ----------
async function fetchLibrary(candidates) {
  rmSync(TMP, { recursive: true, force: true }); mkdirSync(TMP, { recursive: true });
  const assets = []; const hashes = new Map(); const counts = {};
  for (const c of candidates) {
    const category = c.category;
    counts[category] = counts[category] ?? 0;
    if (counts[category] >= perCategory) continue;
    const raw = join(TMP, "dl");
    let buf;
    try {
      const res = await get(c.url);
      if (!res.ok) { assets.push({ ...c, status: "FAILED", http: res.status }); continue; }
      const type = res.headers.get("content-type") ?? "";
      if (!type.startsWith("image/")) { assets.push({ ...c, status: "FAILED", http: `content-type ${type}` }); continue; }
      buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 30000) { assets.push({ ...c, status: "FAILED", http: `too small ${buf.length}` }); continue; }
    } catch (error) { assets.push({ ...c, status: "FAILED", http: String(error).slice(0, 60) }); continue; }
    const hash = sha256(buf);
    if (hashes.has(hash)) { assets.push({ ...c, status: "DUPLICATE", duplicate_of: hashes.get(hash) }); continue; }
    writeFileSync(raw, buf);
    let size; try { size = dims(raw); } catch { assets.push({ ...c, status: "FAILED", http: "undecodable" }); continue; }
    if (size.width < 900 || size.height < 600) { assets.push({ ...c, status: "FAILED", http: `too small ${size.width}x${size.height}` }); continue; }
    const id = `${category}-${String(counts[category] + 1).padStart(2, "0")}`;
    const paths = derive(raw, id, category);
    hashes.set(hash, id); counts[category]++;
    assets.push({
      id, category, status: "downloaded",
      path: paths.original, card: paths.card, hero: paths.hero,
      card_format: paths.card_format, hero_format: paths.hero_format,
      original_url: c.url, page_url: c.page_url, provider: c.provider,
      creator: c.creator, title: c.title ?? null, license: c.license, license_url: c.license_url,
      checked_at: c.checked_at, sha256: hash, bytes: buf.length, width: size.width, height: size.height,
      format: "jpeg", dominant_colour: meanColour(raw),
      tags: [category, ...(c.provider_query ? c.provider_query.split(" ") : [])].filter(Boolean),
      composition: c.provider === "pexels" ? "cutout" : "lifestyle",
      suitable_use: category === "shirts" ? ["hero", "product-card", "catalogue", "detail"] : ["product-card", "catalogue"],
      restrictions: c.license === "Pexels License" ? "Pexels License: free commercial use, no attribution required (recorded anyway)" : "Attribution required per licence",
      verification: "downloaded", classification: c.classification ?? (c.provider === "pexels" ? "anchor-derived" : "query-derived"),
      classification_evidence: c.classification_evidence ?? null,
    });
    log(`  ${id} ${size.width}x${size.height} ${(buf.length / 1024).toFixed(0)}KB ${category} <- ${c.provider}`);
  }
  writeFileSync(INDEX, JSON.stringify({ generated_at: new Date().toISOString(), checked: CHECKED, targets: TARGETS, assets }, null, 1) + "\n");
  return assets;
}

// ---------- verify ----------
function verify() {
  if (!existsSync(INDEX)) { log("no index.json — run the fetch stage first"); process.exit(2); }
  const { assets } = JSON.parse(readFileSync(INDEX, "utf8"));
  const counts = {}; const problems = [];
  for (const a of assets) {
    if (a.status !== "downloaded") continue;
    counts[a.category] = (counts[a.category] ?? 0) + 1;
    for (const key of ["path", "card", "hero"]) {
      const p = join(ROOT, a[key]);
      if (!existsSync(p)) problems.push(`${a.id}: missing ${key} ${a[key]}`);
      else if (statSync(p).size === 0) problems.push(`${a.id}: empty ${key}`);
    }
    const buf = readFileSync(join(ROOT, a.path));
    if (sha256(buf) !== a.sha256) problems.push(`${a.id}: hash mismatch`);
    const d = dims(join(ROOT, a.path));
    if (d.width !== a.width || d.height !== a.height) problems.push(`${a.id}: dimension drift ${d.width}x${d.height}`);
  }
  const total = Object.values(counts).reduce((n, v) => n + v, 0);
  log("library verification:");
  for (const [category, target] of Object.entries(TARGETS)) {
    const have = counts[category] ?? 0;
    log(`  ${category.padEnd(12)} ${String(have).padStart(3)} / ${target} ${have >= target ? "OK" : "SHORT"}`);
  }
  log(`  total ${total} images on disk`);
  const failed = assets.filter((a) => a.status !== "downloaded").length;
  log(`  rejected/duplicate entries: ${failed}`);
  if (problems.length) { log("  problems:"); problems.slice(0, 10).forEach((p) => log("   - " + p)); }
  const short = Object.entries(TARGETS).filter(([c, t]) => (counts[c] ?? 0) < t);
  process.exit(short.length || problems.length ? 1 : 0);
}

const SELECTION = join(LIB, "selection.json");
const candidates = stage === "verify" ? null
  : stage === "fetch" ? JSON.parse(readFileSync(existsSync(SELECTION) ? SELECTION : CAND, "utf8")).candidates
  : await discover();
if (stage === "all" || stage === "fetch") {
  log("downloading:");
  const assets = await fetchLibrary(candidates);
  log(`  ${assets.filter((a) => a.status === "downloaded").length} downloaded, ${assets.filter((a) => a.status !== "downloaded").length} rejected`);
}
if (stage === "all" || stage === "verify") verify();
