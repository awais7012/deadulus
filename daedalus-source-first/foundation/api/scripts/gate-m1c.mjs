// M1c driver: structural component binding. The controller mounts the three required components
// (ctaElement / menuElement / detailElement) itself and the model authors five page sections around
// them. Repairs use temperature 0.4 (attempt 1 stays 0) to break the byte-identical repetition that
// blocked M1 and M1b at temperature 0.
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { WRAPPER_PATH, assembleSlots, contractM1c, contractM1e, contractM1f, designViolations, designViolationsF, extractSlotsM1c, M1C_SLOTS, preflight, preludeSlots, structuralViolations } from "./scaffold-m1.mjs";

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
const output = option("--output", "m1c-site");
const maxRepairs = Number(option("--max-repairs", "2"));
const port = Number(option("--port", "4403"));
const dryRun = argv.includes("--dry-run");

const sha = (text) => createHash("sha256").update(text).digest("hex");
const wrapperPath = join(WEB, WRAPPER_PATH);
const placeholder = readFileSync(wrapperPath, "utf8");
const arm = output.startsWith("m1f") ? "m1f" : output.startsWith("m1e") ? "m1e" : output.startsWith("m1d") ? "m1d" : "m1c";
const contractText = arm === "m1f" ? contractM1f(REQUEST) : arm === "m1e" ? contractM1e(REQUEST) : contractM1c(REQUEST);
const designCheck = arm === "m1f" ? designViolationsF : arm === "m1e" ? designViolations : null;
const scaffoldSample = assembleSlots(Object.fromEntries(M1C_SLOTS.map((s) => [s, "      {/*placeholder*/}"])));
const preflightInfo = preflight(scaffoldSample.replace("      {/*placeholder*/}", "      <span/>"), ["useRestaurantSite", "SushiConveyorMenu", "ProductDetail", "MagneticButton"]);

if (dryRun) {
  const sample = Object.fromEntries(M1C_SLOTS.map((s) => [s, s === "HERO" ? "      <h1>Hi</h1>\n      {ctaElement}" : s === "MENU" ? "      {menuElement}" : "      <p>x</p>"]));
  console.log(JSON.stringify({ model: MODEL, preflight: preflightInfo, contract: contractText, wrapper: assembleSlots(sample) }, null, 2));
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
  `<|im_start|>system\nYou are a senior React engineer. Return only the five requested labelled JSX blocks.\n<|im_end|>\n<|im_start|>user\n${user}<|im_end|>\n<|im_start|>assistant\n`;

const tags = await httpJson("GET", "/api/tags");
const installed = tags.models.find((row) => row.name === MODEL);
if (!installed || installed.digest !== DIGEST) throw new Error(`pinned ${MODEL} digest ${DIGEST} not present`);

const evid = join(ROOT, "evidence", "m1-website", output);
rmSync(evid, { recursive: true, force: true });
mkdirSync(evid, { recursive: true });
writeFileSync(join(evid, "contract.txt"), contractText + "\n");
writeFileSync(join(evid, "preflight.json"), JSON.stringify(preflightInfo, null, 2));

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
let slots = Object.fromEntries(M1C_SLOTS.map((s) => [s, ""]));
let result = { call: 0, build: "failed", accepted: false, requirements: {}, reason: "no attempt" };
let firstAttempt = null;
let modelCalls = 0;
let outputTokens = 0;
let seconds = 0;
const seen = new Set();

for (let call = 1; call <= 1 + maxRepairs; call += 1) {
  const attemptDir = join(evid, `attempt-${String(call).padStart(2, "0")}`);
  mkdirSync(attemptDir, { recursive: true });
  const previous = M1C_SLOTS.map((s) => `${s}:\n${(slots[s] ?? "").slice(0, 1500)}`).join("\n\n");
  const user = feedback
    ? `${contractText}\n\nThe previous attempt failed:\n${feedback}\n\nReturn the five corrected labelled blocks only.\n\nPrevious blocks (truncated):\n${previous}`
    : contractText;
  const envelope = chatml(user);
  writeFileSync(join(attemptDir, "prompt.txt"), envelope);

  const temperature = call === 1 ? 0 : 0.4;
  const seed = call === 1 ? 1 : 1 + call;
  const started = Date.now();
  const response = await httpJson("POST", "/api/generate", {
    model: MODEL,
    prompt: envelope,
    raw: true,
    stream: false,
    options: { num_ctx: 6144, seed, temperature, num_predict: 4096, stop: ["<|im_end|>"] },
  });
  modelCalls += 1;
  outputTokens += response.eval_count ?? 0;
  const elapsed = Math.round((Date.now() - started) / 1000);
  seconds += elapsed;
  writeFileSync(join(attemptDir, "response.json"), JSON.stringify(response, null, 2));

  slots = extractSlotsM1c(response.response ?? "");
  writeFileSync(join(attemptDir, "slots.json"), JSON.stringify(slots, null, 2));
  const authored = M1C_SLOTS.map((s) => slots[s] ?? "").join("\n");
  writeFileSync(join(attemptDir, "authored.tsx"), authored);
  const assembled = assembleSlots(slots);
  writeFileSync(join(attemptDir, "assembled.tsx"), assembled);

  const problems = [...structuralViolations(slots), ...(designCheck ? designCheck(slots) : [])];
  const attempt = {
    call,
    temperature,
    seed,
    outputTokens: response.eval_count ?? 0,
    seconds: elapsed,
    doneReason: response.done_reason ?? null,
    bodySha: sha(authored),
    bytes: authored.length,
    slotBytes: Object.fromEntries(M1C_SLOTS.map((s) => [s, (slots[s] ?? "").length])),
    build: "failed",
    accepted: false,
    requirements: {},
    reason: "",
    problems,
  };

  if (problems.length) {
    attempt.reason = `structural problems: ${problems.join("; ")}`;
    feedback = `The blocks had these problems: ${problems.join("; ")}. Each block must contain only JSX children for its own element; HERO must contain {ctaElement} and MENU must contain {menuElement}.`;
  } else if (seen.has(attempt.bodySha)) {
    attempt.reason = "repeated identical output (stopping)";
    result = attempt;
    if (call === 1) firstAttempt = attempt;
    break;
  } else {
    seen.add(attempt.bodySha);
    writeFileSync(wrapperPath, assembled);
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
          feedback = `The rendered page did not satisfy: ${unmet.join(", ") || "browser checks"} (coverage ${attempt.requirementCoverage}). Failing checks: ${(report.checks ?? []).filter((c) => !c.passed).map((c) => c.name).join("; ")}. Keep the same five labelled blocks and fix only these.`;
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
const preregName = arm === "m1f" ? "PRE_REGISTRATION-M1F.md.sha256" : arm === "m1e" ? "PRE_REGISTRATION-M1E.md.sha256" : arm === "m1d" ? "PRE_REGISTRATION-M1D.md.sha256" : "PRE_REGISTRATION-M1C.md.sha256";
const prereg = existsSync(join(ROOT, "experiments", "m1-website", preregName))
  ? readFileSync(join(ROOT, "experiments", "m1-website", preregName), "utf8").split(/\s+/)[0]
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
    binding: "structural: controller mounts ctaElement/menuElement/detailElement; the model places them",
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
    controllerGenerated: ["src/lib/restaurant.ts", "App route + link", "scaffold-m1.mjs (shell + structural mounts)", "verify_site.py", "prelude/tail"],
    qwenGeneratedTsx: [`${WRAPPER_PATH} (five labelled section blocks)`],
    repairs: result.call > 1 ? `attempt-${result.call}` : "none",
  },
};
writeFileSync(join(evid, "summary.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ accepted: result.accepted, coverage: result.requirementCoverage, calls: modelCalls, repairs: summary.repairsUsed, reason: result.reason, problems: result.problems }, null, 2));
process.exit(result.accepted ? 0 : 1);
