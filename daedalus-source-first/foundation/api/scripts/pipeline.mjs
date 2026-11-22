// Daedalus reusable generation entrypoint (Phase 1–9). Arbitrary request in, traced plan +
// retrieval + source packages + source-preserving composition (+ optional one live Qwen build) out.
//
//   node --env-file=../../.env scripts/pipeline.mjs --request "..." --mode plan
//   node --env-file=../../.env scripts/pipeline.mjs --request "..." --mode generate --out shop-run
//
// Deterministic stages are labelled "deterministic"; the bounded Qwen planning call and the slot
// authoring call are labelled "qwen". No hardcoded component selection.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { Trace, sha } from "./trace.mjs";
import { loadCompositionRoles, resolveChrome, resolveMounts } from "./composition-roles.mjs";
import { loadVisualContracts, visualReadiness, compositionProblems } from "./visual-contract.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const API = join(here, "..");
const ROOT = join(API, "..", "..");
const WEB = join(ROOT, "foundation", "web");
const PY = join(ROOT, "..", ".venv", "bin", "python");
const MODEL = "qwen2.5-coder:7b";
const DIGEST = "dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364";
const WRAPPER = "src/components/generated/ShopGenerated.tsx";

const argv = process.argv.slice(2);
const opt = (name, fallback) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : fallback; };
const REQUEST = opt("--request", "");
const MODE = opt("--mode", "plan");
const OUT = opt("--out", `${MODE}-run`);
const MAX_REPAIRS = Number(opt("--max-repairs", "2"));
const PORT = Number(opt("--port", "4440"));
if (!REQUEST) { console.error("usage: pipeline.mjs --request \"...\" [--mode plan|generate] [--out name]"); process.exit(2); }

const slug = REQUEST.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/-+$/, "");
const runId = `pipeline-${MODE}-${slug}-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const trace = new Trace(ROOT, runId);
console.log(`trace: ${relative(ROOT, trace.dir)}`);

const run = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const jsonOut = (res) => { try { return JSON.parse(res.stdout); } catch { return null; } };

// ---------------------------------------------------------------------------------------------
// Capability policy (deterministic, reviewable, calibrated). Support is decided by declared
// capability types, not keyword score: a positive score alone never accepts a component.
// ---------------------------------------------------------------------------------------------
const THRESHOLD = 2.0;
const CAPABILITY_SUPPORT = {
  catalog: ["block.product-catalogue", "block.sushi-conveyor", "block.dish-orbit-carousel"],
  detail: ["block.product-detail"],
  cta: ["block.magnetic-button", "block.web-shot-button", "block.send-button"],
  gallery: ["block.dish-orbit-carousel"],
  metrics: ["block.analytics-metrics"],
  dashboard: ["block.glassy-dashboard"],
  "product-hero": ["block.sneaker-product-hero"],
  thread: ["block.chat-thread"],
};
const CAPABILITY_QUERY = {
  catalog: "product catalogue grid of items with images prices and add to cart",
  detail: "product detail dialog for one item with price and add to cart",
  cta: "animated call to action button",
  gallery: "image gallery showcase carousel of items",
  metrics: "analytics metrics widgets and charts",
  dashboard: "analytics dashboard workspace with charts activity table operations board and csv export",
  "product-hero": "oversized product hero for one item with colourways size selection price and add to cart",
  thread: "conversation message thread chat history",
  feed: "feed of posts with comments and votes",
  votes: "upvote downvote score control",
  editor: "rich text article editor with drafts",
  articles: "article list and article detail pages",
  conversation: "conversation list and messaging inbox",
  auth: "login and signup pages with forms",
  moderation: "moderation queue and reported content",
  nav: "site navigation bar with links",
  hero: "hero section with headline copy and imagery",
  footer: "site footer with columns links and legal",
};
const DOMAINS = [
  { appType: "restaurant", test: /restaurant|menu|dish|food|sushi|cafe|bistro|kitchen/i, caps: ["nav", "hero", "catalog", "detail", "cta", "footer"], pages: ["home", "menu", "dish detail"], features: ["hero", "menu browsing", "dish detail", "call to action"], backend: ["catalogue read API"], models: ["products"] },
  { appType: "shop", test: /product page|product hero|single product|one product|sneaker|shoe|footwear|apparel|trainer/i, caps: ["nav", "product-hero", "cta", "footer"], pages: ["product page"], features: ["product hero", "colourway selection", "size selection", "add to cart"], backend: ["catalogue read API"], models: ["products"] },
  { appType: "shop", test: /shop|store|storefront|boutique|catalogue|ecommerce|pottery|merch|product/i, caps: ["nav", "hero", "catalog", "detail", "cta", "footer"], pages: ["home", "collection", "product detail"], features: ["hero", "collection grid", "product detail", "add to basket"], backend: ["catalogue read API"], models: ["products"] },
  { appType: "dashboard", test: /dashboard|analytics|reporting|operations board/i, caps: ["dashboard"], pages: ["dashboard"], features: ["kpi cards", "charts", "activity table", "csv export"], backend: ["aggregate read API"], models: ["records"] },
  { appType: "community", test: /community|reddit|forum|posts?|comments?|votes?|moderation|threaded/i, caps: ["nav", "hero", "feed", "thread", "votes", "auth", "moderation", "footer"], pages: ["home feed", "post page", "community page"], features: ["feed", "threaded comments", "voting", "authentication", "moderation"], backend: ["posts/comments/votes write API", "pagination", "users and roles"], models: ["users", "posts", "comments", "votes", "communities"] },
  { appType: "publishing", test: /publish|blog|article|editor|cms|draft/i, caps: ["nav", "hero", "articles", "editor", "auth", "footer"], pages: ["home", "article", "editor"], features: ["article list", "article reading", "draft editor", "publish flow"], backend: ["articles/drafts CRUD", "media handling", "users and roles"], models: ["users", "articles", "drafts", "revisions"] },
  { appType: "messaging", test: /messaging|chat|whatsapp|conversation|inbox/i, caps: ["nav", "conversation", "thread", "auth", "footer"], pages: ["inbox", "conversation"], features: ["conversation list", "message thread", "send message"], backend: ["messages persistence", "realtime or polling", "users"], models: ["users", "conversations", "messages"] },
];
const LABELS = {
  nav: "site navigation", hero: "hero section", catalog: "product collection", detail: "product detail", cta: "animated call to action",
  gallery: "image gallery", metrics: "analytics metrics", dashboard: "analytics dashboard", thread: "message thread", feed: "post feed", votes: "voting control",
  editor: "content editor", articles: "article list/detail", conversation: "conversation list", auth: "authentication",
  moderation: "moderation tools", footer: "site footer",
};

// ---------------------------------------------------------------------------------------------
// Phase 2 — planning (deterministic baseline + bounded Qwen plan, validated)
// ---------------------------------------------------------------------------------------------
function deterministicPlan(request) {
  const domain = DOMAINS.find((d) => d.test.test(request)) ?? null;
  const appType = domain?.appType ?? "other";
  const capabilities = (domain?.caps ?? ["nav", "hero", "footer"]).map((type) => ({ type, label: LABELS[type] ?? type, severity: "required" }));
  return {
    appType, pages: domain?.pages ?? ["home"], features: domain?.features ?? [], backend: domain?.backend ?? [],
    dataModels: domain?.models ?? [], visual: ["responsive 375/768/1280", "token-based palette", "one h1 per page"],
    capabilities,
    missing: capabilities.filter((c) => !CAPABILITY_SUPPORT[c.type]).map((c) => c.type),
  };
}

const PLAN_SCHEMA = `{"appType":"restaurant|shop|community|publishing|messaging|dashboard|other","pages":[string],"features":[string],"backend":[string],"dataModels":[string],"visual":[string],"capabilities":[{"type":"nav|hero|catalog|detail|cta|gallery|footer|feed|thread|votes|editor|articles|conversation|auth|moderation|metrics","label":string}],"missing":[string]}`;

async function ollama(prompt, { numPredict = 900, temperature = 0, seed = 1 } = {}) {
  const started = Date.now();
  const res = await fetch("http://127.0.0.1:11434/api/generate", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: MODEL, prompt, raw: true, stream: false, options: { num_ctx: 6144, num_predict: numPredict, temperature, seed, stop: ["<|im_end|>"] } }),
  });
  if (!res.ok) throw new Error(`Ollama ${res.status}`);
  const body = await res.json();
  return { body, seconds: Math.round((Date.now() - started) / 1000) };
}

const chatml = (system, user) => `<|im_start|>system\n${system}\n<|im_end|>\n<|im_start|>user\n${user}<|im_end|>\n<|im_start|>assistant\n`;

function extractJson(text) {
  const fenced = text.replace(/```[a-z]*/gi, "");
  const start = fenced.indexOf("{");
  if (start < 0) return null;
  let depth = 0;
  for (let i = start; i < fenced.length; i += 1) {
    if (fenced[i] === "{") depth += 1;
    if (fenced[i] === "}") { depth -= 1; if (depth === 0) { try { return JSON.parse(fenced.slice(start, i + 1)); } catch { return null; } } }
  }
  return null;
}

/** Tolerant shape repair: models often return a string where a string[] is required. */
function normalisePlanShape(raw) {
  if (!raw || typeof raw !== "object") return raw;
  const out = { ...raw };
  for (const key of ["pages", "features", "backend", "dataModels", "visual", "missing"]) {
    const value = out[key];
    if (typeof value === "string") out[key] = value.trim() ? [value.trim()] : [];
    else if (!Array.isArray(value)) out[key] = value === undefined || value === null ? [] : [String(value)];
  }
  if (Array.isArray(out.capabilities)) {
    out.capabilities = out.capabilities.map((cap) => {
      if (typeof cap === "string") return { type: cap.replace(/[^a-z]/gi, "").toLowerCase(), label: cap };
      const type = typeof cap?.type === "string" ? cap.type.trim().toLowerCase().replace(/[^a-z]/g, "") : "";
      return { ...cap, type, label: typeof cap?.label === "string" ? cap.label : type };
    });
  }
  return out;
}

function validatePlan(plan) {
  const problems = [];
  const allowed = new Set(["restaurant", "shop", "community", "publishing", "messaging", "dashboard", "other"]);
  if (!plan || typeof plan !== "object") return ["not an object"];
  if (!allowed.has(plan.appType)) problems.push("invalid appType");
  for (const key of ["pages", "features", "backend", "dataModels", "visual", "missing"]) {
    if (!Array.isArray(plan[key]) || plan[key].some((v) => typeof v !== "string")) problems.push(`${key} must be string[]`);
  }
  if (!Array.isArray(plan.capabilities) || plan.capabilities.length === 0) problems.push("capabilities must be a non-empty array");
  else plan.capabilities.forEach((c, i) => {
    if (typeof c?.type !== "string" || !/^[a-z]+$/.test(c.type)) problems.push(`capabilities[${i}].type invalid`);
    if (typeof c?.label !== "string") problems.push(`capabilities[${i}].label invalid`);
  });
  return problems;
}

// ---------------------------------------------------------------------------------------------
// Phase 3 — real MySQL retrieval (existing CLI), calibrated acceptance
// ---------------------------------------------------------------------------------------------
function registryCandidates(query) {
  const res = run("node", ["--env-file=../../.env", join(API, "scripts", "registry.mjs"), "retrieve", query], API);
  const parsed = jsonOut(res);
  if (!parsed) throw new Error(`retrieval failed for "${query}": ${(res.stderr || res.stdout).slice(0, 300)}`);
  return parsed;
}

function resolveCapability(type) {
  const query = CAPABILITY_QUERY[type] ?? type;
  const candidates = registryCandidates(query);
  const supported = CAPABILITY_SUPPORT[type] ?? [];
  const accepted = candidates
    .filter((c) => supported.includes(c.id) && c.score >= THRESHOLD)
    .map((c) => ({ id: c.id, score: c.score, reasons: c.reasons, contract: { symbol: c.contract?.symbol, importPath: c.contract?.importPath, props: c.contract?.props } }));
  const rejected = candidates
    .filter((c) => c.score > 0 && !accepted.some((a) => a.id === c.id))
    .map((c) => ({ id: c.id, score: c.score, reason: supported.length ? `declares no "${type}" capability` : `no component in the registry declares "${type}"` }));
  return {
    type, query, status: accepted.length ? "supported" : "NO_MATCH",
    chosen: accepted[0] ?? null, alternatives: accepted.slice(1), rejected,
    candidates: candidates.map((c) => ({ id: c.id, score: c.score })),
  };
}

// ---------------------------------------------------------------------------------------------
// Phase 4 — task-specific source package (compiler contract, token-budgeted)
// ---------------------------------------------------------------------------------------------
// A component's compiler contract lives either in an intake release (registry/releases/<id>/<ver>)
// or, for the Gate-C blocks only, in registry/contracts/<id>. Resolve both.
function resolveRelease(id) {
  const pointer = join(ROOT, "registry", "active", `${id}.json`);
  if (existsSync(pointer)) {
    const version = JSON.parse(readFileSync(pointer, "utf8")).version;
    const dir = join(ROOT, "registry", "releases", id, version);
    if (existsSync(join(dir, "contract.json"))) return { dir, version, kind: "release" };
  }
  const gate = join(ROOT, "registry", "contracts", id);
  if (existsSync(join(gate, "contract.json"))) return { dir: gate, version: "gate-c", kind: "contract" };
  return null;
}

function sourcePackage(id, budgetTokens = 900) {
  const resolved = resolveRelease(id);
  if (!resolved) throw new Error(`no compiler contract found for ${id}`);
  const { dir: release, version, kind } = resolved;
  const contract = JSON.parse(readFileSync(join(release, "contract.json"), "utf8"));
  const intake = existsSync(join(release, "intake.json")) ? JSON.parse(readFileSync(join(release, "intake.json"), "utf8")) : {};
  const manifest = existsSync(join(release, "manifest.json")) ? JSON.parse(readFileSync(join(release, "manifest.json"), "utf8")) : { version, files: [] };
  const example = readFileSync(join(release, "example.tsx"), "utf8");
  const props = contract.signatures[0].props.map((p) => `${p.name}${p.required ? "" : "?"}: ${p.type}`);
  // Only the declarations the exposed props reference (keeps the package task-specific and small).
  const propText = props.join(" ");
  const referenced = new Set((propText.match(/[A-Z][A-Za-z0-9]+/g) ?? []));
  // Transitive closure: pull in declarations referenced by already-included declarations.
  const wanted = new Set(referenced);
  let picked = [];
  for (let pass = 0; pass < 4; pass += 1) {
    picked = Object.entries(contract.declarations).filter(([key, text]) => {
      const name = key.split("#")[1] ?? key;
      return wanted.has(name) || propText.includes(name);
    });
    let grew = false;
    for (const [, text] of picked) {
      for (const name of text.match(/[A-Z][A-Za-z0-9]+/g) ?? []) {
        if (!wanted.has(name)) { wanted.add(name); grew = true; }
      }
    }
    if (!grew) break;
  }
  const declarations = picked.map(([key, text]) => `${key}\n${text}`).join("\n\n");
  const parts = [
    { key: "import", text: `import { ${contract.symbol} } from "${contract.importPath}";`, tokens: 30 },
    { key: "props", text: props.join("\n"), tokens: Math.ceil(props.join("\n").length / 4) },
    { key: "declarations", text: declarations, tokens: Math.ceil(declarations.length / 4) },
    { key: "deps", text: contract.dependencies.map((d) => `${d.package}@${d.version}`).join(", "), tokens: 20 },
    { key: "capabilities", text: (intake.capabilities ?? []).join(", "), tokens: 25 },
    { key: "limitations", text: (intake.limitations ?? []).join(" ").slice(0, 400), tokens: 60 },
    { key: "example", text: example.slice(0, 600), tokens: 150 },
  ];
  const included = []; const omitted = []; let used = 0;
  for (const part of parts) {
    if (used + part.tokens <= budgetTokens) { included.push(part); used += part.tokens; }
    else omitted.push(part.key);
  }
  return {
    id, version: manifest.version, sourceKind: kind, canonicalSha256: manifest.files?.find((f) => f.role === "canonical")?.sha256 ?? null,
    budgetTokens, usedTokens: used, included, omitted,
    text: included.map((p) => `# ${p.key}\n${p.text}`).join("\n\n"),
    safeCustomization: "props and slots only; never edit the canonical source, never wrap it in a container that changes its width/spacing",
  };
}

function knowledge(query) {
  const res = run("node", ["--env-file=../../.env", join(API, "scripts", "knowledge.mjs"), "retrieve", query], API);
  return jsonOut(res) ?? [];
}

// ---------------------------------------------------------------------------------------------
// Phase 5 — composition (deterministic): sections, mounts, layout constraints
// ---------------------------------------------------------------------------------------------
const MOUNT_RULES = {
  "block.product-catalogue": { mount: "catalogueElement", layout: "full-width inside `container-shell`; no second max-width wrapper; grid handles its own responsive columns" },
  "block.product-detail": { mount: "detailElement", layout: "rendered once outside the sections (dialog); never wrapped" },
  "block.magnetic-button": { mount: "ctaElement", layout: "placed inside the hero on a token surface; contrast checked in the browser" },
  "block.sushi-conveyor": { mount: "catalogueElement", layout: "needs >=1024px for the wide layout; pass eyebrow/heading/caption; do not wrap in a second container" },
  "block.dish-orbit-carousel": { mount: "galleryElement", layout: "pins the document scroll; give it its own section and height" },
  "block.chat-thread": { mount: "threadElement", layout: "own section with a fixed height" },
};

function compose(plan, retrieval) {
  const chosen = retrieval.filter((r) => r.status === "supported");
  const mounts = chosen.map((r) => ({ type: r.type, id: r.chosen.id, ...(MOUNT_RULES[r.chosen.id] ?? { mount: "unknown", layout: "unverified" }) }));
  const unsupported = retrieval.filter((r) => r.status === "NO_MATCH").map((r) => r.type);
  return {
    sections: ["nav", "hero", "catalogue", "story", "footer"].map((section) => ({
      section,
      owner: section === "catalogue" ? "controller mount + model framing" : "model slot",
    })),
    mounts,
    modelAuthoredSlots: ["NAV", "HERO", "CATALOGUE", "STORY", "FOOTER"],
    unsupportedCapabilities: unsupported,
    rule: "verified components are mounted by the controller with their content props; the model writes only section framing/copy around the mounts",
  };
}

// ---------------------------------------------------------------------------------------------
// Generation shell + slot contract
// ---------------------------------------------------------------------------------------------
const SHELL = (slots) => `import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ProductCatalogue } from "@/components/blocks/product-catalogue";
import { ProductDetail } from "@/components/blocks/product-detail/product-detail";
import { MagneticButton } from "@/components/blocks/magnetic-button";
import { useShopSite } from "@/lib/shop";

export default function Generated() {
  const shop = useShopSite();
  const ctaElement = <MagneticButton onClick={shop.goToCatalogue}>Browse the collection</MagneticButton>;
  const catalogueElement = (
    <ProductCatalogue
      items={shop.items}
      status={shop.status}
      error={shop.error}
      onRetry={shop.reload}
      onAdd={shop.add}
      onSelect={shop.select}
      emptyLabel="The kiln is still warm — new work is coming."
    />
  );
  const detailElement = (
    <ProductDetail item={shop.detail} onDismiss={shop.closeDetail} action={{ label: "Add to basket", onActivate: shop.addDetail }} />
  );
  return (
    <div className="min-h-svh bg-background text-foreground antialiased">
      <header data-slot="nav">
${slots.NAV}
      </header>
      <section data-slot="hero" className="bg-primary text-primary-foreground">
${slots.HERO}
      </section>
      <section id="catalogue" data-slot="catalogue">
${slots.CATALOGUE}
        <div className="container-shell pb-16">{catalogueElement}</div>
      </section>
      <section id="story" data-slot="story">
${slots.STORY}
      </section>
      <footer data-slot="footer">
${slots.FOOTER}
      </footer>
      {detailElement}
    </div>
  );
}
`;

function slotContract(request, plan, retrieval, packages) {
  const supported = retrieval.filter((r) => r.status === "supported")
    .map((r) => `- ${r.chosen.id} → mount {${MOUNT_RULES[r.chosen.id]?.mount ?? "unknown"}}; ${MOUNT_RULES[r.chosen.id]?.layout ?? ""}`);
  return [
    request,
    "",
    "You are writing five JSX section blocks for a verified-component page. The controller owns the shell,",
    "the imports, the data and three mounted components (ctaElement, catalogueElement, detailElement).",
    "Return exactly five blocks in this order. Delimit each block with <NAV>...</NAV> (or `NAV:`);",
    "the delimiter tags are NOT part of the JSX and must not be nested inside the content.",
    "NAV: contents of the top <header>. HERO: contents of the hero <section> (must contain {ctaElement}).",
    "CATALOGUE: intro framing for the collection (must contain no catalogue element; the shell adds it below).",
    "STORY: contents of #story. FOOTER: contents of the <footer>.",
    "No <main>, no <header>/<section>/<footer> tags, no imports, no fences, no prose outside the blocks.",
    "",
    "Bindings: shop = { name, status, error, reload, items, detail, select, closeDetail, add, addDetail, added, compatibility, goToCatalogue, links }",
    "shop.links: { label, href }[]; shop.items: products from MySQL (usable for counts/copy).",
    "",
    "Design requirements: wrap each block's content in <div className=\"container-shell\"> (padding/centring);",
    "desktop nav row visible from md up (hidden md:flex) AND a mobile link row; exactly ONE <h1> (in HERO);",
    "theme tokens only (bg-background/text-foreground/bg-card/border-border/text-muted-foreground);",
    "no raw palette classes; no h-screen; headings text-3xl+, body text-sm+; generous py-16 spacing.",
    "",
    "Verified components already mounted by the controller (do not re-implement or re-mount them):",
    ...supported,
    "",
    "Compiler-extracted source package for the selected components:",
    ...packages.map((p) => `--- ${p.id}@${p.version} ---\n${p.text}`),
    "",
    "Return the five labelled blocks only.",
  ].join("\n");
}

export function extractLabelled(text, labels) {
  const cleaned = text.replace(/```[a-zA-Z]*/g, "");
  // Form A: tag delimiters — <NAV> ... </NAV> (the tags are delimiters, not JSX elements).
  const byTag = {};
  for (const label of labels) {
    const m = cleaned.match(new RegExp(`<${label}>([\\s\\S]*?)<\\/${label}>`, "i"));
    if (m) byTag[label] = m[1].trim();
  }
  if (labels.every((label) => byTag[label])) return byTag;
  // Form B: labelled blocks — NAV: ...
  const marks = [];
  for (const label of labels) {
    const m = cleaned.match(new RegExp(`(^|\\n)\\s*${label}\\s*:`, "i"));
    if (m) marks.push({ label, index: m.index + (m[1] === "\n" ? 1 : 0) });
  }
  marks.sort((a, b) => a.index - b.index);
  const out = {};
  for (let i = 0; i < marks.length; i += 1) {
    const start = marks[i].index;
    const end = i + 1 < marks.length ? marks[i + 1].index : cleaned.length;
    out[marks[i].label] = cleaned.slice(start, end).replace(/^\s*[A-Z]+\s*:/, "").trim();
  }
  return out;
}

function slotProblems(slots) {
  const problems = [];
  for (const label of ["NAV", "HERO", "CATALOGUE", "STORY", "FOOTER"]) {
    if (!slots[label]) problems.push(`${label} missing`);
    else if (/<\s*main[\s>]/i.test(slots[label]) || /^\s*import\s/m.test(slots[label])) problems.push(`${label} contains <main>/import`);
  }
  if (slots.HERO && !slots.HERO.includes("ctaElement")) problems.push("HERO does not place {ctaElement}");
  const shells = ["NAV", "HERO", "CATALOGUE", "STORY", "FOOTER"].filter((l) => (slots[l] ?? "").includes("container-shell")).length;
  if (shells < 4) problems.push(`only ${shells}/5 blocks use container-shell`);
  const all = Object.values(slots).join("\n");
  if (/(^|\s)(bg|text|border)-(white|black|gray-\d{2,3}|slate-\d{2,3})(\s|"|$)/.test(all)) problems.push("raw palette classes");
  if (/https?:\/\//.test(all)) problems.push("external URL in markup");
  return problems;
}


// ---------------------------------------------------------------------------------------------
// Dashboard generation: the controller owns the page, data and mounting; Qwen authors only the
// bounded presentation module (branding + panel titles + one screen-reader sentence).
// ---------------------------------------------------------------------------------------------
const DASHBOARD_FILE = "src/components/generated/DashboardContent.tsx";

function extractModule(text) {
  const cleaned = text.replace(/```[a-zA-Z]*/g, "").trim();
  return cleaned.replace(/^(?:import[^\n]*\n)+/, "").trim();
}

function moduleProblems(authored) {
  const problems = [];
  if (!/export const presentation\s*:\s*DashboardPresentation\b/.test(authored)) problems.push("missing typed `export const presentation: DashboardPresentation`");
  if (!/workspaceName\s*:/.test(authored)) problems.push("missing workspaceName");
  if (!/titles\s*:/.test(authored)) problems.push("missing titles object");
  if (!/export function DashboardIntro\b/.test(authored)) problems.push("missing `export function DashboardIntro`");
  if (!/<span\b/.test(authored)) problems.push("DashboardIntro must return a <span>");
  if (/<\s*(div|section|main|header|footer|nav|img|canvas|svg|button|input)\b/i.test(authored)) problems.push("contains layout, media or control elements");
  if (/export default/.test(authored)) problems.push("no default export allowed");
  if (/https?:\/\//.test(authored)) problems.push("external URL");
  return problems;
}

async function generateDashboard({ trace, packages }) {
  const file = join(WEB, DASHBOARD_FILE);
  const placeholder = readFileSync(file, "utf8");
  const pkg = packages.map((entry) => `--- ${entry.id}@${entry.version} ---\n${entry.text}`).join("\n\n");
  const contract = [
    REQUEST,
    "",
    "You are customizing ONE verified full-screen analytics dashboard that the controller has already implemented.",
    "Do NOT recreate its charts, navigation, docks, layout or animation. Do NOT add wrappers, sections, divs, images or new components.",
    "Return ONLY this TSX module (two exports), no prose, no fences, no imports (the controller supplies the type import):",
    'export const presentation: DashboardPresentation = { workspaceName: string, titles: { balance, automationPanel, trendPanel, metricsPanel, devicePanel, activityPanel, workPanel, snapshot } };',
    'export function DashboardIntro() { return <span className="gd-sr">one short sentence</span>; }',
    "Rules: titles must describe records analytics (records, categories, catalogue value, CSV export) — never revenue, orders, visitors or subscribers; workspaceName is the studio brand from the request.",
    "Only a <span> may appear in DashboardIntro (screen-reader text). The dashboard is mounted by the controller.",
    "",
    "The bound data contract (fixed; the controller supplies the data):",
    pkg,
    "",
    "Return only the two exports.",
  ].join("\n");
  trace.artifact("dashboard-contract.txt", contract);

  let feedback = "";
  const seen = new Set();
  let result = { call: 0, build: "failed", accepted: false, requirements: {}, reason: "no attempt" };
  let firstAttempt = null;
  let calls = 0;
  let tokens = 0;

  for (let call = 1; call <= 1 + MAX_REPAIRS; call += 1) {
    const attemptDir = join(trace.dir, "artifacts", `dashboard-attempt-${String(call).padStart(2, "0")}`);
    mkdirSync(attemptDir, { recursive: true });
    const prompt = chatml(
      "You are a senior React engineer. Return only the requested TSX module.",
      feedback ? `${contract}\n\nThe previous attempt failed: ${feedback}\n\nReturn the corrected module only.` : contract,
    );
    writeFileSync(join(attemptDir, "prompt.txt"), prompt);
    const { body, seconds } = await ollama(prompt, { numPredict: 1200, temperature: call === 1 ? 0 : 0.4, seed: call === 1 ? 1 : 1 + call });
    calls += 1;
    tokens += body.eval_count ?? 0;
    writeFileSync(join(attemptDir, "response.json"), JSON.stringify(body, null, 2));
    trace.modelCall(MODEL, DIGEST,
      { num_ctx: 6144, num_predict: 1200, temperature: call === 1 ? 0 : 0.4, seed: call === 1 ? 1 : 1 + call },
      prompt, body.response ?? "", { eval_count: body.eval_count ?? null, seconds, done_reason: body.done_reason ?? null });

    const authored = extractModule(body.response ?? "");
    writeFileSync(join(attemptDir, "authored.tsx"), authored);
    const problems = moduleProblems(authored);
    const attempt = { call, tokens: body.eval_count ?? 0, doneReason: body.done_reason ?? null, problems, build: "failed", accepted: false, requirements: {}, reason: "" };

    if (problems.length) {
      attempt.reason = `static: ${problems.join("; ")}`;
      feedback = attempt.reason;
    } else if (seen.has(sha(authored))) {
      attempt.reason = "repeated identical output";
      result = attempt;
      if (call === 1) firstAttempt = attempt;
      break;
    } else {
      seen.add(sha(authored));
      writeFileSync(file, `import type { DashboardPresentation } from "@/lib/dashboard-presentation";\n\n${authored}\n`);
      const tsc = run(join(WEB, "node_modules", ".bin", "tsc"), ["-p", "tsconfig.json", "--noEmit"], WEB);
      writeFileSync(join(attemptDir, "tsc.log"), `${tsc.stdout}\n${tsc.stderr}`);
      if (tsc.status !== 0) {
        const diagnostics = `${tsc.stdout}${tsc.stderr}`.split("\n").filter((line) => /error TS\d+/.test(line));
        attempt.reason = "type error";
        feedback = diagnostics.slice(0, 8).join("\n");
      } else {
        const vite = run(join(WEB, "node_modules", ".bin", "vite"), ["build"], WEB);
        writeFileSync(join(attemptDir, "build.log"), `${vite.stdout}\n${vite.stderr}`);
        if (vite.status !== 0) {
          attempt.reason = "build failed";
          feedback = (vite.stdout + vite.stderr).slice(-1200);
        } else {
          attempt.build = "passed";
          const server = spawn("node", ["dist/server.js"], {
            cwd: API, env: { ...process.env, WEB_DIST: join(WEB, "dist"), API_PORT: String(PORT) }, stdio: "ignore",
          });
          await trace.stage("serve.eval", "dist/server.js", { port: PORT }, async () => {
            for (let i = 0; i < 40; i += 1) {
              try { const r = await fetch(`http://127.0.0.1:${PORT}/api/health`); if (r.ok) return { healthy: true }; } catch { /* retry */ }
              await new Promise((r) => setTimeout(r, 500));
            }
            throw new Error("eval server did not start");
          });
          const report = await trace.stage("browser.evaluate", "scripts/verify_generated_dashboard.py (Chromium)", { url: `http://127.0.0.1:${PORT}/generated-dashboard` }, async () => {
            run(PY, [join(ROOT, "scripts", "verify_generated_dashboard.py"), "--base-url", `http://127.0.0.1:${PORT}`, "--evidence", attemptDir], ROOT);
            return existsSync(join(attemptDir, "report.json")) ? JSON.parse(readFileSync(join(attemptDir, "report.json"), "utf8")) : { requirements: {}, checks: [], error: "no report" };
          });
          server.kill();
          attempt.requirements = report.requirements ?? {};
          attempt.requirementCoverage = report.requirementCoverage;
          attempt.accepted = Object.keys(attempt.requirements).length > 0 && Object.values(attempt.requirements).every(Boolean);
          attempt.reason = attempt.accepted ? "accepted" : `requirements unmet: ${Object.entries(attempt.requirements).filter(([, value]) => !value).map(([key]) => key).join(", ") || "browser checks"}`;
          if (!attempt.accepted) feedback = attempt.reason;
        }
      }
    }

    if (call === 1) firstAttempt = attempt;
    result = attempt;
    if (attempt.accepted) break;
  }

  if (!result.accepted) writeFileSync(file, placeholder);
  return { calls, tokens, repairsUsed: Math.max(0, result.call - 1), firstAttempt, final: result, generatedFile: DASHBOARD_FILE, accepted: result.accepted };
}


// ---------------------------------------------------------------------------------------------
// Product page generation: the controller owns the page, the route, the data binding and the mount of
// the verified page-section component; the model authors only the surrounding content module.
// ---------------------------------------------------------------------------------------------
function productModuleProblems(authored) {
  const problems = [];
  if (!/export const content\s*:\s*ProductPageContent\b/.test(authored)) problems.push("missing typed `export const content: ProductPageContent`");
  if (!/export function ProductStory\b/.test(authored)) problems.push("missing `export function ProductStory`");
  if (/snp-/.test(authored)) problems.push("touches the mounted component's own class names");
  if (/<\s*(img|picture|canvas|svg|video)\b/i.test(authored)) problems.push("contains media elements");
  if (/https?:\/\//.test(authored)) problems.push("external URL");
  if (/export default/.test(authored)) problems.push("no default export allowed");
  if (/\b(stock|inventory|sold out|sold-out|in stock|availability|available in|in selected sizes)\b/i.test(authored)) problems.push("claims a stock, inventory or availability state");
  if (/\b(free shipping|order now|buy now|add to cart|checkout|delivery|ships? (in|within))\b/i.test(authored)) problems.push("promises fulfilment or purchase behaviour");
  if (/\bsizes?\b/i.test(authored)) problems.push("mentions sizes, which the catalogue does not model");
  if (/\b(rating|reviews?)\b\s*[:=]/i.test(authored)) problems.push("claims ratings or reviews");
  return problems;
}

async function generateProductPage({ trace, packages, mounts, visualReadiness }) {
  const mount = mounts[0];
  const file = join(WEB, mount.contentFile);
  const placeholder = readFileSync(file, "utf8");
  const pkg = packages.map((entry) => `--- ${entry.id}@${entry.version} ---\n${entry.text}`).join("\n\n");
  const contract = [
    REQUEST, "",
    `You are writing ONE project-specific content module for a product page. The controller owns the page`,
    `(${mount.page}), the route (${mount.route}), the data binding and the mount of the verified component`,
    `${mount.symbol} from ${mount.component}. Do NOT recreate, restyle, wrap or re-implement it.`,
    `Never use its class names (anything starting with "snp-") and never render product imagery, sizes,`,
    `stock, colourways or prices yourself — the controller supplies all of that from MySQL.`,
    "",
    "Return ONLY this TSX module (two exports), no prose, no fences, no imports (the controller supplies the type import):",
    'export const content: ProductPageContent = { brand: string, eyebrow: string, heading: string, intro: string, details: { label: string; value: string }[] (3-5 rows about the product or the craft), note: string };',
    'export function ProductStory() { return (<section data-generated-story="true" className="mx-auto w-full max-w-3xl px-6 py-16">...</section>); }',
    "",
    `The mounted component's visual-composition contract (respect it: ${JSON.stringify(visualReadiness.evaluated.find((entry) => entry.id === mount.id)?.reasons ?? [])}):`,
    JSON.stringify(loadVisualContracts(ROOT).components[mount.id] ?? {}, null, 1),
    "Rules: theme tokens only (bg-background, text-foreground, text-muted-foreground, border-border);",
    "headings text-2xl or larger, body text-sm or larger; no images, no external URLs; never invent numbers,",
    "stock, ratings, reviews or availability; the copy must suit a premium footwear product page.",
    "",
    "The verified component's compiler contract (already mounted by the controller — reference only):",
    pkg,
    "",
    "Return only the two exports.",
  ].join("\n");
  trace.artifact("product-contract.txt", contract);

  let feedback = "";
  const seen = new Set();
  let result = { call: 0, build: "failed", accepted: false, requirements: {}, reason: "no attempt" };
  let firstAttempt = null;
  let calls = 0;
  let tokens = 0;

  for (let call = 1; call <= 1 + MAX_REPAIRS; call += 1) {
    const attemptDir = join(trace.dir, "artifacts", `product-attempt-${String(call).padStart(2, "0")}`);
    mkdirSync(attemptDir, { recursive: true });
    const prompt = chatml("You are a senior React engineer. Return only the requested TSX module.", feedback ? `${contract}\n\nThe previous attempt failed: ${feedback}\n\nReturn the corrected module only.` : contract);
    writeFileSync(join(attemptDir, "prompt.txt"), prompt);
    const { body, seconds } = await ollama(prompt, { numPredict: 1400, temperature: call === 1 ? 0 : 0.4, seed: call === 1 ? 1 : 1 + call });
    calls += 1;
    tokens += body.eval_count ?? 0;
    writeFileSync(join(attemptDir, "response.json"), JSON.stringify(body, null, 2));
    trace.modelCall(MODEL, DIGEST,
      { num_ctx: 6144, num_predict: 1400, temperature: call === 1 ? 0 : 0.4, seed: call === 1 ? 1 : 1 + call },
      prompt, body.response ?? "", { eval_count: body.eval_count ?? null, seconds, done_reason: body.done_reason ?? null });

    const authored = extractModule(body.response ?? "");
    writeFileSync(join(attemptDir, "authored.tsx"), authored);
    const problems = productModuleProblems(authored);
    const attempt = { call, tokens: body.eval_count ?? 0, doneReason: body.done_reason ?? null, problems, build: "failed", accepted: false, requirements: {}, reason: "" };

    if (problems.length) {
      attempt.reason = `static: ${problems.join("; ")}`;
      feedback = attempt.reason;
    } else if (seen.has(sha(authored))) {
      attempt.reason = "repeated identical output";
      result = attempt;
      if (call === 1) firstAttempt = attempt;
      break;
    } else {
      seen.add(sha(authored));
      writeFileSync(file, `import type { ProductPageContent } from "@/lib/product-page";\n\n${authored}\n`);
      const tsc = run(join(WEB, "node_modules", ".bin", "tsc"), ["-p", "tsconfig.json", "--noEmit"], WEB);
      writeFileSync(join(attemptDir, "tsc.log"), `${tsc.stdout}\n${tsc.stderr}`);
      if (tsc.status !== 0) {
        attempt.reason = "type error";
        feedback = `${tsc.stdout}${tsc.stderr}`.split("\n").filter((line) => /error TS\d+/.test(line)).slice(0, 8).join("\n");
      } else {
        const vite = run(join(WEB, "node_modules", ".bin", "vite"), ["build"], WEB);
        writeFileSync(join(attemptDir, "build.log"), `${vite.stdout}\n${vite.stderr}`);
        if (vite.status !== 0) {
          attempt.reason = "build failed";
          feedback = (vite.stdout + vite.stderr).slice(-1200);
        } else {
          attempt.build = "passed";
          const server = spawn("node", ["dist/server.js"], { cwd: API, env: { ...process.env, WEB_DIST: join(WEB, "dist"), API_PORT: String(PORT) }, stdio: "ignore" });
          await trace.stage("serve.eval", "dist/server.js", { port: PORT }, async () => {
            for (let i = 0; i < 40; i += 1) {
              try { const r = await fetch(`http://127.0.0.1:${PORT}/api/health`); if (r.ok) return { healthy: true }; } catch { /* retry */ }
              await new Promise((r) => setTimeout(r, 500));
            }
            throw new Error("eval server did not start");
          });
          const report = await trace.stage("browser.evaluate", "scripts/verify_generated_product.py (Chromium)", { url: `http://127.0.0.1:${PORT}${mount.route}` }, async () => {
            run(PY, [join(ROOT, "scripts", "verify_generated_product.py"), "--base-url", `http://127.0.0.1:${PORT}`, "--evidence", attemptDir], ROOT);
            return existsSync(join(attemptDir, "report.json")) ? JSON.parse(readFileSync(join(attemptDir, "report.json"), "utf8")) : { requirements: {}, checks: [], error: "no report" };
          });
          server.kill();
          attempt.requirements = report.requirements ?? {};
          attempt.requirementCoverage = report.requirementCoverage;
          attempt.accepted = Object.keys(attempt.requirements).length > 0 && Object.values(attempt.requirements).every(Boolean);
          attempt.reason = attempt.accepted ? "accepted" : `requirements unmet: ${Object.entries(attempt.requirements).filter(([, value]) => !value).map(([key]) => key).join(", ") || "browser checks"}`;
          if (!attempt.accepted) feedback = attempt.reason;
        }
      }
    }

    if (call === 1) firstAttempt = attempt;
    result = attempt;
    if (attempt.accepted) break;
  }

  let visual = null;
  if (result.accepted) {
    visual = await trace.stage("visual.acceptance", "scripts/visual_review.py (independent visual gate)", { url: `http://127.0.0.1:${PORT}${mount.route}` }, async () => {
      const server = spawn("node", ["dist/server.js"], { cwd: API, env: { ...process.env, WEB_DIST: join(WEB, "dist"), API_PORT: String(PORT) }, stdio: "ignore" });
      for (let i = 0; i < 40; i += 1) { try { const r = await fetch(`http://127.0.0.1:${PORT}/api/health`); if (r.ok) break; } catch { /* retry */ } await new Promise((r) => setTimeout(r, 500)); }
      run(PY, [join(ROOT, "scripts", "visual_review.py"), "--base-url", `http://127.0.0.1:${PORT}`, "--route", mount.route, "--evidence", trace.dir], ROOT);
      server.kill();
      const file = join(trace.dir, "visual-report.json");
      return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { verdict: "not-run" };
    });
    if (visual?.verdict !== "PASSED") console.log(`visual acceptance ${visual?.verdict}: ${(visual?.issues ?? []).slice(0, 3).join("; ")}`);
  }
  // Functional failures restore the placeholder; a functional pass with a failed VISUAL gate keeps the
  // artifact so the reviewer can see exactly what the system produced.
  if (!result.accepted) writeFileSync(file, placeholder);
  return { calls, tokens, repairsUsed: Math.max(0, result.call - 1), firstAttempt, final: result, visual, accepted: result.accepted, mount: { id: mount.id, route: mount.route, page: mount.page, contentFile: mount.contentFile } };
}

// ---------------------------------------------------------------------------------------------
// Execution
// ---------------------------------------------------------------------------------------------
const requestSpan = await trace.stage("request.ingest", "pipeline.mjs (deterministic)", { request: REQUEST, mode: MODE }, async () => ({ request: REQUEST, sha256: sha(REQUEST), mode: MODE }));

const det = await trace.stage("plan.deterministic", "deterministicPlan()", { request: requestSpan.request }, async () => deterministicPlan(REQUEST));
trace.artifact("plan-deterministic.json", det);

let modelPlan = null;
let modelPlanRaw = null;
await trace.stage("plan.model", "ollama /api/generate (bounded JSON plan, normalised + repaired)", { schema: PLAN_SCHEMA, maxAttempts: 2 }, async (span) => {
  const attempts = [];
  let feedback = "";
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    const prompt = chatml(
      "You are a product planner. Reply with ONE compact JSON object only, no prose, no markdown.",
      `Request: ${REQUEST}\n\nReturn JSON with this exact shape:\n${PLAN_SCHEMA}` +
        (feedback ? `\n\nYour previous reply was rejected by the schema validator:\n${feedback}\nReturn a corrected JSON object with every list field as an array.` : ""),
    );
    const { body, seconds } = await ollama(prompt, { numPredict: 700, temperature: attempt === 1 ? 0 : 0.4, seed: attempt });
    const raw = body.response ?? "";
    modelPlanRaw = raw;
    trace.modelCall(MODEL, DIGEST, { num_ctx: 6144, num_predict: 700, temperature: attempt === 1 ? 0 : 0.4, seed: attempt }, prompt, raw, { eval_count: body.eval_count ?? null, seconds, done_reason: body.done_reason ?? null });
    trace.artifact(`plan-model-attempt-0${attempt}-raw.txt`, raw);
    const parsed = normalisePlanShape(extractJson(raw));
    const problems = validatePlan(parsed);
    attempts.push({ attempt, problems, accepted: problems.length === 0, eval_count: body.eval_count ?? null });
    if (!problems.length) {
      modelPlan = parsed;
      span.attributes.attempts = attempts;
      trace.artifact("plan-model-validation.json", { attempts, accepted: true });
      return { accepted: true, appType: parsed.appType, capabilities: parsed.capabilities.map((c) => c.type), attempts };
    }
    feedback = problems.slice(0, 6).join("\n");
  }
  span.attributes.attempts = attempts;
  trace.artifact("plan-model-validation.json", { attempts, accepted: false, fallback: "deterministic" });
  return { accepted: false, problems: attempts.at(-1).problems, fallback: "deterministic", attempts };
});

const plan = await trace.stage("plan.merge", "deterministic + validated model plan (union)", { deterministic: det, model: modelPlan }, async () => {
  const capabilityTypes = new Set(det.capabilities.map((c) => c.type));
  for (const cap of modelPlan?.capabilities ?? []) capabilityTypes.add(cap.type);
  const capabilities = [...capabilityTypes].map((type) => ({ type, label: LABELS[type] ?? type, severity: "required" }));
  const merged = {
    request: REQUEST,
    appType: modelPlan?.appType && modelPlan.appType !== "other" ? modelPlan.appType : det.appType,
    pages: [...new Set([...(det.pages ?? []), ...(modelPlan?.pages ?? [])])],
    features: [...new Set([...(det.features ?? []), ...(modelPlan?.features ?? [])])],
    backend: [...new Set([...(det.backend ?? []), ...(modelPlan?.backend ?? [])])],
    dataModels: [...new Set([...(det.dataModels ?? []), ...(modelPlan?.dataModels ?? [])])],
    visual: [...new Set([...(det.visual ?? []), ...(modelPlan?.visual ?? [])])],
    capabilities,
    missing: capabilities.filter((c) => !CAPABILITY_SUPPORT[c.type]).map((c) => c.type),
    sources: { appType: modelPlan?.appType && modelPlan.appType !== "other" ? "qwen" : "deterministic", capabilityTypes: modelPlan ? "union(qwen,deterministic)" : "deterministic" },
  };
  trace.artifact("plan.json", merged);
  return merged;
});

const retrieval = await trace.stage("retrieval.capabilities", "registry.mjs retrieve (MySQL) + calibrated CAPABILITY_SUPPORT policy", { capabilities: plan.capabilities.map((c) => c.type), threshold: THRESHOLD }, async (span) => {
  const results = [];
  for (const cap of plan.capabilities) {
    const result = resolveCapability(cap.type);
    results.push(result);
    span.attributes[`capability.${cap.type}`] = { status: result.status, chosen: result.chosen?.id ?? null, candidates: result.candidates.length, rejected: result.rejected.length };
  }
  trace.artifact("retrieval.json", results);
  return results;
});

const roleDecision = await trace.stage("composition.roles", "composition-roles.mjs (typed role contract, registry-driven)", { active: "registry/active" }, async () => {
  const roles = loadCompositionRoles(ROOT);
  const chrome = resolveChrome(retrieval, roles);
  const selectedRoles = retrieval
    .filter((entry) => entry.status === "supported" && entry.chosen)
    .map((entry) => ({ id: entry.chosen.id, role: roles.components[entry.chosen.id]?.role, fillsViewport: roles.components[entry.chosen.id]?.fillsViewport }));
  const decision = { roles: roles.components, selectedRoles, shells: chrome.shells, suppressedChrome: chrome.suppressed };
  trace.artifact("composition-roles.json", decision);
  return decision;
});

const packages = await trace.stage("source.packages", "sourcePackage() over compiler contracts (token-budgeted)", { selected: retrieval.filter((r) => r.status === "supported").map((r) => r.chosen.id) }, async () => {
  const selected = [...new Set(retrieval.filter((r) => r.status === "supported").map((r) => r.chosen.id))];
  const result = selected.map((id) => sourcePackage(id));
  trace.artifact("source-packages.json", result);
  return result;
});

await trace.stage("knowledge.retrieve", "knowledge.mjs retrieve (MySQL FULLTEXT over knowledge_nodes)", { topics: ["component composition layout", "reduced motion accessibility"] }, async () => {
  const records = {};
  for (const topic of ["component composition layout", "reduced motion accessibility", "contract types registry"]) {
    records[topic] = knowledge(topic).map((r) => ({ id: r.id, title: r.title, method: r.method, score: r.score ?? null }));
  }
  trace.artifact("knowledge.json", records);
  return records;
});

const composition = await trace.stage("composition.plan", "compose() — deterministic source-preserving mounts", { mounts: retrieval.filter((r) => r.status === "supported").length }, async () => {
  const result = compose(plan, retrieval);
  trace.artifact("composition.json", result);
  return result;
});

const mounts = await trace.stage("composition.mounts", "resolveMounts() — page-section mount recipes from registry metadata", { requested: plan.capabilities.map((c) => c.type) }, async () => {
  const recipes = resolveMounts(retrieval, loadCompositionRoles(ROOT), plan);
  trace.artifact("composition-mounts.json", recipes);
  return recipes;
});

const visualReadinessReport = await trace.stage("visual.readiness", "visual-composition contracts — domain + asset readiness of every mount", { contracts: "registry/visual-composition.json" }, async () => {
  const contracts = loadVisualContracts(ROOT);
  const evaluated = mounts.map((mount) => {
    const contract = contracts.components[mount.id];
    if (!contract) return { ...mount, state: "incompatible", reasons: ["no visual-composition contract declared for this component"] };
    const readiness = visualReadiness(contract, { request: REQUEST, assets: mount.assets ?? "none" });
    return { ...mount, state: readiness.state, reasons: readiness.reasons, role: contract.role, requiredAssets: contract.requiredAssets.length };
  });
  const kept = evaluated.filter((entry) => entry.state !== "incompatible");
  const rejected = evaluated.filter((entry) => entry.state === "incompatible").map((entry) => ({ id: entry.id, reasons: entry.reasons }));
  const summary = { evaluated, kept: kept.map((k) => k.id), rejected, degraded: kept.filter((k) => k.state === "degraded").map((k) => ({ id: k.id, reasons: k.reasons })) };
  trace.artifact("visual-readiness.json", summary);
  if (rejected.length) console.log(`visual contract rejected ${rejected.map((r) => r.id).join(", ")}: ${rejected[0].reasons[0]}`);
  if (summary.degraded.length) console.log(`visual fidelity degraded for ${summary.degraded.map((d) => d.id).join(", ")}: ${summary.degraded[0].reasons[0]}`);
  return summary;
});


const summary = {
  request: REQUEST, mode: MODE, plan,
  supported: retrieval.filter((r) => r.status === "supported").map((r) => ({ type: r.type, id: r.chosen.id, score: r.chosen.score, importPath: r.chosen.contract?.importPath })),
  noMatch: retrieval.filter((r) => r.status === "NO_MATCH").map((r) => ({ type: r.type, rejected: r.rejected.slice(0, 3) })),
  packages: packages.map((p) => ({ id: p.id, version: p.version, tokens: p.usedTokens, omitted: p.omitted })),
  compositionRoles: roleDecision,
};

if (MODE === "plan") {
  const dir = trace.finish({ ...summary, note: "plan/retrieval only; no generation" });
  console.log(JSON.stringify({ trace: relative(ROOT, dir), appType: plan.appType, supported: summary.supported.map((s) => s.id), noMatch: summary.noMatch.map((s) => s.type) }, null, 2));
  process.exit(0);
}

if (plan.appType === "dashboard") {
  const generation = await generateDashboard({ trace, packages });
  const dir = trace.finish({
    ...summary,
    generation,
    note: generation.accepted ? "dashboard generation accepted" : "dashboard generation failed; placeholder restored",
  });
  console.log(JSON.stringify({ trace: relative(ROOT, dir), accepted: generation.accepted, coverage: generation.final.requirementCoverage, calls: generation.calls, reason: generation.final.reason }, null, 2));
  process.exit(generation.accepted ? 0 : 1);
}

const readyMounts = mounts.filter((mount) => visualReadinessReport.evaluated.find((entry) => entry.id === mount.id && entry.state !== "incompatible"));
if (mounts.length && !readyMounts.length) {
  const dir = trace.finish({ ...summary, mounts, visualReadiness: visualReadinessReport, note: "no mount survived the visual-composition contract; a full-bleed product hero would have been composed for an incompatible product domain" });
  console.log(JSON.stringify({ trace: relative(ROOT, dir), accepted: false, mounts: mounts.map((m) => m.id), rejected: visualReadinessReport.rejected, note: "rejected by visual-composition contract" }, null, 2));
  process.exit(1);
}

if (readyMounts.length) {
  const generation = await generateProductPage({ trace, packages, mounts: readyMounts, visualReadiness: visualReadinessReport });
  const dir = trace.finish({
    ...summary,
    mounts: readyMounts,
    visualReadiness: visualReadinessReport,
    generation,
    verdicts: { functional: generation.final.requirements, visual: generation.visual?.verdict ?? "not-run", sourceFidelity: generation.visual?.sourceFidelity ?? "component hash checked in the browser stage" },
    note: generation.accepted ? "product-page generation accepted (functional)" : "product-page generation failed, or passed functionally with visual acceptance separate",
  });
  console.log(JSON.stringify({ trace: relative(ROOT, dir), accepted: generation.accepted, coverage: generation.final.requirementCoverage, calls: generation.calls, mounts: mounts.map((entry) => entry.id), reason: generation.final.reason }, null, 2));
  process.exit(generation.accepted ? 0 : 1);
}

// ------------------------------ Phase 9: one live generation ------------------------------
if (plan.appType !== "shop") {
  trace.finish({ ...summary, note: "generate mode currently supports the shop app type (the only verified component set whose data is compatible with the running MySQL catalogue)" });
  console.error("generate mode: this request's app type has no compatible verified component set; use --mode plan");
  process.exit(1);
}

const contract = slotContract(REQUEST, plan, retrieval, packages);
trace.artifact("slot-contract.txt", contract);
const wrapperPath = join(WEB, WRAPPER);
const placeholder = SHELL({ NAV: "      <div className=\"container-shell py-4\"><span className=\"font-semibold\">Shop</span></div>", HERO: "      <div className=\"container-shell py-24\"><h1 className=\"text-4xl font-semibold\">Shop</h1>{ctaElement}</div>", CATALOGUE: "      <div className=\"container-shell pt-16\"><h2 className=\"text-3xl font-semibold\">Collection</h2></div>", STORY: "      <div className=\"container-shell py-16\"><h2 className=\"text-2xl font-semibold\">The studio</h2></div>", FOOTER: "      <div className=\"container-shell py-6\"><p className=\"text-sm text-muted-foreground\">Kiln &amp; Co.</p></div>" });
writeFileSync(wrapperPath, placeholder);

const result = { accepted: false, call: 0, build: "failed", requirements: {}, reason: "no attempt" };
let firstAttempt = null;
let feedback = "";
let slots = {};
const seen = new Set();
let modelCalls = 0;
let outputTokens = 0;

for (let call = 1; call <= 1 + MAX_REPAIRS; call += 1) {
  const attemptDir = join(trace.dir, "artifacts", `attempt-${String(call).padStart(2, "0")}`);
  mkdirSync(attemptDir, { recursive: true });
  const user = feedback
    ? `${contract}\n\nThe previous attempt failed:\n${feedback}\n\nReturn the five corrected labelled blocks only.`
    : contract;
  const prompt = chatml("You are a senior React engineer. Return only the five requested labelled JSX blocks.", user);
  writeFileSync(join(attemptDir, "prompt.txt"), prompt);
  const { body, seconds } = await ollama(prompt, { numPredict: 3000, temperature: call === 1 ? 0 : 0.4, seed: call === 1 ? 1 : 1 + call });
  modelCalls += 1;
  outputTokens += body.eval_count ?? 0;
  trace.modelCall(MODEL, DIGEST, { num_ctx: 6144, num_predict: 3000, temperature: call === 1 ? 0 : 0.4, seed: call === 1 ? 1 : 1 + call }, prompt, body.response ?? "", { eval_count: body.eval_count ?? null, seconds, done_reason: body.done_reason ?? null });
  slots = extractLabelled(body.response ?? "", ["NAV", "HERO", "CATALOGUE", "STORY", "FOOTER"]);
  writeFileSync(join(attemptDir, "slots.json"), JSON.stringify(slots, null, 2));
  const authored = ["NAV", "HERO", "CATALOGUE", "STORY", "FOOTER"].map((l) => slots[l] ?? "").join("\n");
  writeFileSync(join(attemptDir, "authored.tsx"), authored);
  const attempt = { call, tokens: body.eval_count ?? 0, seconds, doneReason: body.done_reason ?? null, bodySha: sha(authored), problems: slotProblems(slots), build: "failed", accepted: false, requirements: {}, reason: "" };
  if (attempt.problems.length) {
    attempt.reason = `static: ${attempt.problems.join("; ")}`;
    feedback = attempt.reason;
  } else if (seen.has(attempt.bodySha)) {
    attempt.reason = "repeated identical output"; result.call = call; result.reason = attempt.reason; break;
  } else {
    seen.add(attempt.bodySha);
    writeFileSync(wrapperPath, SHELL(slots));
    const tsc = run(join(WEB, "node_modules", ".bin", "tsc"), ["-p", "tsconfig.json", "--noEmit"], WEB);
    writeFileSync(join(attemptDir, "tsc.log"), `${tsc.stdout}\n${tsc.stderr}`);
    if (tsc.status !== 0) {
      const diags = `${tsc.stdout}${tsc.stderr}`.split("\n").filter((l) => /error TS\d+/.test(l));
      attempt.reason = "type/syntax error"; feedback = diags.slice(0, 8).join("\n");
    } else {
      const vite = run(join(WEB, "node_modules", ".bin", "vite"), ["build"], WEB);
      writeFileSync(join(attemptDir, "build.log"), `${vite.stdout}\n${vite.stderr}`);
      if (vite.status !== 0) { attempt.reason = "build failed"; feedback = (vite.stdout + vite.stderr).slice(-1200); }
      else {
        attempt.build = "passed";
        const server = spawn("node", ["dist/server.js"], { cwd: API, env: { ...process.env, WEB_DIST: join(WEB, "dist"), API_PORT: String(PORT) }, stdio: "ignore" });
        await trace.stage("serve.eval", "dist/server.js", { port: PORT }, async () => {
          for (let i = 0; i < 40; i += 1) { try { const r = await fetch(`http://127.0.0.1:${PORT}/api/health`); if (r.ok) return { healthy: true }; } catch { /* retry */ } await new Promise((r) => setTimeout(r, 500)); }
          throw new Error("eval server did not start");
        });
        const report = await trace.stage("browser.evaluate", "scripts/verify_shop.py (Chromium)", { url: `http://127.0.0.1:${PORT}/shop` }, async () => {
          run(PY, [join(ROOT, "scripts", "verify_shop.py"), "--base-url", `http://127.0.0.1:${PORT}`, "--evidence", attemptDir], ROOT);
          return existsSync(join(attemptDir, "report.json")) ? JSON.parse(readFileSync(join(attemptDir, "report.json"), "utf8")) : { requirements: {}, checks: [], error: "no report" };
        });
        server.kill();
        attempt.requirements = report.requirements ?? {};
        attempt.requirementCoverage = report.requirementCoverage;
        const all = Object.values(attempt.requirements).length > 0 && Object.values(attempt.requirements).every(Boolean);
        attempt.accepted = all;
        attempt.reason = all ? "accepted" : `requirements unmet: ${Object.entries(attempt.requirements).filter(([, v]) => !v).map(([k]) => k).join(", ")}`;
        if (!all) feedback = attempt.reason;
      }
    }
  }
  if (call === 1) firstAttempt = attempt;
  result.call = call; result.build = attempt.build; result.accepted = attempt.accepted; result.requirements = attempt.requirements; result.reason = attempt.reason;
  if (attempt.accepted) break;
}

if (!result.accepted) writeFileSync(wrapperPath, placeholder);
const dir = trace.finish({ ...summary, generation: { accepted: result.accepted, calls: modelCalls, outputTokens, firstAttempt, final: result, generatedFile: relative(ROOT, wrapperPath), generatedSha256: existsSync(wrapperPath) ? sha(readFileSync(wrapperPath, "utf8")) : null }, note: result.accepted ? "live generation accepted" : "live generation failed; placeholder restored" });
console.log(JSON.stringify({ trace: relative(ROOT, dir), accepted: result.accepted, coverage: result.requirementCoverage, calls: modelCalls, reason: result.reason }, null, 2));
process.exit(result.accepted ? 0 : 1);
