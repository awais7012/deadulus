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
const MODEL = process.env.COMPOSE_MODEL ?? "qwen2.5-coder:7b";
const OLLAMA = process.env.OLLAMA_URL ?? "http://127.0.0.1:11434";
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
const trace = { runId: RUN_ID, model: MODEL, request: REQUEST, startedAt: new Date().toISOString(), source: USE_SOURCE, knowledge: USE_KNOWLEDGE, stages: [], modelCalls: [], files: [], repairs: [], verification: null };
const stage = (name, detail = {}) => {
  if (STAGE) obs.endStage(STAGE, detail);
  STAGE = obs.startStage(name);
  trace.stages.push({ name, at: new Date().toISOString(), stageId: STAGE, ...detail });
  log(`  ${name}`);
};

async function ollama(system, user, { numPredict = 2600, temperature = 0, seed = 1, context = {} } = {}) {
  const started = Date.now();
  const { raw, callId, record } = await llm.generate({
    stage: (STAGE ?? "unknown").replace(/^stage-\d+-/, ""), parentStageId: STAGE,
    system, user, options: { numPredict, temperature, seed, numCtx: 8192 }, context,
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
  stage("visitor.tasks");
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
  stage("source.retrieval");
  for (const section of tasks.sections ?? []) {
    const capability = CAP[section.source_kind] ?? "story";
    const query = `${section.role} ${section.task} ${REQUEST.replace(/[^a-z0-9 ]/gi, " ").split(/\s+/).slice(0, 10).join(" ")}`;
    const wrapper = sh("node", [join(ROOT, "scripts/suitability-candidates.mjs"), "--query", query, "--capability", capability, "--domain", "commerce", "--limit", "4", "--out", join(EVID, `retrieval-${capability}-${section.role.replace(/\W+/g, "_")}.json`)], ROOT);
    const out = join(EVID, `retrieval-${capability}-${section.role.replace(/\W+/g, "_")}.json`);
    if (!existsSync(out)) { trace.stages.push({ name: "source.retrieval", section: section.role, error: (wrapper.stderr || "").slice(0, 300) }); continue; }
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
${USE_KNOWLEDGE && knowledge.length ? `
ENGINEERING KNOWLEDGE (retrieved, use only what helps):
${JSON.stringify(knowledge.map((k) => ({ id: k.id, title: k.title })), null, 1)}
` : ""}
Decide the composition. For each source candidate state exactly: what you reuse, what you adapt, what does NOT apply to this domain, the dependencies needed, and whether it is genuinely suitable (decision REUSE / ADAPT / NO_MATCH). A NO_MATCH must produce a bounded authoring task; it must not stop the site.

Return JSON:
{"transfer_decisions":[{"candidate_id":string,"decision":"REUSE|ADAPT|NO_MATCH","reuse":string,"adapt":string,"not_applicable":string,"dependencies":string[],"suitable":boolean}],
 "file_plan":[{"path":"src/...","purpose":string,"exports":string[]}],
 "routes":[{"path":string,"component":string}],
 "sample_data_notes":string,
 "design":{"direction":string,"type_scale":string,"colour_notes":string},
 "authoring_tasks":[string]}
The file_plan must be a real multi-file React project: an entry src/App.tsx plus pages/components/data/types/styles as needed. Do not plan a single-file app.`;
let plan = null;
try {
  stage("composition.plan");
  const call = await ollama(planSystem, planUser, { numPredict: 1800, context: { source: candidates.map((c) => ({ ...c, excerpt: JSON.stringify({ id: c.id, provider: c.provider, role: c.role, exports: c.exports_observed, deps: (c.closure?.external ?? []).slice(0, 6), license: c.license_recorded, excerpt_file: `source-${c.id}.txt`, source_path: relative(LB, c.source_path) }) })), knowledge: knowledge.map((k) => ({ ...k, body: k.title })) } });
  writeArtifact("plan.model.txt", call.raw);
  plan = JSON.parse(call.raw.replace(/^```[a-z]*\n?|\n?```$/g, "").trim());
  if (!Array.isArray(plan.file_plan) || plan.file_plan.length < 3) throw new Error("plan has no multi-file file_plan");
  writeArtifact("plan.json", plan);
} catch (error) {
  writeArtifact("plan.error.txt", String(error));
  trace.status = "PLAN_FAILED";
  writeArtifact("trace.json", trace);
  console.error("PLAN_FAILED:", String(error));
  process.exit(1);
}

// ---- 4. multi-file authoring (Qwen) --------------------------------------------------------------
const fileList = plan.file_plan.map((f) => `- ${f.path} — ${f.purpose}`).join("\n");
const authorSystem = "You are a senior React engineer. Output complete files only, no prose.";
const authorUser = `REQUEST:
${REQUEST}

FILES TO WRITE (from the validated plan):
${fileList}
Also write src/App.tsx if it is missing above; it must import the CSS file if you create one.

RULES
- React 19 + TypeScript + react-router-dom (already installed) + Tailwind CSS v4 utility classes. No new npm packages.
- Multi-file: every path above must be a complete file. Import only from "react", "react-router-dom", "./..." or "@/...".
- Use the design system: bg-background, text-foreground, text-muted-foreground, border-border, bg-card, text-primary. No raw hex palettes for chrome.
- Demonstration content must be clearly labelled sample data inside the data module (e.g. title strings that read naturally; no invented reviews, customers, revenue or stock).
- Accessibility: one <h1> per route, real <a>/<Link> navigation, alt text on images (use picsum-style remote URLs only if unavoidable; prefer CSS gradients).\n- ROUTING CONTRACT: the controller already wraps your App in <BrowserRouter>. Do NOT render <BrowserRouter>, <Router> or <HashRouter> anywhere. Use <Routes>/<Route>/<Link> only.
${USE_SOURCE ? "\nYou may adapt the retrieved source patterns; state in code comments which candidate inspired a block (one short comment max per file)." : ""}
${plan.transfer_decisions?.length ? `\nTransfer decisions to honour:\n${JSON.stringify(plan.transfer_decisions, null, 1)}` : ""}

OUTPUT FORMAT (exactly, no markdown fences):
=== FILE: src/path/File.tsx ===
<file content>
=== FILE: src/data/articles.ts ===
<file content>
...one block per file. No text outside the blocks.`;
stage("code.authoring");
const authored = await ollama(authorSystem, authorUser, { numPredict: 4200, context: { source: [], knowledge: [] } });
writeArtifact("authoring.model.txt", authored.raw);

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
let authoredFiles = parseFiles(authored.raw);
const rejectedPaths = Object.keys(authoredFiles).filter((p) => !SAFE.test(p));
for (const p of rejectedPaths) delete authoredFiles[p];
if (!authoredFiles["src/App.tsx"]) {
  trace.status = "AUTHORING_FAILED";
  trace.reason = "no src/App.tsx in the model output";
  writeArtifact("authoring.raw.txt", authored.raw);
  writeArtifact("trace.json", trace);
  console.error("AUTHORING_FAILED: no src/App.tsx");
  process.exit(1);
}
writeArtifact("authored-files.json", Object.fromEntries(Object.entries(authoredFiles).map(([p, c]) => [p, { bytes: c.length, sha256: createHash("sha256").update(c).digest("hex") }])));

// ---- 5. deterministic assembly ------------------------------------------------------------------
stage("project.assembly", { root: relative(ROOT, PROJ) });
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
// controller-owned entry that mounts the model's App
writeFileSync(join(PROJ, "src/main.tsx"), `import { StrictMode } from "react";\nimport { createRoot } from "react-dom/client";\nimport { BrowserRouter } from "react-router-dom";\nimport "./styles.css";\nimport App from "./App";\n\ncreateRoot(document.getElementById("root")!).render(\n  <StrictMode>\n    <BrowserRouter>\n      <App />\n    </BrowserRouter>\n  </StrictMode>,\n);\n`);
trace.files = Object.keys(authoredFiles);
writeArtifact("assembly.json", { project: relative(ROOT, PROJ), files: trace.files, rejectedPaths });

const install = sh("npm", ["ci", "--no-audit", "--no-fund"], PROJ);
if (install.status !== 0) { trace.status = "INSTALL_FAILED"; writeArtifact("install.log", install.stdout + install.stderr); writeArtifact("trace.json", trace); console.error("INSTALL_FAILED"); process.exit(1); }
const build = () => {
  const tsc = sh("node_modules/.bin/tsc", ["-p", "tsconfig.json", "--noEmit"], PROJ);
  if (tsc.status !== 0) return { ok: false, kind: "tsc", output: tsc.stdout + tsc.stderr };
  const vite = sh("node_modules/.bin/vite", ["build"], PROJ);
  if (vite.status !== 0) return { ok: false, kind: "vite", output: vite.stdout + vite.stderr };
  return { ok: true };
};
let built = build();
writeArtifact("build.json", built);
trace.stages.push({ name: "build", ok: built.ok, kind: built.kind ?? "ok" });

// ---- 6. one bounded, evidence-driven repair ------------------------------------------------------
if (!built.ok && ALLOW_REPAIR) {
  stage("code.repair", { kind: built.kind });
  const errors = built.output.split("\n").filter((l) => /error TS|Could not resolve|Cannot find|failed/i.test(l)).slice(0, 12).join("\n");
  const named = [...new Set((built.output.match(/src\/[A-Za-z0-9_./-]+\.(?:tsx?|css)/g) ?? []))].slice(0, 4);
  const current = named.map((p) => `=== FILE: ${p} ===\n${existsSync(join(PROJ, p)) ? readFileSync(join(PROJ, p), "utf8") : "(missing)"}`).join("\n");
  const repair = await ollama(authorSystem, `The build failed. Fix the code. Return complete replacement files using the same === FILE: path === format.

ERRORS:
${errors}

FILES NAMED IN THE ERRORS:
${current}

Rules: no new npm packages; keep the same routes and features; every returned file must be complete.`, { numPredict: 3200, temperature: 0.2, seed: 2 });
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

// ---- 7. serve + browser verification ------------------------------------------------------------
if (!built.ok) {
  trace.status = "BUILD_FAILED";
  writeArtifact("trace.json", trace);
  console.error("BUILD_FAILED:", (built.output || "").split("\n").slice(0, 8).join("\n"));
  process.exit(1);
}
stage("browser.verify", { port: 4790 });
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
  stage("debug.repair", { kind: "browser", errors: browserJson.errors.length });
  const app = readFileSync(join(PROJ, "src/App.tsx"), "utf8");
  const fix = await ollama(authorSystem, `The app builds but throws at runtime. Fix it and return complete replacement files in the === FILE: path === format.

BROWSER ERRORS:
${(browserJson.errors ?? []).join("\n")}

FILES NAMED / RELEVANT:
=== FILE: src/App.tsx ===
${app}

Rules: the controller already provides <BrowserRouter>; do not render any Router. Keep all routes and features. Return complete files only.`, { numPredict: 2400, temperature: 0.2, seed: 7 });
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
trace.status = browserJson ? "COMPLETED" : "BROWSER_FAILED";
writeArtifact("trace.json", trace);
server.kill();
log(JSON.stringify({ status: trace.status, run: RUN_ID, evidence: relative(ROOT, EVID), project: relative(ROOT, PROJ), files: trace.files, build: built.ok, browser: trace.verification, preview: healthy ? "http://127.0.0.1:4790 (server stopped after the check; see trace for how to relaunch)" : null }, null, 1));
