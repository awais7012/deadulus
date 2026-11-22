// Gate D.1d: structured page composition. Controller owns the shell with two generic slots
// (hero + catalogue); Qwen authors the TSX children of each slot as two labelled blocks.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { advertisedSymbols, assembleSlots, contractSlots, preflight } from "./scaffold.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const API = join(here, "..");
const ROOT = join(API, "..", "..");
const WEB = join(ROOT, "foundation", "web");
const PY = join(ROOT, "..", ".venv", "bin", "python");

const MODEL = "qwen2.5-coder:7b";
const DIGEST = "dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364";
const ALLOWED_FILE = "src/components/generated/Generated.tsx";
const REQUEST =
  "Build a premium responsive restaurant website with a beautiful product menu, animated call-to-action, clean navigation, product descriptions and a working MySQL-backed catalogue API.";

const argv = process.argv.slice(2);
const option = (name, fallback) => {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : fallback;
};
const arm = option("--arm", "d1d-a");
const output = option("--output", arm);
const promptText = option("--prompt", REQUEST);
const maxRepairs = Number(option("--max-repairs", "2"));
const port = Number(option("--port", arm === "d1d-b" ? "4382" : "4381"));
const dryRun = argv.includes("--dry-run");

const sha = (text) => createHash("sha256").update(text).digest("hex");
const run = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });

function chatml(user) {
  return `<|im_start|>system\nYou are a senior React engineer. Return only the two requested labelled JSX blocks.\n<|im_end|>\n<|im_start|>user\n${user}<|im_end|>\n<|im_start|>assistant\n`;
}

function extractSlots(text) {
  const hero = text.match(/HERO:\s*```(?:tsx|ts|jsx)?\n([\s\S]*?)```/i);
  const cat = text.match(/CATALOGUE:\s*```(?:tsx|ts|jsx)?\n([\s\S]*?)```/i);
  if (hero && cat) return { hero: hero[1].trim(), catalogue: cat[1].trim() };
  const fences = [...text.matchAll(/```(?:tsx|ts|jsx)?\n([\s\S]*?)```/g)].map((m) => m[1].trim());
  if (fences.length >= 2) return { hero: fences[0], catalogue: fences[1] };
  return { hero: null, catalogue: null };
}

function slotViolation(slot) {
  if (!slot) return "missing block";
  if (/<\s*main[\s>]/i.test(slot) || /<\s*section[\s>]/i.test(slot)) return "contains <main>/<section>";
  if (/^\s*import\s/m.test(slot) || /export\s+default/.test(slot) || /function\s+Generated/.test(slot)) return "contains imports/export";
  if (/<\s*QWEN_BODY/i.test(slot)) return "contains a placeholder tag";
  return "";
}

async function httpJson(method, path, payload) {
  const response = await fetch(`http://127.0.0.1:11434${path}`, {
    method,
    headers: payload ? { "content-type": "application/json" } : {},
    body: payload ? JSON.stringify(payload) : undefined,
  });
  if (!response.ok) throw new Error(`Ollama ${response.status}`);
  return response.json();
}

const contract = contractSlots(arm, promptText);
const advertised = advertisedSymbols(arm);
const preflightInfo = preflight(assembleSlots(arm, { hero: "      {/*hero*/}", catalogue: "      {/*catalogue*/}" }), advertised);

if (dryRun) {
  console.log(JSON.stringify({ arm, model: MODEL, preflight: preflightInfo, contract: chatml(contract), wrapper: assembleSlots(arm, { hero: "      <h1>Example</h1>", catalogue: "      <p>Example</p>" }) }, null, 2));
  process.exit(0);
}

const tags = await httpJson("GET", "/api/tags");
const installed = tags.models.find((row) => row.name === MODEL);
if (!installed || installed.digest !== DIGEST) throw new Error(`pinned ${MODEL} digest ${DIGEST} not present`);

const outDir = join(ROOT, "generated-projects", output);
const evid = join(ROOT, "evidence", "gate-d1d", output);
rmSync(outDir, { recursive: true, force: true });
rmSync(evid, { recursive: true, force: true });
mkdirSync(evid, { recursive: true });
const project = join(outDir, "project");
cpSync(WEB, project, { recursive: true, filter: (src) => !src.includes(`${WEB}/node_modules`) && !src.includes(`${WEB}/dist`) });
const install = run("npm", ["ci", "--no-audit", "--no-fund", "--prefer-offline"], project);
writeFileSync(join(evid, "install.log"), `${install.stdout}\n${install.stderr}`);

const commit = run("git", ["-C", join(ROOT, ".."), "rev-parse", "HEAD"]).stdout.trim();
const prereg = readFileSync(join(ROOT, "experiments", "gate-d1d", "PRE_REGISTRATION.md.sha256"), "utf8").split(/\s+/)[0];

const maxCalls = 1 + maxRepairs;
let feedback = "";
let slots = { hero: "", catalogue: "" };
const seen = new Set();
let result = { call: 0, build: "failed", accepted: false, requirements: null, reason: "no attempt" };
let firstAttempt = null;
let modelCalls = 0;
let outputTokens = 0;
let seconds = 0;

for (let call = 1; call <= maxCalls; call += 1) {
  const attemptDir = join(evid, `attempt-${String(call).padStart(2, "0")}`);
  mkdirSync(attemptDir, { recursive: true });
  const previousHero = (slots.hero ?? "").slice(0, 2000);
  const previousCatalogue = (slots.catalogue ?? "").slice(0, 2500);
  const user = feedback
    ? `${contract}\n\nThe previous attempt failed:\n${feedback}\n\nReturn the two corrected labelled blocks only.\n\nPrevious blocks:\n\`\`\`tsx\nHERO:\n${previousHero}\nCATALOGUE:\n${previousCatalogue}\n\`\`\``
    : contract;
  const envelope = chatml(user);
  writeFileSync(join(attemptDir, "prompt.txt"), envelope);

  const started = Date.now();
  const response = await httpJson("POST", "/api/generate", {
    model: MODEL,
    prompt: envelope,
    raw: true,
    stream: false,
    options: { num_ctx: 6144, seed: 1, temperature: 0, num_predict: 3072, stop: ["<|im_end|>"] },
  });
  modelCalls += 1;
  outputTokens += response.eval_count ?? 0;
  seconds += Math.round((Date.now() - started) / 1000);
  writeFileSync(join(attemptDir, "response.json"), JSON.stringify(response, null, 2));

  slots = extractSlots(response.response);
  writeFileSync(join(attemptDir, "slots.json"), JSON.stringify(slots, null, 2));
  const violation = slotViolation(slots.hero) || slotViolation(slots.catalogue);
  const assembled = assembleSlots(arm, slots);
  writeFileSync(join(attemptDir, "assembled.tsx"), assembled);
  const attemptResult = {
    call,
    outputTokens: response.eval_count ?? 0,
    seconds: Math.round((Date.now() - started) / 1000),
    bodySha: sha(`${slots.hero}\n---\n${slots.catalogue}`),
    usedProductCatalogue: /\bProductCatalogue\b/.test(assembled),
    usedMagneticButton: /\bMagneticButton\b/.test(assembled),
    build: "failed",
    accepted: false,
    requirements: null,
    reason: "",
  };

  if (violation) {
    attemptResult.reason = `contract violation: ${violation}`;
    feedback = `Each block must contain only JSX children (no <main>/<section>, imports, export or placeholder tags). Problem: ${violation}.`;
  } else if (seen.has(attemptResult.bodySha)) {
    attemptResult.reason = "repeated identical output (stopping)";
    result = attemptResult;
    if (call === 1) firstAttempt = attemptResult;
    break;
  } else {
    seen.add(attemptResult.bodySha);
    writeFileSync(join(project, ALLOWED_FILE), assembled);
    const tsc = run(join(project, "node_modules", ".bin", "tsc"), ["-p", "tsconfig.json", "--noEmit"], project);
    writeFileSync(join(attemptDir, "tsc.log"), `${tsc.stdout}\n${tsc.stderr}`);
    const diagnostics = `${tsc.stdout}${tsc.stderr}`.split("\n").filter((line) => /error TS\d+/.test(line));
    if (tsc.status !== 0) {
      attemptResult.reason = diagnostics.some((l) => /error TS1/.test(l)) ? "syntax error" : "type error";
      feedback = diagnostics.slice(0, 8).join("\n");
    } else {
      const vite = run(join(project, "node_modules", ".bin", "vite"), ["build"], project);
      writeFileSync(join(attemptDir, "build.log"), `${vite.stdout}\n${vite.stderr}`);
      if (vite.status !== 0) {
        attemptResult.reason = "build failed";
        feedback = `Build failed:\n${(vite.stdout + vite.stderr).slice(-1500)}`;
      } else {
        attemptResult.build = "passed";
        run(PY, [join(ROOT, "scripts", "verify_slots.py"), "--project", project, "--port", String(port), "--evidence", attemptDir]);
        const reportPath = join(attemptDir, "report.json");
        const report = existsSync(reportPath) ? JSON.parse(readFileSync(reportPath, "utf8")) : { checks: [], errors: ["no report"], requirements: {}, requirementCoverage: "0/5" };
        attemptResult.requirements = report.requirements ?? {};
        attemptResult.requirementCoverage = report.requirementCoverage;
        attemptResult.coverage = report.coverage;
        attemptResult.imageFailures = report.imageFailures;
        const req = attemptResult.requirements;
        const renders = (report.checks ?? []).find((c) => c.name === "page renders content")?.passed;
        attemptResult.accepted = Boolean(renders) && Boolean(req.hero) && Boolean(req.catalogue) && Boolean(req.catalogueApi) && (report.errors ?? []).length === 0;
        attemptResult.reason = attemptResult.accepted ? "accepted" : "requirements not met";
        if (!attemptResult.accepted) {
          const missing = ["hero", "catalogue", "catalogueApi"].filter((k) => !req[k]);
          feedback = `The page did not satisfy: ${missing.join(", ") || "browser errors"}. Requirement coverage was ${attemptResult.requirementCoverage}.`;
        }
      }
    }
  }

  if (call === 1) firstAttempt = attemptResult;
  result = attemptResult;
  if (attemptResult.accepted) break;
}

const summary = {
  gate: "D1d",
  arm,
  commit,
  preRegistrationSha256: prereg,
  model: MODEL,
  digest: DIGEST,
  prompt: promptText,
  retrievedRecommended: arm === "d1d-b" ? ["block.product-catalogue", "block.magnetic-button"] : [],
  allowedFile: ALLOWED_FILE,
  modelCalls,
  outputTokens,
  seconds,
  repairsUsed: Math.max(0, result.call - 1),
  firstAttempt,
  final: result,
  provenance: {
    controllerSupplied: ["shell", "routing", "imports", "data hook", "hero/catalogue slot wrappers"],
    qwenAuthoredComposition: ["hero slot children", "catalogue slot children"],
    reusedComponentsUsed: { ProductCatalogue: result.usedProductCatalogue ?? false, MagneticButton: result.usedMagneticButton ?? false },
    codingAgentIntervention: "none",
  },
};
writeFileSync(join(evid, "summary.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
process.exit(result.accepted ? 0 : 1);
