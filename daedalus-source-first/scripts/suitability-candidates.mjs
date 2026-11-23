// Daedalus pre-planner candidate wrapper around the source-backed suitability gate.
//
// Read-only with respect to the corpus, the registry and the gate: it spawns the gate as a subprocess,
// parses its JSON, adds hard path exclusions the gate's regex heuristics can miss, resolves each
// accepted candidate's real dependency closure, and emits one structured candidate set for the
// manager/planner. No component id and no request domain is hardcoded.
//
//   node scripts/suitability-candidates.mjs --query "..." --capability product-card --domain commerce \
//        [--limit 8] [--gate /path/to/suitability_gate.py] [--index /path/to/components.jsonl] [--out file.json]
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const argv = process.argv.slice(2);
const opt = (name, fallback) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : fallback; };

const QUERY = opt("--query");
const CAPABILITY = opt("--capability");
const DOMAIN = opt("--domain", "commerce");
const LIMIT = opt("--limit", "8");
if (!QUERY || !CAPABILITY) {
  console.error('usage: node scripts/suitability-candidates.mjs --query "..." --capability <hero|product-card|...> [--domain commerce] [--out file]');
  process.exit(2);
}
const GATE = opt("--gate", process.env.DAEDALUS_GATE ?? join(process.env.HOME ?? "", "coding/fyp-research/daedalus_build_now/tools/suitability_gate.py"));
const INDEX = opt("--index", join(process.env.HOME ?? "", "coding/fyp-research/comp/daedalus-ui-corpus/index/components.jsonl"));
const OUT = opt("--out", join(ROOT, "evidence/ember-oak/candidates", `${CAPABILITY}.json`));

/** Paths that are never installable candidates regardless of how well their text matches. */
const PATH_EXCLUSIONS = [
  { pattern: /(^|\/)(__tests__|tests?|e2e)(\/|$)/i, reason: "test directory" },
  { pattern: /\.(test|spec)\.[cm]?[jt]sx?$/i, reason: "test file" },
  { pattern: /(^|\/)(stories|\.storybook)(\/|$)/i, reason: "storybook story" },
  { pattern: /\.mdx?$/i, reason: "documentation file" },
  { pattern: /(^|\/)apps\/docs(\/|$)/i, reason: "library documentation app" },
  { pattern: /(^|\/)(docs?|documentation)(\/|$)/i, reason: "documentation directory" },
  { pattern: /(^|\/)(examples?|demo|playground)(\/|$)/i, reason: "demo/example path (not a component entrypoint)" },
];

if (!existsSync(GATE)) { console.error(`gate not found: ${GATE}\npass --gate <path> or set DAEDALUS_GATE`); process.exit(2); }
if (!existsSync(INDEX)) { console.error(`corpus index not found: ${INDEX}\npass --index <path>`); process.exit(2); }

const temp = mkdtempSync(join(tmpdir(), "gate-"));
const gateOut = join(temp, "gate.json");
const run = spawnSync("python3", [GATE, "--index", INDEX, "--query", QUERY, "--domain", DOMAIN, "--capability", CAPABILITY, "--limit", String(LIMIT), "--output", gateOut], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
if (run.status !== 0) {
  console.error(`gate failed (${run.status}): ${(run.stderr || run.stdout || "").slice(0, 600)}`);
  process.exit(1);
}
const gate = JSON.parse(readFileSync(gateOut, "utf8"));
const keep = [];
const dropped = [];
for (const candidate of gate.results ?? []) {
  const excluded = PATH_EXCLUSIONS.find((rule) => rule.pattern.test(candidate.relative_path ?? candidate.source_path ?? ""));
  if (excluded) dropped.push({ id: candidate.id, path: candidate.relative_path, reason: `wrapper exclusion: ${excluded.reason}`, gate_score: candidate.score });
  else if (!candidate.source_sha256) dropped.push({ id: candidate.id, path: candidate.relative_path, reason: "no source hash", gate_score: candidate.score });
  else keep.push(candidate);
}

function closureOf(sourcePath) {
  const res = spawnSync("node", [join(ROOT, "scripts/corpus-closure.mjs"), sourcePath, "--files"], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
  if (res.status !== 0) return { error: (res.stderr || res.stdout || "").slice(0, 300) };
  try {
    const [c] = JSON.parse(res.stdout);
    return { files: c.closure_files, kinds: c.kinds, external: c.external.map((d) => `${d.name}@${d.version ?? "UNPINNED"}`), unpinned: c.unpinnedExternal, assets: c.assetsReferenced, frameworkBlockers: c.frameworkBlockers, unresolved: c.unresolvedImports, licenseFile: c.licenseFile };
  } catch (error) { return { error: `closure parse: ${error.message}` }; }
}

const candidates = keep.map((candidate) => ({
  id: candidate.id,
  provider: candidate.provider,
  role: candidate.observed_index_kind,
  source_path: candidate.source_path,
  source_sha256: candidate.source_sha256,
  gate_score: candidate.score,
  gate_evidence: candidate.evidence_patterns,
  exports_observed: candidate.exports_observed,
  domain_assessment: candidate.domain_assessment,
  usage_permission: candidate.usage_permission,
  license_recorded: candidate.license_recorded,
  runtime_verified: false,
  installation_verified: false,
  closure: closureOf(candidate.source_path),
  telemetry: {
    requested_capability: CAPABILITY, requested_domain: DOMAIN,
    gate_decision: "ACCEPT_CANDIDATE_FOR_VERIFICATION", wrapper_accepted: true,
    rejection_reason: null, model_selection_decision: null, final_site_region: null,
  },
}));

const report = {
  request: { query: QUERY, capability: CAPABILITY, domain: DOMAIN },
  gate: { status: gate.status, reviewed: gate.reviewed, rejection_counts: gate.rejection_counts, warning: gate.warning, path: GATE, index: INDEX },
  wrapper: { exclusions: PATH_EXCLUSIONS.map((rule) => String(rule.pattern)), dropped: dropped.length },
  candidates,
  rejected: [
    ...(gate.results ?? []).filter((candidate) => !keep.includes(candidate)).map((candidate) => ({ id: candidate.id, provider: candidate.provider, path: candidate.relative_path, sha256: candidate.source_sha256, reason: "wrapper path exclusion or missing hash" })),
    ...dropped,
  ],
  rejected_summary: gate.rejection_counts,
  guarantees: {
    noNetwork: true, noModelCall: true, corpusReadOnly: true,
    notVerified: "Accepted candidates are source-evidenced only; installation requires closure, licence, asset and browser verification.",
  },
  telemetry_contract: ["requested capability", "rejection reason", "source hash", "exports", "source evidence", "model selection decision", "accepted/rejected", "final site region"],
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(report, null, 1) + "\n");

const head = candidates.slice(0, 5).map((c) => `  ${String(c.gate_score).padStart(3)} ${c.provider.padEnd(14)} ${c.source_path.split("/sources/")[1]?.slice(0, 66) ?? c.source_path}`);
console.log(JSON.stringify({
  capability: CAPABILITY, gate_status: gate.status, reviewed: gate.reviewed,
  accepted_after_wrapper: candidates.length, dropped_by_wrapper: dropped.length,
  rejection_counts: gate.rejection_counts, out: OUT,
}, null, 1));
if (head.length) console.log("accepted:\n" + head.join("\n"));
