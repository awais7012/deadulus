// Gate D driver: retrieve verified components + knowledge, ask Qwen to compose ONE TSX page,
// then build it. `--dry-run` assembles and prints the exact prompt with no model call.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const API = join(here, "..");
const ROOT = join(API, "..", "..");
const WEB = join(ROOT, "foundation", "web");

const MODEL = "qwen2.5-coder:7b";
const DIGEST = "dae161e27b0e90dd1856c8bb3209201fd6736d8eb66298e75ed87571486f4364";
const ALLOWED_FILE = "src/components/generated/Generated.tsx";

const IMPORTS = {
  "block.magnetic-button": "@/components/blocks/magnetic-button",
  "block.chat-thread": "@/components/blocks/chat-thread",
  "block.product-catalogue": "@/components/blocks/product-catalogue",
  "block.analytics-metrics": "@/components/blocks/analytics-metrics",
};

const args = process.argv.slice(2);
const option = (name, fallback = null) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : fallback;
};
const dryRun = args.includes("--dry-run");
const prompt = option("--prompt");
const output = option("--output");
const retrievalLimit = Number(option("--limit", "3"));

if (!prompt) {
  console.error("Usage: node scripts/gate-d.mjs --prompt <text> [--output <dir> | --dry-run]");
  process.exit(2);
}

function run(script, scriptArgs) {
  const result = spawnSync("node", ["--env-file=../../.env", script, ...scriptArgs], {
    cwd: API,
    encoding: "utf8",
  });
  if (result.status !== 0) throw new Error(result.stderr || `command failed: ${script}`);
  return result.stdout;
}

function retrieve(query) {
  return JSON.parse(run(join(API, "scripts", "registry.mjs"), ["retrieve", query])).slice(0, retrievalLimit);
}

function buildPrompt(components, request) {
  const catalogue = components
    .map((component) =>
      [
        `- ${component.id}  (import from '${IMPORTS[component.id]}')`,
        `  purpose: ${component.name} — ${component.summary ?? ""}`,
        `  capabilities: ${component.contract.capabilities.join(", ")}`,
        `  contract: ${component.contract.props.slice(0, 6).join("; ")}`,
        component.contract.apis.length ? `  uses API: ${component.contract.apis.join(", ")}` : null,
        component.contract.adapters.length ? `  uses adapter: ${component.contract.adapters.join(", ")}` : null,
      ]
        .filter(Boolean)
        .join("\n"),
    )
    .join("\n");
  const system =
    "You are a senior React engineer. Compose ONE TypeScript React page from the verified blocks " +
    "listed by the user. Use only the given imports. Do not invent files, packages or APIs.";
  const user = [
    `Request: ${request}`,
    "",
    "Verified blocks available (use the ones that fit the request):",
    catalogue,
    "",
    "Integration helpers you may import:",
    "- `@/lib/blocks/hooks` → useProductCatalogue(), useAnalyticsMetrics(), useChatThread()",
    "- `@/lib/api` → the typed API client",
    "",
    `Output exactly one file: ${ALLOWED_FILE}`,
    "It must `export default function Generated()` and render a responsive page (mobile-first, no horizontal overflow at 375px).",
    "Return the file contents inside a single ```tsx code fence, and nothing else.",
  ].join("\n");
  return { system, user, text: `SYSTEM:\n${system}\n\nUSER:\n${user}` };
}

const components = retrieve(prompt);
const assembled = buildPrompt(components, prompt);

if (dryRun || !output) {
  console.log(
    JSON.stringify(
      {
        mode: "dry-run",
        model: MODEL,
        retrieved: components.map((component) => ({ id: component.id, score: component.score })),
        allowedFile: ALLOWED_FILE,
        prompt: assembled.text,
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

// ---- live mode ----
async function httpJson(method, path, payload) {
  const response = await fetch(`http://127.0.0.1:11434${path}`, {
    method,
    headers: payload ? { "content-type": "application/json" } : {},
    body: payload ? JSON.stringify(payload) : undefined,
  });
  if (!response.ok) throw new Error(`Ollama ${response.status}`);
  return response.json();
}

const tags = await httpJson("GET", "/api/tags");
const installed = tags.models.find((row) => row.name === MODEL);
if (!installed || installed.digest !== DIGEST) {
  throw new Error(`Ollama does not have the pinned ${MODEL} digest ${DIGEST}`);
}

const outDir = join(ROOT, "generated-projects", output);
rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "request.json"), JSON.stringify({ model: MODEL, digest: DIGEST, prompt, components, assembled }, null, 2));

const started = Date.now();
const response = await httpJson("POST", "/api/generate", {
  model: MODEL,
  prompt: `${assembled.text}\n\n`,
  raw: true,
  stream: false,
  options: { num_ctx: 6144, seed: 1, temperature: 0 },
});
writeFileSync(join(outDir, "response.json"), JSON.stringify(response, null, 2));

const fence = response.response.match(/```(?:tsx|ts|jsx)?\n([\s\S]*?)```/);
const tsx = (fence ? fence[1] : response.response).trim();
if (!tsx.includes("export default")) throw new Error("Qwen response did not contain a default-exported component");
writeFileSync(join(outDir, "Generated.tsx"), tsx + "\n");

// Assemble a buildable project from the frozen foundation and drop the generated file in.
const project = join(outDir, "project");
cpSync(WEB, project, {
  recursive: true,
  filter: (src) => !src.includes(`${WEB}/node_modules`) && !src.includes(`${WEB}/dist`),
});
const target = join(project, ALLOWED_FILE);
mkdirSync(dirname(target), { recursive: true });
writeFileSync(target, tsx + "\n");

const build = spawnSync("npm", ["run", "build"], { cwd: project, encoding: "utf8" });
writeFileSync(join(outDir, "build.log"), `${build.stdout}\n${build.stderr}`);
const summary = {
  model: MODEL,
  digest: DIGEST,
  prompt,
  seconds: Math.round((Date.now() - started) / 1000),
  retrieved: components.map((component) => component.id),
  generatedFile: ALLOWED_FILE,
  generatedBytes: tsx.length,
  build: build.status === 0 ? "passed" : "failed",
};
writeFileSync(join(outDir, "summary.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
process.exit(build.status === 0 ? 0 : 1);
