// Post hoc, harness-corrected replay of the preserved D.1b generated bodies. NO model calls.
// Assembled with the corrected scaffold (imports from the canonical manifest), rebuilt and
// browser-verified. Results are labelled post hoc, not original frozen D.1b results.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { assemble, preflight, advertisedSymbols } from "./scaffold.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const API = join(here, "..");
const ROOT = join(API, "..", "..");
const WEB = join(ROOT, "foundation", "web");
const PY = join(ROOT, "..", ".venv", "bin", "python");
const ALLOWED_FILE = "src/components/generated/Generated.tsx";

const ARM_MAP = {
  "d1b-a": { scaffoldArm: "d1c-a", port: 4361 },
  "d1b-b": { scaffoldArm: "d1c-b", port: 4362 },
};

const run = (cmd, args, cwd) => spawnSync(cmd, args, { cwd, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });

for (const [source, { scaffoldArm, port }] of Object.entries(ARM_MAP)) {
  const bodyPath = join(ROOT, "evidence", "gate-d1b", source, "attempt-01", "body.txt");
  const evid = join(ROOT, "evidence", "gate-d1b-harness-replay", source);
  const outDir = join(ROOT, "generated-projects", `replay-${source}`);
  if (!existsSync(bodyPath)) throw new Error(`missing preserved body: ${bodyPath}`);

  const body = readFileSync(bodyPath, "utf8").trim();
  const assembled = assemble(scaffoldArm, body);
  const preflightInfo = preflight(assembled, advertisedSymbols(scaffoldArm));

  rmSync(evid, { recursive: true, force: true });
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(evid, { recursive: true });
  const project = join(outDir, "project");
  cpSync(WEB, project, { recursive: true, filter: (src) => !src.includes(`${WEB}/node_modules`) && !src.includes(`${WEB}/dist`) });
  const install = run("npm", ["ci", "--no-audit", "--no-fund", "--prefer-offline"], project);
  writeFileSync(join(evid, "install.log"), `${install.stdout}\n${install.stderr}`);
  writeFileSync(join(evid, "assembled.tsx"), assembled);
  writeFileSync(join(evid, "source-body.txt"), body + "\n");
  writeFileSync(join(project, ALLOWED_FILE), assembled);

  const tsc = run(join(project, "node_modules", ".bin", "tsc"), ["-p", "tsconfig.json", "--noEmit"], project);
  writeFileSync(join(evid, "tsc.log"), `${tsc.stdout}\n${tsc.stderr}`);

  const summary = {
    type: "post-hoc-harness-replay",
    label: "post hoc instrument-corrected replay, NOT original frozen D.1b results",
    sourceRun: "gate-d1b",
    sourceArm: source,
    sourceBody: `evidence/gate-d1b/${source}/attempt-01/body.txt`,
    scaffoldArm,
    modelCalls: 0,
    preflight: preflightInfo,
    build: "failed",
    accepted: false,
    coverage: null,
    reason: "",
  };

  if (tsc.status !== 0) {
    summary.reason = "typecheck failed";
  } else {
    const viteBuild = run(join(project, "node_modules", ".bin", "vite"), ["build"], project);
    writeFileSync(join(evid, "build.log"), `${viteBuild.stdout}\n${viteBuild.stderr}`);
    if (viteBuild.status !== 0) {
      summary.reason = "build failed";
    } else {
      summary.build = "passed";
      run(PY, [join(ROOT, "scripts", "verify_generated.py"), "--project", project, "--port", String(port), "--evidence", evid]);
      const reportPath = join(evid, "report.json");
      const report = existsSync(reportPath) ? JSON.parse(readFileSync(reportPath, "utf8")) : { checks: [], errors: ["no report"], coverage: { passed: 0, total: 0 } };
      summary.coverage = report.coverage;
      summary.checks = report.checks;
      const byName = Object.fromEntries((report.checks ?? []).map((c) => [c.name, c.passed]));
      const required = ["page renders content", "catalogue API used (GET /api/products 2xx)", "product menu shows catalogue items", "no horizontal overflow at 375px"];
      const missing = required.filter((name) => !byName[name]);
      summary.accepted = missing.length === 0 && (report.errors ?? []).length === 0;
      summary.reason = summary.accepted ? "accepted" : `failed: ${missing.join(", ") || "browser errors"}`;
    }
  }

  writeFileSync(join(evid, "summary.json"), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify({ source, build: summary.build, accepted: summary.accepted, coverage: summary.coverage, reason: summary.reason }));
}
