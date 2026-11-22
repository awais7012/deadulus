// Gate D: ask Qwen to author ONE TSX page, build it, verify it in Chromium, and repair on real
// errors. Two arms: `source-first` (verified component catalogue injected) and `baseline` (no
// catalogue). The original model response and generated file are preserved before any repair.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const API = join(here, "..");
const ROOT = join(API, "..", "..");
const WEB = join(ROOT, "foundation", "web");
const PY = join(ROOT, "..", ".venv", "bin", "python");

const MODEL = "qwen2.5-coder:7b";
const DIGEST = "dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364";
const ALLOWED_FILE = "src/components/generated/Generated.tsx";
const DEFAULT_PROMPT =
  "Build a premium responsive restaurant website with a beautiful product menu, animated call-to-action, clean navigation, product descriptions and a working MySQL-backed catalogue API.";
const IMPORTS = {
  "block.magnetic-button": "@/components/blocks/magnetic-button",
  "block.chat-thread": "@/components/blocks/chat-thread",
  "block.product-catalogue": "@/components/blocks/product-catalogue",
  "block.analytics-metrics": "@/components/blocks/analytics-metrics",
};

const argv = process.argv.slice(2);
const option = (name, fallback) => {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : fallback;
};
const prompt = option("--prompt", DEFAULT_PROMPT);
const arm = option("--arm", "source-first");
const output = option("--output", arm);
const maxAttempts = Number(option("--max-attempts", "3"));
const dryRun = argv.includes("--dry-run");
const port = Number(option("--port", arm === "baseline" ? "4332" : "4331"));

const sha = (text) => createHash("sha256").update(text).digest("hex");
const run = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });

function retrieve(query) {
  const result = spawnSync("node", ["--env-file=../../.env", join(API, "scripts", "registry.mjs"), "retrieve", query], {
    cwd: API,
    encoding: "utf8",
  });
  if (result.status !== 0) throw new Error(result.stderr || "retrieval failed");
  return JSON.parse(result.stdout).slice(0, 3);
}

function buildPrompt(components, request) {
  const system =
    "You are a senior React engineer. Compose ONE TypeScript React page. Use only the imports you are " +
    "given. Do not invent files, packages or APIs. Return the file contents inside a single ```tsx code fence.";
  const lines = [
    `Request: ${request}`,
    "",
    "Available imports:",
    "- `@/components/ui/<name>` — 55 frozen shadcn/Radix primitives (button, card, input, badge, table, alert, skeleton, ...)",
    "- `@/lib/api` — typed API client (api.products(), api.metrics(), api.chat(), api.sendChat(text))",
    "- `framer-motion`, `lucide-react`",
  ];
  if (components.length) {
    lines.push(
      "",
      "Verified component blocks (prefer these for the product menu and the animated call to action):",
      ...components.flatMap((component) => [
        `- ${component.id}  (import from '${IMPORTS[component.id]}')`,
        `  purpose: ${component.summary ?? component.name}`,
        `  capabilities: ${component.contract.capabilities.join(", ")}`,
        `  contract: ${component.contract.props.slice(0, 6).join("; ")}`,
        component.contract.apis.length ? `  uses API: ${component.contract.apis.join(", ")}` : null,
        component.contract.adapters.length ? `  uses adapter: ${component.contract.adapters.join(", ")}` : null,
      ]).filter(Boolean),
      "",
      "Integration helpers (use these to bind the blocks to real data):",
      "- `@/lib/blocks/hooks` → useProductCatalogue() {items,status,error,reload}, useAnalyticsMetrics(), useChatThread()",
    );
  }
  lines.push(
    "",
    `Output exactly one file: ${ALLOWED_FILE}`,
    "It must `export default function Generated()` and render a mobile-first responsive page (no horizontal overflow at 375px).",
  );
  return { system, user: lines.join("\n") };
}

function chatml(system, user) {
  return `<|im_start|>system\n${system}<|im_end|>\n<|im_start|>user\n${user}<|im_end|>\n<|im_start|>assistant\n`;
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

const components = arm === "source-first" ? retrieve(prompt) : [];
const assembled = buildPrompt(components, prompt);

if (dryRun) {
  console.log(JSON.stringify({ arm, model: MODEL, retrieved: components.map((c) => c.id), prompt: chatml(assembled.system, assembled.user) }, null, 2));
  process.exit(0);
}

const tags = await httpJson("GET", "/api/tags");
const installed = tags.models.find((row) => row.name === MODEL);
if (!installed || installed.digest !== DIGEST) throw new Error(`pinned ${MODEL} digest ${DIGEST} not present`);

const outDir = join(ROOT, "generated-projects", output);
const evid = join(ROOT, "evidence", "gate-d", output);
rmSync(outDir, { recursive: true, force: true });
rmSync(evid, { recursive: true, force: true });
mkdirSync(evid, { recursive: true });
const project = join(outDir, "project");
cpSync(WEB, project, { recursive: true, filter: (src) => !src.includes(`${WEB}/node_modules`) && !src.includes(`${WEB}/dist`) });

const install = run("npm", ["ci", "--no-audit", "--no-fund", "--prefer-offline"], project);
writeFileSync(join(evid, "install.log"), `${install.stdout}\n${install.stderr}`);

const commit = run("git", ["-C", join(ROOT, ".."), "rev-parse", "HEAD"]).stdout.trim();
const seen = new Set();
let feedback = "";
let previous = "";
let result = { attempt: 0, build: "failed", accepted: false, coverage: null, reason: "no attempt" };
let firstAttempt = null;

for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
  const attemptDir = join(evid, `attempt-${String(attempt).padStart(2, "0")}`);
  mkdirSync(attemptDir, { recursive: true });
  const user = feedback
    ? `${assembled.user}\n\nYour previous attempt failed:\n${feedback}\n\nReturn the full corrected file in one \`\`\`tsx fence.\n\nPrevious attempt:\n\`\`\`tsx\n${previous.slice(0, 6000)}\n\`\`\``
    : assembled.user;
  const envelope = chatml(assembled.system, user);
  writeFileSync(join(attemptDir, "prompt.txt"), envelope);

  const started = Date.now();
  const response = await httpJson("POST", "/api/generate", {
    model: MODEL,
    prompt: envelope,
    raw: true,
    stream: false,
    options: { num_ctx: 6144, seed: 1, temperature: 0, num_predict: 4096, stop: ["<|im_end|>"] },
  });
  writeFileSync(join(attemptDir, "response.json"), JSON.stringify(response, null, 2));

  const fence = response.response.match(/```(?:tsx|ts|jsx)?\n([\s\S]*?)```/);
  const tsx = (fence ? fence[1] : response.response).trim();
  writeFileSync(join(attemptDir, "Generated.tsx"), tsx + "\n");

  const digest = sha(tsx);
  const attemptResult = { attempt, seconds: Math.round((Date.now() - started) / 1000), outputBytes: tsx.length, outputSha: digest, build: "failed", accepted: false, coverage: null, reason: "" };

  if (!tsx.includes("export default")) {
    attemptResult.reason = "no default export";
    feedback = "The file does not contain `export default function Generated()`.";
  } else if (seen.has(digest)) {
    attemptResult.reason = "repeated identical output (stopping)";
    result = attemptResult;
    if (attempt === 1) firstAttempt = attemptResult;
    break;
  } else {
    seen.add(digest);
    writeFileSync(join(project, ALLOWED_FILE), tsx + "\n");
    const build = run("npm", ["run", "build"], project);
    writeFileSync(join(attemptDir, "build.log"), `${build.stdout}\n${build.stderr}`);
    if (build.status !== 0) {
      attemptResult.reason = "build failed";
      feedback = `The build failed:\n${(build.stdout + build.stderr).split("\n").filter((l) => /error|Error/.test(l)).slice(0, 12).join("\n") || (build.stdout + build.stderr).slice(-1500)}`;
    } else {
      attemptResult.build = "passed";
      const verify = run(PY, [join(ROOT, "scripts", "verify_generated.py"), "--project", project, "--port", String(port), "--evidence", attemptDir]);
      const report = JSON.parse((await import("node:fs")).readFileSync(join(attemptDir, "report.json"), "utf8"));
      attemptResult.coverage = report.coverage;
      const failed = report.checks.filter((c) => !c.passed).map((c) => c.name);
      const renders = report.checks.find((c) => c.name === "page renders content")?.passed;
      const noErrors = report.errors.length === 0;
      attemptResult.accepted = Boolean(renders) && noErrors;
      if (attemptResult.accepted) {
        attemptResult.reason = "accepted";
      } else {
        attemptResult.reason = `failed checks: ${failed.join(", ") || "browser errors"}`;
        feedback = `The page did not satisfy: ${failed.join(", ")}.${noErrors ? "" : ` Browser errors: ${report.errors.slice(0, 3).join(" | ")}`}`;
      }
    }
  }

  previous = tsx;
  if (attempt === 1) firstAttempt = attemptResult;
  result = attemptResult;
  if (attemptResult.accepted) break;
}

const summary = {
  gate: "D",
  arm,
  commit,
  model: MODEL,
  digest: DIGEST,
  prompt,
  retrieved: components.map((c) => c.id),
  allowedFile: ALLOWED_FILE,
  attempts: result.attempt,
  maxAttempts,
  firstAttempt,
  final: result,
  provenance: {
    modelAuthored: [ALLOWED_FILE],
    reusedFoundation: components.map((c) => IMPORTS[c.id]),
    deterministicGeneration: ["foundation scaffold copy", "allowed-file write"],
    codingAgentIntervention: "none",
  },
};
writeFileSync(join(evid, "summary.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
process.exit(result.accepted ? 0 : 1);
