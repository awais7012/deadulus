// Diagnostic replay of the preserved M2-B artifact. NO inference: it re-runs the deterministic
// stages of the real pipeline against the existing output and traces every one of them, then probes
// the browser for source fidelity (standalone component vs assembled page).
//
//   node --env-file=../../.env scripts/replay-m2b.mjs
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync, cpSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { Trace, sha } from "./trace.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const API = join(here, "..");
const ROOT = join(API, "..", "..");
const WEB = join(ROOT, "foundation", "web");
const PY = join(ROOT, "..", ".venv", "bin", "python");
const ARTIFACT = join(ROOT, "evidence/m2/m2b-site/attempt-02/assembled.tsx");
const PREVIEW = join(ROOT, "generated-projects/m2b-preview");
const PORT = 4431;

const run = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const runId = `m2b-replay-${new Date().toISOString().replace(/[:.]/g, "-")}`;
const trace = new Trace(ROOT, runId);

console.log(`trace: ${trace.dir}`);

// ---- 1. load the preserved artifact ------------------------------------------------------------
const artifact = await trace.stage("artifact.load", "replay-m2b.mjs", { path: relative(ROOT, ARTIFACT) }, async () => {
  const text = readFileSync(ARTIFACT, "utf8");
  return {
    sha256: sha(text),
    bytes: text.length,
    controller_shell: {
      default_export: /export default function Generated\(\)/.test(text),
      ctaElement: text.includes("ctaElement"),
      menuElement: text.includes("menuElement"),
      detailElement: text.includes("detailElement"),
    },
    model_authored_structure: {
      header: (text.match(/<header\b/g) ?? []).length,
      section: (text.match(/<section\b/g) ?? []).length,
      footer: (text.match(/<footer\b/g) ?? []).length,
      container_shell: (text.match(/container-shell/g) ?? []).length,
      container_builtin: (text.match(/"container"/g) ?? []).length,
    },
  };
});

// ---- 2. retrieval probe: what the registry WOULD have returned ---------------------------------
await trace.stage("retrieval.probe", "registry.mjs retrieve (existing tool, not wired into the pipeline)", { query: "restaurant menu product showcase" }, async () => {
  const query = "premium restaurant website interactive food menu with dish details";
  const result = run("node", ["--env-file=../../.env", join(API, "scripts", "registry.mjs"), "retrieve", query], API);
  let ranked = [];
  try { ranked = JSON.parse(result.stdout); } catch { ranked = []; }
  const out = {
    query,
    returned: ranked.map((row) => ({ id: row.id, score: row.score, reasons: row.reasons, hasContract: Boolean(row.contract?.signatures), props: row.contract?.props ?? [] })),
    rejected: ranked.filter((row) => row.score === 0).map((row) => row.id),
    note: "The live M1/M2 drivers never call this; they hard-code the selection (componentSelection in gate-m2.mjs).",
  };
  trace.artifact("retrieval.json", out);
  return out;
});

// ---- 3. what the model actually received (source exposure) --------------------------------------
await trace.stage("prompt.contract.build", "scaffold-m1.mjs contractM2()", { arm: "m2b" }, async () => {
  const { contractM2 } = await import("./scaffold-m1.mjs");
  const REQUEST = "Build a premium, modern restaurant website with beautiful typography, responsive navigation, a visually impressive hero section, animated calls to action, an interactive food menu, detailed product information, and real products loaded from a database. The overall design should feel coherent, elegant and professionally finished on both desktop and mobile.";
  const contract = contractM2(REQUEST);
  const evidence = {
    prompt_bytes: contract.length,
    prompt_sha256: sha(contract),
    exposes: {
      exact_prop_types: /props|prop types/i.test(contract),
      compiled_contract_json: false,      // contract.json is never injected
      component_source_code: false,       // no canonical TSX is injected
      example_file: false,                // example.tsx is never injected
      screenshot_or_visual_reference: false,
      composition_recipe: /integration\.md|recipe/i.test(contract),
      real_tailwind_class_list: "partial (prose guidance, not the component's own classes)",
    },
    note: "component-contract.mjs extracts exact types/declarations/modules/deps and registry.retrieve can return them, but the prompt uses hand-written prose contracts instead.",
    system_prompt: "<|im_start|>system You are a senior React engineer. Return only the five requested labelled JSX blocks.<|im_end|>",
  };
  trace.artifact("contract.txt", contract);
  trace.artifact("source-exposure.json", evidence);
  return evidence;
});

// ---- 4. deterministic build of the isolated preview ---------------------------------------------
await trace.stage("build.preview", "vite build in generated-projects/m2b-preview", { artifact: "M2-B assembled.tsx" }, async () => {
  if (!existsSync(join(PREVIEW, "src"))) {
    mkdirSync(PREVIEW, { recursive: true });
    cpSync(WEB, PREVIEW, { recursive: true, filter: (src) => !src.includes("/node_modules") && !src.includes("/dist") });
    if (!existsSync(join(PREVIEW, "node_modules"))) run("ln", ["-s", join(WEB, "node_modules"), join(PREVIEW, "node_modules")], PREVIEW);
  }
  writeFileSync(join(PREVIEW, "src/components/generated/RestaurantGenerated.tsx"), readFileSync(ARTIFACT, "utf8"));
  const tsc = run(join(WEB, "node_modules/.bin/tsc"), ["-p", "tsconfig.json", "--noEmit"], PREVIEW);
  const vite = run(join(WEB, "node_modules/.bin/vite"), ["build"], PREVIEW);
  const result = { tsc: tsc.status === 0, vite: vite.status === 0, dist: existsSync(join(PREVIEW, "dist/index.html")) };
  trace.artifact("build-tsc.txt", `${tsc.stdout}\n${tsc.stderr}`);
  trace.artifact("build-vite.txt", `${vite.stdout}\n${vite.stderr}`);
  if (!result.vite) throw new Error("preview build failed");
  return result;
});

// ---- 5. serve -----------------------------------------------------------------------------------
const server = spawn("node", ["dist/server.js"], {
  cwd: API, env: { ...process.env, WEB_DIST: join(PREVIEW, "dist"), API_PORT: String(PORT) }, stdio: "ignore",
});
await trace.stage("serve", "fingerprint-web dist/server.js (Express static + SPA fallback)", { port: PORT }, async () => {
  for (let i = 0; i < 60; i += 1) {
    try { const r = await fetch(`http://127.0.0.1:${PORT}/api/health`); if (r.ok) return { healthy: true, port: PORT }; } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("server did not start");
});

// ---- 6. browser fidelity: standalone (/lab) vs assembled (/m2b-preview) -------------------------
const fidelity = await trace.stage("browser.fidelity", "scripts/fidelity.py (Chromium, same viewport/data)", { standalone: "/lab", assembled: "/m2b-preview" }, async () => {
  const result = run(PY, [join(ROOT, "scripts", "fidelity.py"), "--base-url", `http://127.0.0.1:${PORT}`, "--out", join(trace.dir, "artifacts")], ROOT);
  const reportPath = join(trace.dir, "artifacts", "fidelity.json");
  const report = existsSync(reportPath) ? JSON.parse(readFileSync(reportPath, "utf8")) : { error: "no fidelity report", stderr: result.stderr.slice(-800) };
  return report;
});

// ---- 7. data provenance: the same MySQL rows through the adapters -------------------------------
await trace.stage("data.adapter.trace", "src/lib/api.ts -> contracts/products.ts -> blocks/*/adapter.ts", { source: "MySQL products table via /api/products" }, async () => {
  const products = await (await fetch(`http://127.0.0.1:${PORT}/api/products`, { headers: { "x-site-request": "1" } })).json();
  const orbit = fidelity?.dataMapping?.orbitDishes ?? [];
  const pairing = products.map((row, index) => ({
    mysql_row: { id: row.id, name: row.name, category: row.category, price: row.price, image_url: row.image_url },
    orbit_dish_rendered: orbit[index] ?? null,
    semantic_check_applied: false,
  }));
  const report = {
    adapter_chain: "api.products() -> parseProducts (contracts/products.ts) -> toOrbitDishes (blocks/dish-orbit-carousel/adapter.ts) -> <Dish>",
    product_count: products.length,
    pairing,
    finding: "toOrbitDishes maps any Product into a Dish with no domain/semantic gate, so a pottery catalogue becomes 'chef dishes'.",
  };
  trace.artifact("data-mapping.json", report);
  return report;
});

server.kill();
const dir = trace.finish({
  artifact: relative(ROOT, ARTIFACT),
  artifact_sha256: artifact.sha256,
  stages_traced: trace.events.length,
});
console.log(`done: ${dir}`);
