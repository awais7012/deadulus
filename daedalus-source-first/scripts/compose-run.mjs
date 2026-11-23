// Daedalus source-informed composition runner (development experiment driver).
//
// User request -> visitor tasks -> bounded source retrieval (gate-backed) -> source understanding
// -> composition plan (Qwen) -> multi-file authoring (Qwen) -> deterministic assembly -> tsc/build
// -> one evidence-driven repair -> Playwright verification. Every stage is traced.
//
// This extends the existing pipeline pieces (scripts/suitability-candidates.mjs, the corpus, the
// foundation) rather than introducing a new framework. Nothing in registry/, evidence/ (historical)
// or foundation/web is modified; generated sites live under generated-projects/.
//
//   node scripts/compose-run.mjs --request "Build a premium photography blog ..." [--slug photography-blog]
//        [--source | --no-source] [--knowledge | --no-knowledge] [--repair]
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { createTrace, createOllamaClient } from "./lib/ollama-client.mjs";
import { loadLibrary, search } from "./lib/asset-search.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const LB = join(ROOT, "..");
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
const flag = (n, d = false) => (argv.includes(n) ? true : argv.includes(n.replace("--", "--no-")) ? false : d);
const REQUEST = opt("--request");
if (!REQUEST) { console.error('usage: node scripts/compose-run.mjs --request "..."'); process.exit(2); }
const SLUG = (opt("--slug", REQUEST.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").split("-").slice(0, 6).join("-")));
const USE_SOURCE = flag("--source", true);
const USE_KNOWLEDGE = flag("--knowledge", true);
const ALLOW_REPAIR = flag("--repair", true);
const USE_ASSETS = flag("--assets", true);
const MODEL = process.env.COMPOSE_MODEL ?? "qwen2.5-coder:7b";
const OLLAMA = process.env.OLLAMA_URL ?? "http://127.0.0.1:11434";
const REAL_PRIMITIVES = Object.keys(JSON.parse(readFileSync(join(ROOT, "foundation/web/component-manifest.json"), "utf8")).components.reduce((acc, c) => { acc[c.name] = 1; return acc; }, {}));
const STAMP = new Date().toISOString().replace(/[-:]/g, "").replace(/\..+/, "Z");
const RUN_ID = `${SLUG}-${STAMP}`;
const EVID = join(ROOT, "evidence/compose-runs", RUN_ID);
const PROJ = join(ROOT, "generated-projects", `compose-${RUN_ID}`);
mkdirSync(EVID, { recursive: true });
const obs = createTrace(EVID);
let STAGE = null;
const llm = createOllamaClient({ model: MODEL, trace: obs });

const sh = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const sha = (p) => sh("shasum", ["-a", "256", p], ROOT).stdout.split(" ")[0];
const log = (...a) => console.log(...a);
const writeArtifact = (name, value) => writeFileSync(join(EVID, name), typeof value === "string" ? value : JSON.stringify(value, null, 1) + "\n");
const names = REAL_PRIMITIVES;
const trace = { runId: RUN_ID, model: MODEL, request: REQUEST, startedAt: new Date().toISOString(), source: USE_SOURCE, knowledge: USE_KNOWLEDGE, stages: [], modelCalls: [], files: [], repairs: [], verification: null };
const stage = (name, detail = {}) => {
  if (STAGE) obs.endStage(STAGE, detail);
  STAGE = obs.startStage(name);
  trace.stages.push({ name, at: new Date().toISOString(), stageId: STAGE, ...detail });
  log(`  ${name}`);
};

async function ollama(system, user, { numPredict = 2600, temperature = 0, seed = 1, context = {}, numCtx = 8192 } = {}) {
  const started = Date.now();
  const { raw, callId, record } = await llm.generate({
    stage: (STAGE ?? "unknown").replace(/^stage-\d+-/, ""), parentStageId: STAGE,
    system, user, options: { numPredict, temperature, seed, numCtx }, context,
  });
  const call = { prompt: record.prompt.user, raw, seconds: Math.round((Date.now() - started) / 1000), eval_count: record.response?.eval_count ?? null, done_reason: record.response?.done_reason ?? null, temperature, seed, callId };
  trace.modelCalls.push({ id: callId, stage: record.stage, parentStageId: STAGE, promptChars: record.prompt.chars, approxPromptTokens: record.prompt.approxTokens, eval_count: call.eval_count, seconds: call.seconds, done_reason: call.done_reason, sourceIncluded: record.context.source.filter((x) => x.included).length, knowledgeIncluded: record.context.knowledge.filter((x) => x.included).length, callFile: `calls/${String(record.seq).padStart(3, "0")}-${record.stage}.json` });
  return call;
}

// ---- 1. visitor tasks + section roles (model) ---------------------------------------------------
const TASKS_SYSTEM = "You are a product planner for a website generator. Reply with ONE compact JSON object only.";
const TASKS_USER = `REQUEST:
${REQUEST}

Describe what a *visitor* must be able to do, then the pages and sections that serve those tasks. Do not default to "hero + cards + footer": derive the sections from the visitor tasks.

Return JSON: {"visitor_tasks":[string], "pages":[{"name":string,"purpose":string}], "sections":[{"role":string,"task":string,"source_kind":"navigation|hero|cards|filters|reader|footer|newsletter|other","must_author":boolean}], "routes":[{"path":string,"page":string}]}`;
let tasks = null;
try {
  stage("user.requirements");
  const call = await ollama(TASKS_SYSTEM, TASKS_USER, { numPredict: 900 });
  writeArtifact("tasks.model.txt", call.raw);
  tasks = JSON.parse(call.raw.replace(/^```[a-z]*\n?|\n?```$/g, "").trim());
  writeArtifact("tasks.json", tasks);
} catch (error) {
  writeArtifact("tasks.error.txt", String(error));
  tasks = { visitor_tasks: [], pages: [], sections: [{ role: "main", task: "main content", source_kind: "cards", must_author: true }], routes: [{ path: "/", page: "Home" }] };
}

// ---- 2. bounded retrieval + source understanding -------------------------------------------------
const CAP = { navigation: "navigation", hero: "hero", cards: "product-card", filters: "filters", reader: "story", footer: "footer", newsletter: "newsletter" };
const candidates = [];
if (USE_SOURCE) {
  stage("ui.retrieval");
  for (const section of tasks.sections ?? []) {
    const capability = CAP[section.source_kind] ?? "story";
    const query = `${section.role} ${section.task} ${REQUEST.replace(/[^a-z0-9 ]/gi, " ").split(/\s+/).slice(0, 10).join(" ")}`;
    const wrapper = sh("node", [join(ROOT, "scripts/suitability-candidates.mjs"), "--query", query, "--capability", capability, "--domain", "commerce", "--limit", "4", "--out", join(EVID, `retrieval-${capability}-${section.role.replace(/\W+/g, "_")}.json`)], ROOT);
    const out = join(EVID, `retrieval-${capability}-${section.role.replace(/\W+/g, "_")}.json`);
    if (!existsSync(out)) { trace.stages.push({ name: "ui.retrieval", section: section.role, error: (wrapper.stderr || "").slice(0, 300) }); continue; }
    const data = JSON.parse(readFileSync(out, "utf8"));
    for (const c of (data.candidates ?? []).slice(0, 4)) {
      candidates.push({ ...c, for_section: section.role, gate_capability: capability, wrapper_out: relative(ROOT, out) });
    }
  }
  // bounded excerpts: real source lines so the model can judge transferability
  const seen = new Set();
  for (const c of candidates) {
    if (seen.size >= 7) break;
    if (seen.has(c.source_path)) continue;
    seen.add(c.source_path);
    const src = existsSync(c.source_path) ? readFileSync(c.source_path, "utf8") : "";
    c.excerpt = src.split("\n").slice(0, 110).join("\n").slice(0, 5200);
    c.excerpt_lines = Math.min(110, src.split("\n").length);
    writeFileSync(join(EVID, `source-${c.id}.txt`), `// ${c.provider} · ${relative(LB, c.source_path)}\n// licence: ${c.license_recorded} · exports: ${(c.exports_observed ?? []).join(", ")}\n\n${c.excerpt}`);
  }
  writeArtifact("candidates.json", candidates.map(({ excerpt, ...rest }) => rest));
}
// ---- 2b. asset retrieval over the mixed local library (deterministic, no model call) ------------
const selectedAssets = [];
const assetPlan = [];
let assetLibrarySize = 0;
if (USE_ASSETS) {
  stage("asset.retrieval");
  const library = loadLibrary(ROOT);
  assetLibrarySize = library.length;
  for (const section of tasks.sections ?? []) {
    const usage = `${section.role} ${section.task} ${section.source_kind ?? ""}`;
    const query = `${REQUEST} ${usage}`;
    const result = search(query, { library, exclude: selectedAssets.map((a) => a.id), limit: 4, usage });
    const take = (section.source_kind === "hero" ? 2 : 2);
    const chosen = result.candidates.slice(0, take);
    for (const c of chosen) {
      if (selectedAssets.some((a) => a.id === c.id)) continue;
      selectedAssets.push({ ...c, for_section: section.role,
        servedPath: `/media/library/${c.id}.${(c.card ?? "").split(".").pop()}`,
        heroPath: `/media/library/${c.id}.${(c.hero ?? "").split(".").pop()}`,
        localPath: c.card, localHero: c.hero });
    }
    assetPlan.push({ section: section.role, source_kind: section.source_kind, query: result.query,
      requested_category: result.requested_category, considered: result.considered,
      candidate_ids: result.candidates.map((c) => c.id), selected: chosen.map((c) => c.id),
      reasons: Object.fromEntries(result.candidates.map((c) => [c.id, c.reasons])),
      rejected_sample: result.rejected.slice(0, 8), rejected_count: result.rejected_count });
  }
  writeArtifact("assets.json", { library_size: assetLibrarySize, plan: assetPlan,
    selected: selectedAssets.map((a) => ({ id: a.id, category: a.category, servedPath: a.servedPath, heroPath: a.heroPath, alt: a.alt, score: a.score, for_section: a.for_section, localPath: a.localPath })) });
  if (!selectedAssets.length) trace.assetNote = "ASSET_RETRIEVAL_EMPTY";
  log(`  asset.retrieval: ${selectedAssets.length} photos selected from ${assetLibrarySize}`);
}
// targeted knowledge (only when the condition enables it)
const knowledge = [];
if (USE_KNOWLEDGE) {
  stage("knowledge.retrieval");
  const topics = ["responsive article reading layout typography width", "image aspect ratio responsive card layouts", "react router page routing links semantics", "accessible navigation and focus"];
  for (const topic of topics) {
    const r = sh("node", ["--env-file=../../.env", join(ROOT, "foundation/api/scripts/knowledge.mjs"), "retrieve", topic], join(ROOT, "foundation/api"));
    const parsed = (() => { try { return JSON.parse(r.stdout); } catch { return []; } })();
    for (const rec of (Array.isArray(parsed) ? parsed : []).slice(0, 2)) knowledge.push({ topic, id: rec.id, title: rec.title, body: String(rec.body ?? "").slice(0, 600) });
  }
  writeArtifact("knowledge.json", knowledge);
}

// bounded material that is really interpolated into the planner prompt
const plannerExcerpts = USE_SOURCE ? candidates.filter((c) => c.excerpt).slice(0, 2).map((c) => ({
  id: c.id, provider: c.provider, source_path: relative(LB, c.source_path),
  sha256: c.source_sha256 ?? null, excerpt: c.excerpt.split("\n").slice(0, 40).join("\n").slice(0, 2200),
  excerpt_lines: Math.min(40, c.excerpt_lines ?? 0), license: c.license_recorded,
})) : [];

// ---- 3. composition plan (Qwen decides what transfers) -------------------------------------------
const planSystem = "You are the manager of a source-first React website builder. Reply with ONE compact JSON object only.";
const planUser = `REQUEST:
${REQUEST}

VISITOR TASKS AND SECTIONS:
${JSON.stringify(tasks, null, 1)}
${USE_SOURCE ? `
RETRIEVED SOURCE CANDIDATES (each is real code from the local corpus; excerpts are on disk):
${JSON.stringify(candidates.map((c) => ({ id: c.id, provider: c.provider, role: c.role, for_section: c.for_section, exports: c.exports_observed, deps: (c.closure?.external ?? []).slice(0, 6), license: c.license_recorded, excerpt_file: `source-${c.id}.txt`, excerpt_lines: c.excerpt_lines, source_path: relative(LB, c.source_path) })), null, 1)}
` : "No source retrieval is enabled for this run."}
${USE_SOURCE && plannerExcerpts.length ? `
REFERENCE MATERIAL ONLY — these excerpts show coding patterns; they are NOT the task. Plan the complete requested website (every page and section implied by the visitor tasks), not one component.
${plannerExcerpts.map((e) => `--- ${e.id} (${e.provider}) ${e.source_path} ---\n${e.excerpt}`).join("\n\n")}
` : ""}
${USE_KNOWLEDGE && knowledge.length ? `
ENGINEERING KNOWLEDGE (retrieved; the body text is the verified procedure — use what applies):
${knowledge.slice(0, 3).map((k) => `[${k.id}] ${k.title}\n${String(k.body ?? "").slice(0, 500)}`).join("\n\n")}
` : ""}
${USE_ASSETS && selectedAssets.length ? `
AVAILABLE LOCAL PHOTOGRAPHY (real files, choose which sections use which):
${selectedAssets.map((a) => `- ${a.id} (${a.category}) ${a.servedPath} ${a.width}x${a.height} for ${a.for_section}`).join("\n")}
` : ""}
Decide the composition. For each source candidate state exactly: what you reuse, what you adapt, what does NOT apply to this domain, the dependencies needed, and whether it is genuinely suitable (decision REUSE / ADAPT / NO_MATCH). A NO_MATCH must produce a bounded authoring task; it must not stop the site.

Return JSON:
{"transfer_decisions":[{"candidate_id":string,"decision":"REUSE|ADAPT|NO_MATCH","reuse":string,"adapt":string,"not_applicable":string,"dependencies":string[],"suitable":boolean}],
 "file_plan":[{"path":"src/...","purpose":string,"exports":string[]}],
 "routes":[{"path":string,"component":string}],
 "sample_data_notes":string,
 "design":{"direction":string,"type_scale":string,"colour_notes":string},
 "authoring_tasks":[string]}
The file_plan must cover the WHOLE application: an entry src/App.tsx plus a data module, page components and the section components the visitor tasks require. Plan at least 8 files and do not stop at one component. The excerpts above are reference material only; they do not limit the scope of the plan.`;
let plan = null;
try {
  stage("planner");
  const knowledgeInPrompt = knowledge.slice(0, 3);
  if (knowledge.length > knowledgeInPrompt.length) trace.knowledgeTruncated = { retrieved: knowledge.length, delivered: knowledgeInPrompt.length, reason: "planner prompt embeds at most 3 knowledge records" };
  writeArtifact("knowledge.delivered.json", knowledge.map((k, i) => ({ id: k.id, retrieved: true, delivered_to_prompt: i < 3, body_chars: String(k.body ?? "").length })));
  const call = await ollama(planSystem, planUser, { numPredict: 2000, numCtx: 12288, context: { source: plannerExcerpts, knowledge: knowledgeInPrompt, assets: selectedAssets } });
  writeArtifact("plan.model.txt", call.raw);
  plan = JSON.parse(call.raw.replace(/^```[a-z]*\n?|\n?```$/g, "").trim());
  const planValid = (p) => Array.isArray(p?.file_plan) && p.file_plan.length >= 3 && p.file_plan.some((f) => f.path === "src/App.tsx");
  if (!planValid(plan)) {
    // one bounded plan repair: tell the planner exactly what the validator rejected
    const complaint = `The plan was rejected. Problems: ${[
      Array.isArray(plan?.file_plan) ? null : "file_plan is not an array",
      Array.isArray(plan?.file_plan) && plan.file_plan.length < 3 ? `file_plan has only ${plan.file_plan?.length ?? 0} entries; at least 8 are required` : null,
      Array.isArray(plan?.file_plan) && !plan.file_plan.some((f) => f.path === "src/App.tsx") ? "file_plan is missing src/App.tsx" : null,
    ].filter(Boolean).join("; ")}. Return the SAME JSON shape with a complete multi-file plan for the whole website.`;
    const retry = await ollama(planSystem, `${planUser}\n\n${complaint}`, { numPredict: 2000, numCtx: 12288, temperature: 0.2, seed: 3, context: { source: plannerExcerpts, knowledge: knowledgeInPrompt, assets: selectedAssets } });
    writeArtifact("plan.retry.model.txt", retry.raw);
    plan = JSON.parse(retry.raw.replace(/^```[a-z]*\n?|\n?```$/g, "").trim());
    trace.planRepair = { attempted: true, files: plan?.file_plan?.length ?? 0 };
    if (!planValid(plan)) throw new Error(`plan still invalid after one repair: ${plan?.file_plan?.length ?? 0} files`);
  }
  writeArtifact("plan.json", plan);
} catch (error) {
  writeArtifact("plan.error.txt", String(error));
  trace.status = "PLAN_FAILED";
  writeArtifact("trace.json", trace);
  console.error("PLAN_FAILED:", String(error));
  process.exit(1);
}

// ---- 4. multi-file authoring (Qwen), batched so a whole application fits the output budget -------
function parseFiles(raw) {
  const text = raw.replace(/```[a-z]*\n?/g, "").replace(/```/g, "");
  const files = {};
  const re = /===\s*FILE:\s*([^\s=]+)\s*===/g;
  const marks = [...text.matchAll(re)];
  if (!marks.length) return files;
  for (let i = 0; i < marks.length; i += 1) {
    const start = marks[i].index + marks[i][0].length;
    const end = i + 1 < marks.length ? marks[i + 1].index : text.length;
    files[marks[i][1].trim()] = text.slice(start, end).trim() + "\n";
  }
  return files;
}
const SAFE = /^src\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_.-]+\.(tsx?|css)$/;
const authorSystem = "You are a senior React engineer. Output complete files only, no prose.";
const allFileList = plan.file_plan.map((f) => `- ${f.path} — ${f.purpose}${f.exports?.length ? ` (exports: ${f.exports.join(", ")})` : ""}`).join("\n");
const coderExcerpts = USE_SOURCE ? candidates.filter((c) => c.excerpt).slice(0, 1).map((c) => ({
  id: c.id, provider: c.provider, source_path: relative(LB, c.source_path), sha256: c.source_sha256 ?? null,
  excerpt: c.excerpt.split("\n").slice(0, 40).join("\n").slice(0, 2200), excerpt_lines: Math.min(40, c.excerpt_lines ?? 0),
})) : [];
const assetBlock = selectedAssets.length
  ? `\nPRODUCT PHOTOGRAPHY (real local files; use ONLY these paths — no remote URLs, no placeholders):\n${selectedAssets.map((a) => `- ${a.servedPath} | hero: ${a.heroPath} | alt: "${a.alt}" | ${a.width}x${a.height} | section: ${a.for_section}`).join("\n")}\nEvery product and hero image must use one of these paths with its given alt text.`
  : "\nNo local photography is available for this run: do not invent image URLs.";
const excerptBlock = coderExcerpts.length
  ? `\nREFERENCE SOURCE (real corpus code the plan chose to adapt — reuse the pattern, not the domain nouns):\n${coderExcerpts.map((e) => `--- ${e.id} (${e.provider}) ${e.source_path} ---\n${e.excerpt}`).join("\n\n")}`
  : "";
const authorPrompt = (batch) => `REQUEST:
${REQUEST}

WHOLE PROJECT FILE LIST (for imports between files):
${allFileList}

FILES TO WRITE IN THIS STEP:
${batch.map((f) => `- ${f.path} — ${f.purpose}`).join("\n")}

RULES
- React 19 + TypeScript + react-router-dom (installed) + Tailwind CSS v4 utility classes. No new npm packages.
- Import only from "react", "react-router-dom", "./..." or "@/...".
- Use the design system tokens: bg-background, text-foreground, text-muted-foreground, border-border, bg-card, text-primary.
- Accessibility: one <h1> per route, real <Link>/<a> navigation, alt text on every image.
- ROUTING CONTRACT: the controller already wraps App in <BrowserRouter>. Do NOT render <BrowserRouter>, <Router> or <HashRouter> anywhere. Use <Routes>/<Route>/<Link> only.
- TypeScript: annotate every prop, parameter and return value. Implicit "any" is a build failure. Declare shared interfaces (Product, CartItem, Order, UserProfile) in the data module with "export interface" and import them where used.
- Import ONLY modules that exist in this project: "react", "react-router-dom", other files from the file list, and CSS. The ONLY ui primitives that exist are: ${REAL_PRIMITIVES.join(", ")} — import each one by file, e.g. import { Button } from "@/components/ui/button". Any other "@/components/ui/..." path is a build failure.
- Do NOT use bare HTML element names as components (never render <Text>, <Option> or similar); use real JSX elements only.
- Every file must be a COMPLETE working implementation with real markup and real logic — never a stub, a TODO, or a bare export. A 200-byte component is a failed file.
- Demonstration data must be clearly labelled sample data inside the data module: no invented reviews, customers, revenue, stock, shipping or ratings. Use the local photography paths supplied below for every product image.
${assetBlock}
${excerptBlock}
${plan.transfer_decisions?.length ? `\nTransfer decisions to honour (validated plan):\n${JSON.stringify(plan.transfer_decisions, null, 1)}` : ""}

OUTPUT FORMAT (exactly, no markdown fences):
=== FILE: src/path/File.tsx ===
<file content>
...one block per file listed above. No text outside the blocks.`;
stage("coder", { planned: plan.file_plan.length });
const authoredFiles = {};
const batchLog = [];
const rejectedPaths = [];
const pending = plan.file_plan.filter((f) => f.path !== "src/App.tsx");
// wire the entry file last: App.tsx must see the real exported signatures of every other file
const signatureOf = (code) => {
  const out = [];
  for (const m of code.matchAll(/export\s+(?:async\s+)?function\s+([A-Za-z0-9_]+)\s*\(([^)]*)\)/g)) out.push(`export function ${m[1]}(${m[2].replace(/\s+/g, " ")})`);
  for (const m of code.matchAll(/export\s+(?:const|let)\s+([A-Za-z0-9_]+)\s*[:=]/g)) out.push(`export const ${m[1]}`);
  for (const m of code.matchAll(/export\s+interface\s+([A-Za-z0-9_]+)\s*\{([\s\S]*?)\}/g)) out.push(`export interface ${m[1]} { ${m[2].replace(/\s+/g, " ").trim()} }`);
  for (const m of code.matchAll(/export\s+type\s+([A-Za-z0-9_]+)[^=]*=\s*([^;]+);/g)) out.push(`export type ${m[1]} = ${m[2].trim()}`);
  return out.join("\n");
};
while (pending.length) {
  const batch = pending.splice(0, 3);
  const promptFiles = batch;
  const call = await ollama(authorSystem, authorPrompt(promptFiles), {
    numPredict: 4200, numCtx: 12288, context: { source: coderExcerpts, knowledge: [], assets: selectedAssets },
  });
  writeArtifact(`authoring.${batchLog.length + 1}.model.txt`, call.raw);
  const parsed = parseFiles(call.raw);
  const written = [];
  for (const [p, c] of Object.entries(parsed)) { if (!SAFE.test(p)) { rejectedPaths.push(p); continue; } authoredFiles[p] = c; written.push(p); }
  batchLog.push({ batch: batchLog.length + 1, callId: call.callId, requested: promptFiles.map((f) => f.path), written });
  log(`    batch ${batchLog.length}: ${written.length} files`);
}
// final wiring pass: the entry file receives the real signatures that now exist on disk
const signatures = Object.entries(authoredFiles).filter(([p]) => p !== "src/App.tsx").map(([p, c]) => `${p}:\n${signatureOf(c) || "(no exported signature)"}`).join("\n\n");
if (!authoredFiles["src/App.tsx"] || true) {
  const wiring = await ollama(authorSystem, `REQUEST:
${REQUEST}

You are wiring the entry file of a React 19 + TypeScript + react-router-dom application. The other files already exist with EXACTLY these exported signatures — every import and every prop you pass must match them:

${signatures}

AVAILABLE PHOTOGRAPHY: ${selectedAssets.map((a) => `${a.servedPath} (alt "${a.alt}")`).join(", ")}

Write ONLY src/App.tsx (and any file that is genuinely missing). It must:
- import each component and pass every required prop exactly as the signatures declare;
- define the router table with <Routes>/<Route> for the pages the request implies (home, catalogue, product detail, cart, checkout, account) — the controller already provides <BrowserRouter>, so do NOT render any Router;
- render complete page markup, not placeholders;
- annotate every prop and parameter (implicit "any" and undeclared identifiers are build failures).

OUTPUT FORMAT (exactly):
=== FILE: src/App.tsx ===
<file content>`, { numPredict: 3200, numCtx: 12288, temperature: 0.1, seed: 5, context: { source: [], knowledge: [], assets: selectedAssets } });
  writeArtifact("authoring.wiring.model.txt", wiring.raw);
  const wired = parseFiles(wiring.raw);
  const written = [];
  for (const [p, c] of Object.entries(wired)) { if (!SAFE.test(p)) continue; authoredFiles[p] = c; written.push(p); }
  batchLog.push({ batch: batchLog.length + 1, callId: wiring.callId, kind: "wiring", requested: ["src/App.tsx"], written });
  log(`    wiring: ${written.join(", ")}`);
}
writeArtifact("authoring.batches.json", batchLog);
writeArtifact("authored-files.json", Object.fromEntries(Object.entries(authoredFiles).map(([p, c]) => [p, { bytes: c.length, sha256: createHash("sha256").update(c).digest("hex") }])));

// ---- 5. deterministic assembly ------------------------------------------------------------------
stage("composer", { root: relative(ROOT, PROJ) });
rmSync(PROJ, { recursive: true, force: true });
mkdirSync(PROJ, { recursive: true });
for (const entry of readdirSync(join(ROOT, "foundation/web"))) {
  if (["node_modules", "dist"].includes(entry)) continue;
  cpSync(join(ROOT, "foundation/web", entry), join(PROJ, entry), { recursive: true });
}
for (const [path, content] of Object.entries(authoredFiles)) {
  const target = join(PROJ, path);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
}
// controller-owned barrel: the 55 primitives exist as individual files, and models repeatedly import
// them from "@/components/ui"; the barrel is generated from the real manifest so that path resolves.
writeFileSync(join(PROJ, "src/components/ui/index.ts"),
  names.map((n) => `export * from "./${n}";`).join("\n") + "\n");
// the retrieved local photography travels with the project (real files, no hotlinks)
const assetDest = join(PROJ, "public/media/library");
mkdirSync(assetDest, { recursive: true });
for (const a of selectedAssets) {
  for (const src of [a.card, a.hero]) {
    if (!src) continue;
    const from = join(ROOT, src);
    if (!existsSync(from)) { trace.assetNote = `MISSING_ASSET_FILE ${src}`; continue; }
    cpSync(from, join(assetDest, `${a.id}.${src.split(".").pop()}`));
  }
}
// controller-owned entry that mounts the model's App
writeFileSync(join(PROJ, "src/main.tsx"), `import { StrictMode } from "react";\nimport { createRoot } from "react-dom/client";\nimport { BrowserRouter } from "react-router-dom";\nimport "./styles.css";\nimport App from "./App";\n\ncreateRoot(document.getElementById("root")!).render(\n  <StrictMode>\n    <BrowserRouter>\n      <App />\n    </BrowserRouter>\n  </StrictMode>,\n);\n`);
trace.files = Object.keys(authoredFiles);
writeArtifact("assembly.json", { project: relative(ROOT, PROJ), files: trace.files, rejectedPaths });

const install = sh("npm", ["ci", "--no-audit", "--no-fund"], PROJ);
if (install.status !== 0) { trace.status = "INSTALL_FAILED"; writeArtifact("install.log", install.stdout + install.stderr); writeArtifact("trace.json", trace); console.error("INSTALL_FAILED"); process.exit(1); }
const build = () => {
  const tsc = sh("node_modules/.bin/tsc", ["-p", "tsconfig.json", "--noEmit"], PROJ);
  if (tsc.status !== 0) {
    // types failed: still attempt a real bundle so the run can be rendered and tested honestly
    const viteTry = sh("node_modules/.bin/vite", ["build"], PROJ);
    return { ok: false, kind: "tsc", output: tsc.stdout + tsc.stderr, viteOk: viteTry.status === 0, viteOutput: viteTry.stdout + viteTry.stderr };
  }
  const vite = sh("node_modules/.bin/vite", ["build"], PROJ);
  if (vite.status !== 0) return { ok: false, kind: "vite", output: vite.stdout + vite.stderr };
  return { ok: true };
};
let built = build();
writeArtifact("build.json", built);
trace.stages.push({ name: "builder", ok: built.ok, kind: built.kind ?? "ok" });

// ---- 6. one bounded, evidence-driven repair ------------------------------------------------------
if (!built.ok && ALLOW_REPAIR) {
  stage("debugger", { kind: built.kind });
  const errors = built.output.split("\n").filter((l) => /error TS|Could not resolve|Cannot find|failed/i.test(l)).slice(0, 12).join("\n");
  const named = [...new Set((built.output.match(/src\/[A-Za-z0-9_./-]+\.(?:tsx?|css)/g) ?? []))].slice(0, 4);
  const current = named.map((p) => `=== FILE: ${p} ===\n${existsSync(join(PROJ, p)) ? readFileSync(join(PROJ, p), "utf8") : "(missing)"}`).join("\n");
  let repair = null;
  try {
    repair = await ollama(authorSystem, `The build failed. Fix the code. Return complete replacement files using the same === FILE: path === format.

ERRORS:
${errors}

FILES NAMED IN THE ERRORS:
${current}

Rules: no new npm packages; keep the same routes and features; every returned file must be complete. Annotate every prop and parameter; implicit any is a build failure.`, { numPredict: 2000, numCtx: 12288, temperature: 0.2, seed: 2 });
  } catch (error) {
    trace.repairs.push({ kind: built.kind, error: String(error).slice(0, 200), applied: [] });
    writeArtifact("repair.json", trace.repairs.at(-1));
    writeArtifact("repair.error.txt", String(error));
    repair = null;
  }
  if (repair) {
    writeArtifact("repair.model.txt", repair.raw);
    const patch = parseFiles(repair.raw);
    const applied = [];
    for (const [p, c] of Object.entries(patch)) {
      if (!SAFE.test(p)) continue;
      mkdirSync(dirname(join(PROJ, p)), { recursive: true });
      writeFileSync(join(PROJ, p), c);
      applied.push(p);
    }
    trace.repairs.push({ kind: built.kind, errors, requestedFiles: named, applied });
    writeArtifact("repair.json", trace.repairs.at(-1));
    built = build();
    writeArtifact("build.after-repair.json", built);
    trace.stages.push({ name: "build.repaired", ok: built.ok, kind: built.kind ?? "ok" });
  }
}

// ---- 7. serve + browser verification ------------------------------------------------------------
if (!built.ok && !built.viteOk) {
  trace.status = "BUILD_FAILED";
  writeArtifact("trace.json", trace);
  console.error("BUILD_FAILED:", (built.output || "").split("\n").slice(0, 8).join("\n"));
  process.exit(1);
}
if (!built.ok && built.viteOk) {
  trace.status = "TYPECHECK_FAILED_BUT_BUNDLED";
  writeArtifact("vite-fallback.json", { ok: true, note: "tsc failed; vite bundle produced so the run can be rendered and tested", tsc: (built.output || "").split("\n").slice(0, 20) });
}
stage("browser.tester", { port: 4790 });
const dotenv = Object.fromEntries(readFileSync(join(ROOT, ".env"), "utf8").split("\n").filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^["']|["']$/g, "")]));
const server = await import("node:child_process").then(({ spawn }) => spawn("node", ["dist/server.js"], { cwd: join(ROOT, "foundation/api"), env: { ...dotenv, ...process.env, WEB_DIST: join(PROJ, "dist"), API_PORT: "4790" }, stdio: "ignore" }));
const waitHealthy = async () => { for (let i = 0; i < 40; i += 1) { try { const r = await fetch("http://127.0.0.1:4790/api/health"); if (r.ok) return true; } catch { /* retry */ } await new Promise((r) => setTimeout(r, 500)); } return false; };
const healthy = await waitHealthy();
const browserScript = join(EVID, "browser-check.py");
writeFileSync(browserScript, `import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
OUT = Path(sys.argv[2]); BASE = "http://127.0.0.1:4790"
res = {"routes": {}, "console": [], "interactions": {}, "shots": [], "errors": []}
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--disable-gpu"]); p = b.new_page(viewport={"width": 1280, "height": 900})
    p.on("pageerror", lambda e: res["errors"].append(str(e)[:160]))
    p.on("console", lambda m: res["console"].append(m.text[:120]) if m.type == "error" else None)
    p.goto(BASE + "/", wait_until="load"); p.wait_for_timeout(1500)
    res["routes"]["/"] = {"title": p.title(), "h1": [h.inner_text().strip() for h in p.locator("h1").all()][:3], "links": p.locator("a").count()}
    res["routes"]["/"]["text"] = p.inner_text("body")[:400]
    p.screenshot(path=str(OUT / "home-1280.png"), full_page=True)
    # navigation: first internal nav link that changes the path
    before = p.url; nav = p.locator("a[href^='/']").first
    if nav.count():
        nav.click(); p.wait_for_timeout(900); res["interactions"]["nav_click"] = {"from": before, "to": p.url}
    # article open: first link matching /article|story|post
    art = p.locator("a[href*='article'], a[href*='post'], a[href*='story']").first
    if art.count():
        art.click(); p.wait_for_timeout(900)
        res["interactions"]["article_open"] = {"url": p.url, "h1": [h.inner_text().strip() for h in p.locator("h1").all()][:2], "paragraphs": p.locator("p").count()}
    # topic filter: click the first button that looks like a filter, compare card counts
    cards = lambda: p.locator("a[href*='article'], a[href*='post'], article, [data-card]").count()
    c0 = cards(); btn = p.locator("button").first
    if btn.count():
        label = btn.inner_text().strip(); btn.click(); p.wait_for_timeout(700)
        res["interactions"]["filter"] = {"button": label, "cards_before": c0, "cards_after": cards()}
    p.goto(BASE + "/", wait_until="load"); p.wait_for_timeout(800)
    for w in (375, 768, 1280):
        p.set_viewport_size({"width": w, "height": 1000}); p.wait_for_timeout(400)
        p.screenshot(path=str(OUT / f"home-{w}.png"), full_page=True); res["shots"].append(f"home-{w}.png")
        res["routes"][f"overflow-{w}"] = p.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
    b.close()
(OUT / "browser.json").write_text(json.dumps(res, indent=1))
print(json.dumps({"routes": list(res["routes"]), "interactions": list(res["interactions"]), "errors": res["errors"][:2]}))
`);
const py = existsSync(join(LB, ".venv/bin/python")) ? join(LB, ".venv/bin/python") : "python3";
const browser = healthy ? sh(py, [browserScript, "verify", EVID], ROOT) : { status: 1, stdout: "", stderr: "server not healthy" };
writeArtifact("browser.log", browser.stdout + browser.stderr);
const browserJson = existsSync(join(EVID, "browser.json")) ? JSON.parse(readFileSync(join(EVID, "browser.json"), "utf8")) : null;
trace.verification = browserJson ? { routes: Object.keys(browserJson.routes ?? {}), interactions: browserJson.interactions, consoleErrors: (browserJson.console ?? []).length, pageErrors: browserJson.errors } : { unavailable: true };
// runtime failure => one bounded debugger repair using the browser's own errors
if (browserJson && (browserJson.errors ?? []).length && ALLOW_REPAIR && !trace.repairs.some((r) => r.kind === "browser")) {
  server.kill();
  stage("debugger.browser", { kind: "browser", errors: browserJson.errors.length });
  const app = readFileSync(join(PROJ, "src/App.tsx"), "utf8");
  let fix = null;
  try {
  fix = await ollama(authorSystem, `The app builds but throws at runtime. Fix it and return complete replacement files in the === FILE: path === format.

BROWSER ERRORS:
${(browserJson.errors ?? []).join("\n")}

FILES NAMED / RELEVANT:
=== FILE: src/App.tsx ===
${app}

Rules: the controller already provides <BrowserRouter>; do not render any Router. Keep all routes and features. Return complete files only.`, { numPredict: 1800, numCtx: 16384, temperature: 0.2, seed: 7 });
  } catch (error) { writeArtifact("repair-browser.error.txt", String(error)); fix = null; }
  if (!fix) { trace.repairs.push({ kind: "browser", error: "model call failed", applied: [] }); }
  else {
  writeArtifact("repair-browser.model.txt", fix.raw);
  const patch = parseFiles(fix.raw);
  const applied = [];
  for (const [p, c] of Object.entries(patch)) { if (!SAFE.test(p)) continue; mkdirSync(dirname(join(PROJ, p)), { recursive: true }); writeFileSync(join(PROJ, p), c); applied.push(p); }
  trace.repairs.push({ kind: "browser", errors: browserJson.errors, applied });
  writeArtifact("repair-browser.json", trace.repairs.at(-1));
  const rebuilt = build();
  writeArtifact("build.after-browser-repair.json", rebuilt);
  if (rebuilt.ok) {
    const { spawn } = await import("node:child_process");
    const s2 = spawn("node", ["dist/server.js"], { cwd: join(ROOT, "foundation/api"), env: { ...dotenv, ...process.env, WEB_DIST: join(PROJ, "dist"), API_PORT: "4790" }, stdio: "ignore" });
    await healthy();
    sh(py, [browserScript, "verify", EVID], ROOT);
    const again = existsSync(join(EVID, "browser.json")) ? JSON.parse(readFileSync(join(EVID, "browser.json"), "utf8")) : null;
    if (again) { writeArtifact("browser.after-repair.json", again); trace.verification = { routes: Object.keys(again.routes ?? {}), interactions: again.interactions, consoleErrors: (again.console ?? []).length, pageErrors: again.errors, afterRepair: true }; }
    s2.kill();
  }
  }
}
trace.status = browserJson ? (trace.status === "TYPECHECK_FAILED_BUT_BUNDLED" ? "TYPECHECK_FAILED_BUT_RENDERED" : "COMPLETED") : "BROWSER_FAILED";
writeArtifact("trace.json", trace);
server.kill();
log(JSON.stringify({ status: trace.status, run: RUN_ID, evidence: relative(ROOT, EVID), project: relative(ROOT, PROJ), files: trace.files, build: built.ok, browser: trace.verification, preview: healthy ? "http://127.0.0.1:4790 (server stopped after the check; see trace for how to relaunch)" : null }, null, 1));
