// Deterministic asset retrieval over the mixed local library. No model call.
// Selection is driven by the request text; nothing is hardcoded per domain, and every rejection
// carries a reason so the trace can show why an asset was not chosen.
import { readFileSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

export const CATEGORY_HINTS = {
  shirts: ["shirt", "shirts", "t-shirt", "tshirt", "tee", "top", "clothing", "apparel", "garment", "fashion", "brand"],
  pants: ["pant", "pants", "trouser", "trousers", "jean", "jeans", "denim", "bottom"],
  footwear: ["shoe", "shoes", "sneaker", "sneakers", "boot", "boots", "footwear", "trainer", "trainers", "sneakerhead"],
  fitness: ["gym", "fitness", "dumbbell", "dumbbells", "weight", "weights", "barbell", "workout", "training", "exercise"],
  electronics: ["laptop", "laptops", "computer", "electronics", "device", "tech", "keyboard", "monitor"],
  accessories: ["bag", "bags", "backpack", "handbag", "accessory", "accessories", "luggage", "wallet"],
  editorial: ["editorial", "lifestyle", "model", "portrait", "lookbook", "campaign", "story", "about", "brand story"],
};
const STOP = new Set(["build", "modern", "website", "site", "store", "shop", "ecommerce", "e-commerce", "online", "for", "a", "an", "the", "that", "sells", "sell", "with", "and", "of", "to", "in", "on", "brand", "named", "clothing", "premium"]);

export function loadLibrary(root) {
  const file = join(root, "assets/library/index.json");
  if (!existsSync(file)) throw new Error(`asset library index missing: ${file}`);
  const data = JSON.parse(readFileSync(file, "utf8"));
  return (data.assets ?? []).filter((a) => a.status === "downloaded");
}

export function guessCategories(text) {
  const tokens = String(text).toLowerCase().split(/[^a-z-]+/).filter(Boolean);
  const hits = [];
  for (const [category, words] of Object.entries(CATEGORY_HINTS)) {
    if (words.some((w) => tokens.includes(w))) hits.push(category);
  }
  return hits;
}

const compositionBias = (text) => {
  const t = String(text).toLowerCase();
  if (/hero|banner|landing|headline/.test(t)) return "hero";
  if (/card|grid|product|collection|catalogue/.test(t)) return "product-card";
  return null;
};

/**
 * @param {string} query
 * @param {{library:Array, category?:string|null, limit?:number, exclude?:string[], usage?:string}} cfg
 */
export function search(query, { library, category = null, limit = 6, exclude = [], usage = null } = {}) {
  const tokens = String(query).toLowerCase().split(/[^a-z-]+/).filter((t) => t && !STOP.has(t));
  const guessed = guessCategories(query);
  // a section's own wording wins over the global request when it names imagery explicitly
  const usageGuess = usage ? guessCategories(usage) : [];
  const target = usageGuess[0] ?? category ?? guessed[0] ?? null;
  const bias = compositionBias(usage ?? query);
  const scored = [];
  const rejected = [];
  for (const a of library) {
    if (exclude.includes(a.id)) { rejected.push({ id: a.id, reason: "already selected for another section" }); continue; }
    let score = 0; const reasons = [];
    if (target && a.category === target) { score += 4; reasons.push(`category ${a.category} matches the requested kind of imagery`); }
    else if (target) { rejected.push({ id: a.id, reason: `category ${a.category} does not match the requested ${target}` }); continue; }
    const tagHits = (a.tags ?? []).filter((t) => tokens.includes(String(t).toLowerCase()));
    if (tagHits.length) { score += tagHits.length; reasons.push(`tag match: ${tagHits.join(", ")}`); }
    // POST-TEST AMENDMENT (Part 4 finding): composition bonuses must never create a match on their own.
    // Before this, an off-topic query (coffee, pizza, mountain landscape) scored 0.5 on every cutout
    // asset and returned five accessories instead of nothing. A candidate now needs a content signal
    // (a category match or a tag match) before framing bonuses can add to it.
    const contentSignal = (target ? 4 : 0) + tagHits.length;
    if (contentSignal > 0) {
      if (bias && (a.suitable_use ?? []).includes(bias)) { score += 2; reasons.push(`suitable for ${bias}`); }
      if (a.composition === "cutout") { score += 0.5; reasons.push("cutout framing suits product display"); }
    }
    if (score <= 0) { rejected.push({ id: a.id, reason: "no query term matched" }); continue; }
    scored.push({ a, score, reasons });
  }
  scored.sort((x, y) => (y.score - x.score) || x.a.id.localeCompare(y.a.id));
  const candidates = scored.slice(0, limit).map(({ a, score, reasons }, i) => ({
    rank: i + 1, id: a.id, category: a.category, score,
    card: a.card, hero: a.hero, original: a.path, width: a.width, height: a.height,
    composition: a.composition, dominant_colour: a.dominant_colour, suitable_use: a.suitable_use,
    provider: a.provider, page_url: a.page_url, license: a.license, sha256: a.sha256,
    alt: `${a.category.replace(/^\w/, (c) => c.toUpperCase())} photography from the local asset library (${a.id})`,
    reasons,
  }));
  const noMatch = candidates.length === 0;
  return { query, requested_category: target, composition_bias: bias, candidates, no_match: noMatch, rejected: rejected.slice(0, 40), rejected_count: rejected.length, considered: library.length };
}

export const publicPath = (asset, kind = "card") => `/media/library/${asset.id}.${kind === "hero" ? (asset.hero ?? "").split(".").pop() : (asset.card ?? "").split(".").pop()}`;
export const relTo = (root, p) => relative(root, p);
