// M1 website milestone driver. The controller owns the shell, the typed hook, routing and all
// evaluation; Qwen authors exactly one file (the page composition). Deterministic checks (contract
// violations, required component bindings, tsc, vite build) run before the browser evaluation.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  WRAPPER_PATH,
  advertisedSymbols,
  assemble,
  bodyViolation,
  contract,
  contractV2,
  extractBody,
  missingBindings,
  preflight,
} from "./scaffold-m1.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const API = join(here, "..");
const ROOT = join(API, "..", "..");
const WEB = join(ROOT, "foundation", "web");
const PY = join(ROOT, "..", ".venv", "bin", "python");

const MODEL = "qwen2.5-coder:7b";
const DIGEST = "dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364";
const REQUEST =
  "Build a premium, modern restaurant website with beautiful typography, responsive navigation, a visually impressive hero section, animated calls to action, an interactive food menu, detailed product information, and real products loaded from a database. The overall design should feel coherent, elegant and professionally finished on both desktop and mobile.";

const argv = process.argv.slice(2);
const option = (name, fallback) => {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : fallback;
};
const arm = option("--arm", "m1a");
const output = option("--output", arm === "m1b" ? "m1b-site" : "m1-site");
const maxRepairs = Number(option("--max-repairs", "2"));
const port = Number(option("--port", arm === "m1b" ? "4402" : "4401"));
const dryRun = argv.includes("--dry-run");

const sha = (text) => createHash("sha256").update(text).digest("hex");
const wrapperPath = join(WEB, WRAPPER_PATH);
const placeholder = readFileSync(wrapperPath, "utf8");
const contractText = arm === "m1b" ? contractV2(REQUEST) : contract(REQUEST);
const advertised = advertisedSymbols();
const preflightInfo = preflight(placeholder, advertised);

if (dryRun) {
  console.log(JSON.stringify({ model: MODEL, digest: DIGEST, preflight: preflightInfo, advertised, contract: contractText }, null, 2));
  process.exit(0);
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
const chatml = (user) =>
  `<|im_start|>system\nYou are a senior React engineer. Return only the requested JSX children.\n<|im_end|>\n<|im_start|>user\n${user}<|im_end|>\n<|im_start|>assistant\n`;

const tags = await httpJson("GET", "/api/tags");
const installed = tags.models.find((row) => row.name === MODEL);
if (!installed || installed.digest !== DIGEST) throw new Error(`pinned ${MODEL} digest ${DIGEST} not present`);

const evid = join(ROOT, "evidence", "m1-website", output);
rmSync(evid, { recursive: true, force: true });
mkdirSync(evid, { recursive: true });
writeFileSync(join(evid, "contract.txt"), contractText + "\n");
writeFileSync(join(evid, "preflight.json"), JSON.stringify({ advertised, preflightInfo }, null, 2));

// Serve the real, integrated Vite app + Express API for browser evaluation.
const server = spawn("node", ["dist/server.js"], {
  cwd: API,
  env: { ...process.env, WEB_DIST: join(WEB, "dist"), API_PORT: String(port) },
  stdio: "ignore",
});
let healthy = false;
for (let i = 0; i < 60; i += 1) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/api/health`);
    if (r.ok) { healthy = true; break; }
  } catch { /* retry */ }
  await new Promise((r) => setTimeout(r, 1000));
}
if (!healthy) { server.kill(); throw new Error("API server did not become healthy"); }

const run = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

let feedback = "";
let body = "";
let result = { call: 0, build: "failed", accepted: false, requirements: {}, reason: "no attempt" };
let firstAttempt = null;
let modelCalls = 0;
let outputTokens = 0;
let seconds = 0;
const seen = new Set();

for (let call = 1; call <= 1 + maxRepairs; call += 1) {
  const attemptDir = join(evid, `attempt-${String(call).padStart(2, "0")}`);
  mkdirSync(attemptDir, { recursive: true });
  const user = feedback
    ? `${contractText}\n\nThe previous attempt failed:\n${feedback}\n\nReturn the corrected JSX children only.\n\nPrevious children (truncated):\n${body.slice(0, 4000)}`
    : contractText;
  const envelope = chatml(user);
  writeFileSync(join(attemptDir, "prompt.txt"), envelope);

  const started = Date.now();
  const response = await httpJson("POST", "/api/generate", {
    model: MODEL,
    prompt: envelope,
    raw: true,
    stream: false,
    options: { num_ctx: 6144, seed: 1, temperature: 0, num_predict: 4096, stop: ["<|im_end|>"] },
  });
  modelCalls += 1;
  outputTokens += response.eval_count ?? 0;
  const elapsed = Math.round((Date.now() - started) / 1000);
  seconds += elapsed;
  writeFileSync(join(attemptDir, "response.json"), JSON.stringify(response, null, 2));

  body = extractBody(response.response ?? "");
  writeFileSync(join(attemptDir, "body.tsx"), body);

  const attempt = {
    call,
    outputTokens: response.eval_count ?? 0,
    seconds: elapsed,
    doneReason: response.done_reason ?? null,
    bodySha: sha(body),
    bytes: body.length,
    build: "failed",
    accepted: false,
    requirements: {},
    reason: "",
  };

  const violation = bodyViolation(body);
  const missing = missingBindings(body);
  attempt.missingBindings = missing;
  if (violation) {
    attempt.reason = `contract violation: ${violation}`;
    feedback = `The JSX children violated the contract: ${violation}. Return only the JSX children.`;
  } else if (seen.has(attempt.bodySha)) {
    attempt.reason = "repeated identical output (stopping)";
    result = attempt;
    if (call === 1) firstAttempt = attempt;
    break;
  } else if (missing.length) {
    attempt.reason = `required components not bound: ${missing.join(", ")}`;
    feedback = `Your JSX must bind these components exactly once: ${missing.join(", ")}. Use <SushiConveyorMenu .../> for the menu, <ProductDetail .../> for the dish panel, and <MagneticButton .../> for the hero CTA.`;
  } else {
    seen.add(attempt.bodySha);
    writeFileSync(wrapperPath, assemble(body));
    const tsc = run(join(WEB, "node_modules", ".bin", "tsc"), ["-p", "tsconfig.json", "--noEmit"], WEB);
    writeFileSync(join(attemptDir, "tsc.log"), `${tsc.stdout}\n${tsc.stderr}`);
    const diagnostics = `${tsc.stdout}${tsc.stderr}`.split("\n").filter((l) => /error TS\d+/.test(l));
    if (tsc.status !== 0) {
      attempt.reason = diagnostics.some((l) => /error TS1/.test(l)) ? "syntax error" : "type error";
      feedback = `TypeScript errors:\n${diagnostics.slice(0, 10).join("\n")}`;
    } else {
      const vite = run(join(WEB, "node_modules", ".bin", "vite"), ["build"], WEB);
      writeFileSync(join(attemptDir, "build.log"), `${vite.stdout}\n${vite.stderr}`);
      if (vite.status !== 0) {
        attempt.reason = "build failed";
        feedback = `Production build failed:\n${(vite.stdout + vite.stderr).slice(-1500)}`;
      } else {
        attempt.build = "passed";
        run(PY, [join(ROOT, "scripts", "verify_site.py"), "--base-url", `http://127.0.0.1:${port}`, "--evidence", attemptDir]);
        const reportPath = join(attemptDir, "report.json");
        const report = existsSync(reportPath)
          ? JSON.parse(readFileSync(reportPath, "utf8"))
          : { requirements: {}, requirementCoverage: "0/12", errors: ["no report"], checks: [] };
        attempt.requirements = report.requirements ?? {};
        attempt.requirementCoverage = report.requirementCoverage;
        const overflowChecks = (report.checks ?? []).filter((c) => c.name.includes("no horizontal overflow"));
        const consoleCheck = (report.checks ?? []).find((c) => c.name === "no console errors on the normal path");
        const allReq = Object.values(attempt.requirements).every(Boolean) && Object.keys(attempt.requirements).length > 0;
        attempt.accepted = allReq && overflowChecks.length === 3 && overflowChecks.every((c) => c.passed) && Boolean(consoleCheck?.passed);
        attempt.reason = attempt.accepted ? "accepted" : "requirements not met";
        if (!attempt.accepted) {
          const unmet = Object.entries(attempt.requirements).filter(([, v]) => !v).map(([k]) => k);
          feedback = `The rendered page did not satisfy these requirements: ${unmet.join(", ") || "browser checks"}. Coverage ${attempt.requirementCoverage}. Checks failing: ${(report.checks ?? []).filter((c) => !c.passed).map((c) => c.name).join("; ")}. Keep the required components bound and fix these.`;
        }
      }
    }
  }

  if (call === 1) firstAttempt = attempt;
  result = attempt;
  if (attempt.accepted) break;
}

server.kill();

if (!result.accepted) {
  writeFileSync(wrapperPath, placeholder);
  writeFileSync(join(evid, "ROLLED-BACK.txt"), "Not accepted: the controller placeholder was restored in the source tree.\n");
}

const commit = run("git", ["-C", join(ROOT, ".."), "rev-parse", "HEAD"]).stdout.trim();
const preregFile = arm === "m1b" ? "PRE_REGISTRATION-M1B.md.sha256" : "PRE_REGISTRATION.md.sha256";
const prereg = existsSync(join(ROOT, "experiments", "m1-website", preregFile))
  ? readFileSync(join(ROOT, "experiments", "m1-website", preregFile), "utf8").split(/\s+/)[0]
  : null;

const summary = {
  milestone: "M1",
  arm,
  output,
  commit,
  preRegistrationSha256: prereg,
  contractSha256: sha(contractText),
  model: MODEL,
  digest: DIGEST,
  request: REQUEST,
  preflight: preflightInfo,
  componentSelection: {
    required: ["block.sushi-conveyor", "block.product-detail", "block.magnetic-button"],
    rationale: "Menu needs an interactive, DB-driven list; detail needs the verified dish panel; hero needs an animated CTA. Dish Orbit Carousel omitted to avoid duplicating the menu.",
    optionalOmitted: ["block.dish-orbit-carousel", "block.web-shot-button"],
  },
  modelCalls,
  outputTokens,
  seconds,
  repairsUsed: Math.max(0, result.call - 1),
  firstAttempt,
  final: result,
  accepted: result.accepted,
  provenance: {
    immutableFoundation: "foundation/web/src/components/ui/**, tokens, App.tsx",
    canonicalComponents: ["sushi-conveyor", "product-detail", "magnetic-button"],
    controllerGenerated: ["src/lib/restaurant.ts", "App route + link", "scaffold-m1.mjs", "verify_site.py", "prelude/tail of the wrapper"],
    qwenGeneratedTsx: [WRAPPER_PATH],
    repairs: result.call > 1 ? `attempt-${result.call}` : "none",
  },
};
writeFileSync(join(evid, "summary.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ accepted: result.accepted, coverage: result.requirementCoverage, calls: modelCalls, repairs: summary.repairsUsed, reason: result.reason }, null, 2));
process.exit(result.accepted ? 0 : 1);
