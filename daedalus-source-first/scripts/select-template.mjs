#!/usr/bin/env node
// Deterministic template selector. Reads the registry, parses the prompt into constraints, filters, ranks,
// and writes a decision record. No model call: v1 is deterministic on purpose, so the decision is auditable.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
const ROOT = process.cwd();
const reg = JSON.parse(readFileSync(join(ROOT, "registry/templates/index.json"), "utf8"));
const know = JSON.parse(readFileSync(join(ROOT, "docs/harness-knowledge.json"), "utf8"));
const prompt = process.argv[2] ?? "";
const p = prompt.toLowerCase();
const has = (re) => re.test(p);

const parsed = {
  site_types: [
    has(/\bportfolio|personal site|designer|freelanc|cv\b|resume\b/) && "portfolio",
    has(/\badmin\b|\bdashboard\b|\banalytics\b|\bbackoffice\b/) && "admin",
    has(/\bshop|store|e-?commerce|clothing|apparel|shirt|product/) && "shop",
  ].filter(Boolean),
  animation: has(/no anim|plain|simple|minimal|clean|no fancy|no heavy|static/) ? "reduced" : (has(/fancy|animated|3d|heavy|impressive|wow/) ? "heavy" : "any"),
  hide_hints: [["sizes", /size|s\/m\/l\/xl|sizes/], ["reviews", /review/], ["price", /price/], ["colour", /colour|color/]]
    .filter(([, re]) => has(/no |not want|remove|hide|without|don't want|do not want/i) && has(re)).map(([k]) => k),
  features: [
    has(/search/) && "search",
    has(/filter|price range|price/) && "price_filter",
    has(/admin|dashboard/) && "admin_route",
    has(/add|edit|delete|crud|manage/) && "crud",
    has(/cart|basket/) && "cart",
    has(/about page|about us/) && "about_page",
    has(/contact page|contact us/) && "contact_page",
  ].filter(Boolean),
  frontend_only: has(/no backend|front-?end only|without (a )?(backend|server)|static/),
};
const score = (t) => {
  let s = 0; const why = [];
  for (const st of parsed.site_types) if (t.site_types.includes(st)) { s += 4; why.push(`site type ${st}`); }
  if (parsed.animation === "reduced") {
    if (t.constraints.animation === "heavy" && t.constraints.supports_reduced_motion !== true) { why.push("rejected: heavy motion, no reduced-motion support"); return { s: -1, why }; }
    if (t.constraints.animation === "heavy") { s -= 1; why.push("heavy motion but can be reduced (parts/motion plan)"); }
  }
  if (t.status === "NOT_INTAKEN") { s -= 3; why.push("not intaken yet: needs porting before it can be used"); }
  if (t.status === "released-not-mounted") { s -= 1; why.push("released but not yet mounted in the page set"); }
  return { s, why };
};
const candidates = reg.templates.map((t) => ({ id: t.id, role: t.role, status: t.status, ...score(t) }))
  .sort((a, b) => b.s - a.s);
const store = candidates.find((c) => c.s >= 0 && ["storefront-hero"].includes(c.id)) ??
              candidates.find((c) => c.s >= 0 && reg.templates.find((t) => t.id === c.id).site_types.includes("shop"));
const admin = parsed.features.includes("admin_route") ? candidates.find((c) => c.s >= 0 && c.role === "admin-dashboard") : null;
const knowledge = know.filter((k) => {
  if (k.theme === "crud-no-backend") return parsed.features.includes("crud");
  if (k.theme === "filter") return parsed.features.includes("price_filter");
  if (k.theme === "search") return parsed.features.includes("search");
  if (k.theme === "admin-panel") return parsed.features.includes("admin_route");
  if (k.theme === "honesty") return true;
  return false;
});
const parts_plan = {};
if (store) {
  const t = reg.templates.find((x) => x.id === store.id);
  parts_plan[store.id] = { motion: parsed.animation === "reduced" ? "reduced" : "default",
    parts_off: parsed.animation === "reduced" ? t.anatomy.filter((a) => a.optional).map((a) => a.part) : [] };
}
if (admin) parts_plan[admin.id] = { motion: "reduced", parts_on: ["stat_tiles", "chart", "table", "theme_switch"] };
const record = {
  prompt, prompt_sha256: null, parsed,
  candidates: candidates.map((c) => ({ id: c.id, score: c.s, why: c.why })),
  chosen: { store: store?.id ?? null, admin: admin?.id ?? null },
  parts_plan, hero_hide: parsed.hide_hints, knowledge_ids: knowledge.map((k) => k.id), knowledge_delivered: knowledge.length,
  refused: !store && parsed.site_types.includes("shop") ? false : (!store && !admin),
  reason: store ? "storefront template matched the site type; admin template matched the admin feature" : "no template matched",
};
const out = join(ROOT, "evidence/selector"); mkdirSync(out, { recursive: true });
const file = join(out, new Date().toISOString().replace(/[:.]/g, "-") + ".json");
record.prompt_sha256 = (await import("node:crypto")).createHash("sha256").update(prompt).digest("hex").slice(0, 16);
writeFileSync(file, JSON.stringify(record, null, 1) + "\n");
console.log(JSON.stringify(record, null, 1));
