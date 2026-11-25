#!/usr/bin/env node
// TEMPLATE-FIT: the model reads a template's description + anatomy + constraints and the site's real data,
// and returns a PARTS/DATA PLAN. Code validates it; code applies it. No code is written by the model.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
const ROOT = process.cwd();
const [prompt, templateId = "glassy-dashboard", dataSummary = "12 products, 6 categories, $19.99-$49.99, no backend"] = process.argv.slice(2);
const reg = JSON.parse(readFileSync(join(ROOT, "registry/templates/index.json"), "utf8"));
const know = JSON.parse(readFileSync(join(ROOT, "docs/harness-knowledge.json"), "utf8"));
const templateKnowledge = know.filter((k) => k.theme === "template:" + templateId);
const t = reg.templates.find((x) => x.id === templateId);
if (!t) { console.error("unknown template " + templateId); process.exit(2); }
const OPTIONAL = t.anatomy.filter((a) => a.optional).map((a) => a.part);
const REQUIRED = t.anatomy.filter((a) => !a.optional).map((a) => a.part);
const METRICS = ["orders", "revenue", "visitors", "refunds", "automation", "subscribers", "churn", "openTickets"];
const promptText = [
  "You are configuring a UI template that already exists. Do not write code; return one JSON object.",
  "TEMPLATE: " + t.id + " — " + t.description,
  "PARTS: " + t.anatomy.map((a) => a.part + (a.optional ? " (optional)" : " (required)")).join(", "),
  "CONSTRAINTS: " + JSON.stringify(t.constraints),
  "SITE DATA: " + dataSummary,
  templateKnowledge.length ? "TEMPLATE KNOWLEDGE (follow it):\n" + templateKnowledge.map((k) => "[" + k.id + "] " + k.text).join("\n") : "(no template-specific knowledge)",
  "USER REQUEST: " + prompt,
  'Return exactly {"headline": string, "subtitle": string, "parts_off": [string], "labels": [string], "unsupported": [string], "notes": [string]}.',
  "Rules: headline <= 60 chars; subtitle <= 90 chars; parts_off may contain ONLY these optional parts: " + (OPTIONAL.join(", ") || "(none)") + "; never a required part (" + REQUIRED.join(", ") + "); labels is an ordered list of at most 8 tile labels, each <= 18 chars, naming things this site really has (products, catalogue value, average price, categories, ...); every string must be TRUE for the site data above; no reviews, stock, shipping or discounts.",
].join("\n");
const parseJson = (raw) => { const s = raw.trim(); const m = s.match(/\{[\s\S]*\}/); if (!m) throw new Error("no JSON object in output"); return JSON.parse(m[0]); };
function validate(d) {
  const e = [];
  if (typeof d.headline !== "string" || !d.headline.trim()) e.push("headline must be a non-empty string");
  else if (d.headline.length > 60) e.push("headline exceeds 60 characters");
  if (typeof d.subtitle !== "string") e.push("subtitle must be a string");
  else if (d.subtitle.length > 90) e.push("subtitle exceeds 90 characters");
  if (!Array.isArray(d.parts_off)) e.push("parts_off must be an array");
  else for (const p of d.parts_off) {
    if (!OPTIONAL.includes(p)) e.push("parts_off may not contain \"" + p + "\" (required or unknown; optional: " + (OPTIONAL.join(", ") || "none") + ")");
  }
  if (!Array.isArray(d.labels) || d.labels.some((x) => typeof x !== "string" || !x.trim() || x.length > 18)) e.push("labels must be an array of 1-8 non-empty strings <= 18 chars");
  else if (d.labels.length > 8) e.push("labels must have at most 8 entries");
  for (const k of ["unsupported", "notes"]) if (!Array.isArray(d[k]) || d[k].some((x) => typeof x !== "string")) e.push(k + " must be an array of strings");
  return e;
}
async function call(text, temperature) {
  const r = await fetch("http://127.0.0.1:11434/api/generate", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: "qwen2.5-coder:7b", prompt: text, stream: false,
      options: { seed: 1, temperature, num_ctx: 12288, num_predict: 600 } }) });
  const d = await r.json();
  return { raw: d.response ?? "", tokens: d.eval_count ?? null };
}
const trace = { stage: "template.fit", mode: "model", template: t.id, prompt_sha256: createHash("sha256").update(promptText).digest("hex").slice(0, 16),
                input: { anatomy: t.anatomy, constraints: t.constraints, data_summary: dataSummary, request: prompt }, attempts: [] };
let plan = null, err = null;
for (const [i, temperature] of [[1, 0], [2, 0.4]]) {
  const { raw, tokens } = await call(promptText + (i === 1 ? "" : "\n\nVALIDATION ERROR: " + err), temperature);
  let d = null; try { d = parseJson(raw); } catch (ex) { d = null; err = "not valid JSON: " + ex.message; }
  if (d) { const e = validate(d); if (e.length) { err = e.join("; "); d = null; } }
  trace.attempts.push({ attempt: i, temperature, valid: !!d, error: err, raw, tokens });
  if (d) { plan = d; break; }
}
trace.knowledge_ids = templateKnowledge.map((k) => k.id); trace.valid = !!plan; trace.plan = plan; trace.error = err;
mkdirSync(join(ROOT, "evidence/template-fit"), { recursive: true });
writeFileSync(join(ROOT, "evidence/template-fit/trace.json"), JSON.stringify(trace, null, 1) + "\n");
if (!plan) { console.error("FIT REJECTED: " + err); process.exit(1); }
// CODE decides which template metric slot each label fills: the model names, the code integrates.
const RULES = [["orders", /product|item|catalogue|piece|garment/i], ["revenue", /value|total|worth|revenue/i],
               ["visitors", /average|avg|mean|typical|price/i], ["refunds", /lowest|cheapest|from|min/i],
               ["automation", /categor|collection|type|group/i], ["subscribers", /subscriber|member/i],
               ["churn", /churn|lost|retention/i], ["openTickets", /ticket|support|open/i]];
const taken = new Set(); const mapped = {};
for (const label of plan.labels) {
  const rule = RULES.find(([k, re]) => !taken.has(k) && re.test(label));
  const key = rule ? rule[0] : METRICS.find((k) => !taken.has(k));
  if (!key) break;
  taken.add(key); mapped[key] = label;
}
plan.labels_ordered_from_model = plan.labels; plan.labels = mapped;
trace.label_mapping = mapped; trace.labels_from_model = plan.labels_ordered_from_model;
writeFileSync(join(ROOT, "evidence/template-fit/trace.json"), JSON.stringify(trace, null, 1) + "\n");
const ts = "// GENERATED by scripts/template-fit.mjs from the template registry (model plan, validated by code).\n"
  + "export const TEMPLATE_PLAN = " + JSON.stringify({ template: t.id, headline: plan.headline, subtitle: plan.subtitle,
    parts_off: plan.parts_off, labels: plan.labels ?? {}, unsupported: plan.unsupported ?? [], notes: plan.notes ?? [] }, null, 2) + " as const;\n";
writeFileSync(join(ROOT, "foundation/web/src/lib/shop/plan.ts"), ts);
console.log(JSON.stringify(plan, null, 1));
