// Gate D.1b: constrained composition with the interface fixed.
// Fix A: no marker in the assembled file (body inserted directly inside <main>).
// Fix B: exact prop contracts from the TypeScript source, unsupported props named.
// Frozen pre-registration: experiments/gate-d1b/PRE_REGISTRATION.md (sha256 6e3a2558...).
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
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
const REQUEST =
  "Build a premium responsive restaurant website with a beautiful product menu, animated call-to-action, clean navigation, product descriptions and a working MySQL-backed catalogue API.";

const argv = process.argv.slice(2);
const option = (name, fallback) => {
  const index = argv.indexOf(name);
  return index >= 0 ? argv[index + 1] : fallback;
};
const arm = option("--arm", "d1b-a");
const output = option("--output", arm);
const promptText = option("--prompt", REQUEST);
const maxRepairs = Number(option("--max-repairs", "2"));
const port = Number(option("--port", arm === "d1b-b" ? "4352" : "4351"));
const dryRun = argv.includes("--dry-run");

const sha = (text) => createHash("sha256").update(text).digest("hex");
const run = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });

function prelude() {
  const extra =
    arm === "d1b-b"
      ? `import { ProductCatalogue } from "@/components/blocks/product-catalogue";
import { MagneticButton } from "@/components/blocks/magnetic-button";
`
      : "";
  return `import { Link } from "react-router-dom";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
${extra}import { useProductCatalogue } from "@/lib/blocks/hooks";
import { toast } from "sonner";

export default function Generated() {
  const catalogue = useProductCatalogue();
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
`;
}
const TAIL = `    </main>
  );
}
`;

function contract() {
  const lines = [
    promptText,
    "",
    "The controller already owns the page shell: the file has the imports and an",
    "`export default function Generated()` that returns",
    "`<main className=\"mx-auto w-full max-w-6xl px-4 py-10\"> ... </main>`,",
    "and `const catalogue = useProductCatalogue();` is already declared.",
    "",
    "Return ONLY the JSX children that belong inside the existing main element.",
    "Do not output a main element, placeholder tags, imports, exports, Markdown fences or explanatory text.",
    "",
    "Bindings:",
    '- catalogue: { items: Product[]; status: "loading" | "ready" | "error"; error: string | null; reload: () => void }',
    "- Product: { id: number; name: string; description: string; category: string; price: number; currency: string; imageUrl: string | null }",
    "- toast(message: string): void",
    "",
    "Exact component prop contracts - use ONLY these props; anything not listed is unsupported:",
    '- <Button variant="default"|"destructive"|"outline"|"secondary"|"ghost"|"link" size="default"|"sm"|"lg"|"icon" onClick disabled type className>...</Button>',
    '  (no `color`; no `variant="contained"`)',
    '- <Badge variant="default"|"secondary"|"destructive"|"outline">...</Badge>',
    "- <Card className> <CardHeader className> <CardTitle className> <CardDescription className> <CardContent className> <CardFooter className>",
    "  (these are divs: only HTML div attributes; no `count`; no custom props)",
    "- <Input type value onChange placeholder disabled className />  (an <input>; no `variant`)",
    '- <Skeleton className="h-40 w-full" />  (a div; no `count`; no `variant`; set size with className)',
    '- <Alert variant="default"|"destructive"> <AlertTitle>...</AlertTitle> <AlertDescription>...</AlertDescription> </Alert>  (no `severity`)',
    '- <Link to="/path" className>...</Link>',
  ];
  if (arm === "d1b-b") {
    lines.push(
      "- <ProductCatalogue items={catalogue.items} status={catalogue.status} error={catalogue.error}",
      "    onAdd={(product) => ...} onSelect={(product) => ...} onRetry={catalogue.reload} />",
      "  (props exactly: items, status, error, onAdd, onSelect, onRetry, emptyLabel)",
      "- <MagneticButton onClick={...} disabled className strength maxDistance>...</MagneticButton>",
    );
  }
  lines.push("", "Return the JSX children only.");
  return lines.join("\n");
}

function chatml(user) {
  return `<|im_start|>system\nYou are a senior React engineer. Return only the requested JSX children.\n<|im_end|>\n<|im_start|>user\n${user}<|im_end|>\n<|im_start|>assistant\n`;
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

function extractBody(text) {
  const fence = text.match(/```(?:tsx|ts|jsx)?\n([\s\S]*?)```/);
  return (fence ? fence[1] : text).trim();
}

function assemble(body) {
  return `${prelude()}${body}\n${TAIL}`;
}

if (dryRun) {
  console.log(JSON.stringify({ arm, model: MODEL, contract: chatml(contract()), assembled: assemble("      {/* children */}") }, null, 2));
  process.exit(0);
}

const tags = await httpJson("GET", "/api/tags");
const installed = tags.models.find((row) => row.name === MODEL);
if (!installed || installed.digest !== DIGEST) throw new Error(`pinned ${MODEL} digest ${DIGEST} not present`);

const outDir = join(ROOT, "generated-projects", output);
const evid = join(ROOT, "evidence", "gate-d1b", output);
rmSync(outDir, { recursive: true, force: true });
rmSync(evid, { recursive: true, force: true });
mkdirSync(evid, { recursive: true });
const project = join(outDir, "project");
cpSync(WEB, project, { recursive: true, filter: (src) => !src.includes(`${WEB}/node_modules`) && !src.includes(`${WEB}/dist`) });
const install = run("npm", ["ci", "--no-audit", "--no-fund", "--prefer-offline"], project);
writeFileSync(join(evid, "install.log"), `${install.stdout}\n${install.stderr}`);

const commit = run("git", ["-C", join(ROOT, ".."), "rev-parse", "HEAD"]).stdout.trim();
const prereg = readFileSync(join(ROOT, "experiments", "gate-d1b", "PRE_REGISTRATION.md.sha256"), "utf8").split(/\s+/)[0];

const maxCalls = 1 + maxRepairs;
let feedback = "";
let body = "";
const seenBodies = new Set();
let result = { attempt: 0, build: "failed", accepted: false, coverage: null, reason: "no attempt" };
let firstAttempt = null;
let modelCalls = 0;
let outputTokens = 0;
let seconds = 0;

for (let call = 1; call <= maxCalls; call += 1) {
  const attemptDir = join(evid, `attempt-${String(call).padStart(2, "0")}`);
  mkdirSync(attemptDir, { recursive: true });
  const user = feedback
    ? `${contract()}\n\nThe previous attempt failed:\n${feedback}\n\nReturn the corrected JSX children only.\n\nPrevious output:\n${body.slice(0, 4000)}`
    : contract();
  const envelope = chatml(user);
  writeFileSync(join(attemptDir, "prompt.txt"), envelope);

  const started = Date.now();
  const response = await httpJson("POST", "/api/generate", {
    model: MODEL,
    prompt: envelope,
    raw: true,
    stream: false,
    options: { num_ctx: 6144, seed: 1, temperature: 0, num_predict: 2048, stop: ["<|im_end|>"] },
  });
  modelCalls += 1;
  outputTokens += response.eval_count ?? 0;
  seconds += Math.round((Date.now() - started) / 1000);
  writeFileSync(join(attemptDir, "response.json"), JSON.stringify(response, null, 2));

  body = extractBody(response.response);
  writeFileSync(join(attemptDir, "body.txt"), body + "\n");
  const assembled = assemble(body);
  writeFileSync(join(attemptDir, "assembled.tsx"), assembled);
  const attemptResult = { call, outputTokens: response.eval_count ?? 0, seconds: Math.round((Date.now() - started) / 1000), bodySha: sha(body), build: "failed", accepted: false, coverage: null, reason: "" };

  if (/^\s*import\s/m.test(body) || /export\s+default/.test(body) || /function\s+Generated/.test(body) || /<\s*QWEN_BODY/.test(body)) {
    attemptResult.reason = "contract violation (imports/export/marker in body)";
    feedback = "Return only the JSX children. Do not include imports, an export, a function declaration or a <QWEN_BODY> element.";
  } else if (seenBodies.has(attemptResult.bodySha)) {
    attemptResult.reason = "repeated identical body (stopping)";
    result = attemptResult;
    if (call === 1) firstAttempt = attemptResult;
    break;
  } else {
    seenBodies.add(attemptResult.bodySha);
    writeFileSync(join(project, ALLOWED_FILE), assembled);
    const tsc = run(join(project, "node_modules", ".bin", "tsc"), ["-p", "tsconfig.json", "--noEmit"], project);
    writeFileSync(join(attemptDir, "tsc.log"), `${tsc.stdout}\n${tsc.stderr}`);
    const diagnostics = `${tsc.stdout}${tsc.stderr}`.split("\n").filter((line) => /error TS\d+/.test(line));
    if (tsc.status !== 0) {
      const syntax = diagnostics.filter((line) => /error TS1/.test(line));
      attemptResult.reason = syntax.length ? "syntax error" : "type error";
      feedback = diagnostics.slice(0, 8).join("\n");
    } else {
      const viteBuild = run(join(project, "node_modules", ".bin", "vite"), ["build"], project);
      writeFileSync(join(attemptDir, "build.log"), `${viteBuild.stdout}\n${viteBuild.stderr}`);
      if (viteBuild.status !== 0) {
        attemptResult.reason = "build failed";
        feedback = `Build failed:\n${(viteBuild.stdout + viteBuild.stderr).slice(-1500)}`;
      } else {
        attemptResult.build = "passed";
        run(PY, [join(ROOT, "scripts", "verify_generated.py"), "--project", project, "--port", String(port), "--evidence", attemptDir]);
        const reportPath = join(attemptDir, "report.json");
        const report = existsSync(reportPath) ? JSON.parse(readFileSync(reportPath, "utf8")) : { checks: [], errors: ["no report"], coverage: { passed: 0, total: 0 } };
        attemptResult.coverage = report.coverage;
        attemptResult.checks = report.checks;
        const byName = Object.fromEntries(report.checks.map((c) => [c.name, c.passed]));
        const required = ["page renders content", "catalogue API used (GET /api/products 2xx)", "product menu shows catalogue items", "no horizontal overflow at 375px"];
        const missing = required.filter((name) => !byName[name]);
        attemptResult.accepted = missing.length === 0 && report.errors.length === 0;
        attemptResult.reason = attemptResult.accepted ? "accepted" : `failed: ${missing.join(", ") || "browser errors"}`;
        if (!attemptResult.accepted) feedback = `The rendered page did not satisfy: ${missing.join(", ")}.${report.errors.length ? ` Errors: ${report.errors.slice(0, 2).join(" | ")}` : ""}`;
      }
    }
  }

  if (call === 1) firstAttempt = attemptResult;
  result = attemptResult;
  if (attemptResult.accepted) break;
}

const summary = {
  gate: "D1b",
  arm,
  commit,
  preRegistrationSha256: prereg,
  model: MODEL,
  digest: DIGEST,
  prompt: promptText,
  retrieved: arm === "d1b-b" ? ["block.product-catalogue", "block.magnetic-button"] : [],
  allowedFile: ALLOWED_FILE,
  modelCalls,
  outputTokens,
  seconds,
  repairsUsed: Math.max(0, result.call - 1),
  firstAttempt,
  final: result,
  provenance: {
    modelAuthored: [`${ALLOWED_FILE} children`],
    sharedScaffolding: ["prelude imports", "wrapper", "export", "route"],
    deterministicGeneration: ["assembly", "validated API contract"],
    codingAgentIntervention: "none",
  },
};
writeFileSync(join(evid, "summary.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
process.exit(result.accepted ? 0 : 1);
