// Deterministic slot filler for a mounted template. No model text, no network.
//
// Boundary (from the recorded mount recipe): the template is the component + adapter + page + stylesheet;
// the ONLY writable file is the declared content module. Props and asset ids are filled in memory and
// handed to the typed adapter. Filling never edits a template file, and the verifier proves it.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

export class IllegalWriteError extends Error {}
export class ContentError extends Error {}

const sha256 = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
const shaText = (t) => createHash("sha256").update(t).digest("hex");

export function loadSlotSchema(root, blockId = "block.sneaker-product-hero") {
  const file = join(root, "registry/slots", `${blockId}.json`);
  if (!existsSync(file)) throw new Error(`missing slot schema: ${file}`);
  return JSON.parse(readFileSync(file, "utf8"));
}

/** Hash every template file named by the schema, exactly as the pipeline mounts it. */
export function hashTemplate(root, schema) {
  const out = {};
  for (const [key, entry] of Object.entries(schema.templateFiles)) {
    const abs = join(root, entry.path);
    out[key] = { path: entry.path, sha256: existsSync(abs) ? sha256(abs) : "MISSING",
                 pinned: entry.sha256 };
  }
  return out;
}

export function loadLibrary(root) {
  const file = join(root, "assets/library/index.json");
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).assets.filter((a) => a.status === "downloaded") : [];
}

/** Validate a content object against the schema. Unknown keys and wrong asset categories are rejected. */
export function validateContent(schema, content, library = []) {
  const errors = [];
  const allowed = new Set(schema.contentSlots);
  for (const key of Object.keys(content ?? {})) {
    if (!allowed.has(key)) errors.push(`content key "${key}" is not a declared slot`);
  }
  const domain = content?.domain;
  if (!schema.domainCategories[domain]) errors.push(`domain "${domain}" is not declared (expected one of ${Object.keys(schema.domainCategories).join(", ")})`);
  const products = content?.products ?? [];
  if (!Array.isArray(products) || products.length === 0) errors.push("content.products must be a non-empty array");
  for (const [i, product] of products.entries()) {
    if (!product?.name) errors.push(`products[${i}].name is required`);
    if (typeof product?.price !== "number") errors.push(`products[${i}].price must be a number`);
    const asset = product?.assetId ? library.find((a) => a.id === product.assetId) : null;
    if (product?.assetId && !asset) errors.push(`products[${i}].assetId "${product.assetId}" is not in the library`);
    if (asset) {
      const want = schema.domainCategories[domain];
      if (asset.category !== want) errors.push(`products[${i}].assetId "${asset.id}" is ${asset.category}, not ${want} (asset slot categoryMustMatchDomain)`);
    }
  }
  if (errors.length) throw new ContentError(errors.join("; "));
  return true;
}

const esc = (s) => JSON.stringify(String(s ?? ""));

function renderContentModule(content) {
  // Must satisfy @/lib/product-page#ProductPageContent: plain strings, `details`, `note`; the product
  // list is a separate export and is NOT a field of `content` (Part 5 exposed the first version's error).
  const products = content.products.map((p) => ({ name: p.name, price: p.price, copy: p.copy ?? "", assetId: p.assetId ?? null }));
  return `// Deterministic assembly by scripts/lib/slot-fill.mjs — NOT model text.
// This is the only writable file in the slot schema; no template file is ever edited.
import type { ProductPageContent } from "@/lib/product-page";

export const content: ProductPageContent = {
  brand: ${esc(content.brand)},
  eyebrow: ${esc(content.eyebrow)},
  heading: ${esc(content.heading)},
  intro: ${esc(content.intro)},
  note: ${esc(content.note)},
  details: ${JSON.stringify(content.details ?? [], null, 2)},
};

/** Slot-filled product list. Not part of ProductPageContent; consumed by the adapter/content layer. */
export const catalogue = ${JSON.stringify(products, null, 2)};

export function ProductStory() {
  return (
    <section id="story" className="mx-auto w-full max-w-6xl px-6 py-16">
      <h2 className="text-3xl font-semibold">${content.storyHeading ?? "Story"}</h2>
      <p className="max-w-2xl pt-4 text-sm text-muted-foreground">${content.story ?? ""}</p>
    </section>
  );
}
`;
}

/**
 * Fill the slots. Returns props (for the typed adapter), the asset plan and the single writable file.
 * It never returns a write to a template file.
 */
export function fill(root, schema, content, library = loadLibrary(root)) {
  validateContent(schema, content, library);
  const want = schema.domainCategories[content.domain];
  const selected = content.products.map((p, i) => {
    const asset = p.assetId ? library.find((a) => a.id === p.assetId) : null;
    return {
      index: i, product: p, assetId: asset?.id ?? null,
      servedPath: asset ? `/media/library/${asset.id}.${(asset.card ?? "").split(".").pop()}` : null,
      degraded: !asset,
    };
  });
  const props = {
    title: content.products[0].name,
    description: content.products[0].copy ?? "",
    eyebrow: content.eyebrow,
    variants: selected.map((s, i) => ({
      name: s.product.name,
      src: s.servedPath ?? null,
      swatch: ["#a8a29e", "#c2703f", "#6b7280", "#7c8ea4"][i % 4],
    })),
    // `sizes` is a declared content slot; when the content object has no sizes we pass none (no claim).
    // Size slots accept a label or a size object; objects pass through so optional fields
    // (price/rating/reviews/stock) survive. Nothing is invented when the content supplies no sizes.
    sizes: Array.isArray(content.sizes)
      ? content.sizes.map((v) => (typeof v === "string" ? { label: v } : v))
          .filter((v) => v && typeof v.label === "string" && v.label.trim())
      : [],
    price: content.products[0].price,
    currency: content.currency ?? "$",
    height: "100svh",
  };
  const writable = { [schema.writableFiles[0]]: renderContentModule(content) };
  const assetPlan = { domain: content.domain, expectedAssetCategory: want,
    selected, degraded: selected.some((s) => s.degraded) };
  return { props, writable, assetPlan, contentHash: shaText(JSON.stringify(content)) };
}

/** Write ONLY declared writable files; anything else is an IllegalWriteError. */
export function applyWrites(root, schema, writable) {
  const allowed = new Set(schema.writableFiles);
  for (const path of Object.keys(writable)) {
    if (!allowed.has(path)) throw new IllegalWriteError(`refusing to write "${path}": not a declared slot`);
  }
  for (const [path, text] of Object.entries(writable)) {
    const abs = join(root, path);
    writeFileSync(abs, text);
  }
  return Object.keys(writable);
}

/** Compare template hashes taken before and after filling (and, optionally, the pinned baseline). */
export function verifyIdentity(root, schema, before, { strictBaseline = false } = {}) {
  const after = hashTemplate(root, schema);
  const changed = Object.keys(before).filter((k) => before[k].sha256 !== after[k].sha256)
    .map((k) => ({ file: before[k].path, before: before[k].sha256, after: after[k].sha256 }));
  const drift = Object.keys(after).filter((k) => after[k].sha256 !== after[k].pinned)
    .map((k) => ({ file: after[k].path, actual: after[k].sha256, pinned: after[k].pinned }));
  const ok = changed.length === 0 && (!strictBaseline || drift.length === 0);
  return { ok, changed, baselineDrift: drift, checked: Object.keys(after).length };
}
