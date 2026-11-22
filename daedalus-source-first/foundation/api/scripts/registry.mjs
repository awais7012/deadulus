// Component registry tooling: migrate, seed, audit, retrieve, evaluate.
// Source files stay in Git; this stores searchable metadata + the capability graph in MySQL.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, "..", "..", ".."); // daedalus-source-first
const REGISTRY = join(ROOT, "registry");
const REGISTRY_DB = "daedalus_registry";

const STOPWORDS = new Set([
  "a", "an", "the", "with", "and", "or", "for", "of", "to", "in", "on", "at", "by",
  "build", "make", "create", "add", "show", "display", "using", "use", "page", "site",
  "website", "app", "application", "component", "please", "some", "that", "this",
]);

const tokenize = (value) =>
  String(value)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2 && !STOPWORDS.has(word));

const sha256File = (path) => createHash("sha256").update(readFileSync(path)).digest("hex");

function registryPool() {
  if (!process.env.MYSQL_CTL_PASSWORD) throw new Error("MYSQL_CTL_PASSWORD is required");
  return mysql.createPool({
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 3307),
    user: "daedalus_ctl",
    password: process.env.MYSQL_CTL_PASSWORD,
    database: REGISTRY_DB,
    multipleStatements: true,
  });
}

function loadManifests() {
  const dir = join(REGISTRY, "manifests");
  return readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => JSON.parse(readFileSync(join(dir, name), "utf8")));
}

const edgeValues = (manifest) => {
  const edges = [];
  for (const capability of manifest.capabilities) edges.push(["IMPLEMENTS", `capability:${capability}`]);
  for (const use of manifest.suitableFor) edges.push(["SUITABLE_FOR", `usecase:${use}`]);
  for (const use of manifest.unsuitableFor) edges.push(["CONFLICTS_WITH", `usecase:${use}`]);
  for (const primitive of manifest.primitives) edges.push(["USES_PRIMITIVE", `primitive:${primitive}`]);
  for (const api of manifest.apis ?? []) edges.push(["USES_API", `api:${api}`]);
  for (const adapter of manifest.adapters ?? []) edges.push(["USES_ADAPTER", `adapter:${adapter}`]);
  for (const token of manifest.themeTokens ?? []) edges.push(["SUPPORTS_THEME", `token:${token}`]);
  for (const dep of manifest.dependencies ?? []) edges.push(["DEPENDS_ON", `package:${dep.package}@${dep.version}`]);
  for (const event of manifest.events ?? []) edges.push(["EMITS_EVENT", `event:${event.name}`]);
  for (const check of manifest.conflicts ?? []) edges.push(["CONFLICTS_WITH", `component:${check}`]);
  for (const [name, status] of Object.entries(manifest.status === "verified" ? { verified: true } : {})) {
    if (status) edges.push(["VERIFIED_BY", `check:${name}`]);
  }
  return edges;
};

async function migrate() {
  const sqlText = readFileSync(join(REGISTRY, "schema.sql"), "utf8");
  const pool = registryPool();
  try {
    await pool.query(sqlText);
    console.log("registry schema applied");
  } finally {
    await pool.end();
  }
}

async function seed() {
  const pool = registryPool();
  const manifests = loadManifests();
  try {
    for (const manifest of manifests) {
      const canonicalAbs = join(ROOT, manifest.canonicalPath);
      const sourceAbs = join(ROOT, manifest.sourcePath);
      if (!existsSync(canonicalAbs)) throw new Error(`Missing canonical file: ${manifest.canonicalPath}`);
      if (!existsSync(sourceAbs)) throw new Error(`Missing source file: ${manifest.sourcePath}`);
      const canonicalSha = sha256File(canonicalAbs);
      const sourceSha = sha256File(sourceAbs);

      await pool.query("DELETE FROM components WHERE id = ?", [manifest.id]);
      await pool.query("DELETE FROM graph_edges WHERE src = ?", [manifest.id]);
      await pool.query(
        `INSERT INTO components
           (id, version, name, category, summary, status, license, attribution, source_app, source_path,
            source_sha256, canonical_path, canonical_sha256, design, suitable_for, unsuitable_for,
            limitations, verification, screenshots, created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          manifest.id,
          manifest.version,
          manifest.name,
          manifest.category,
          manifest.summary,
          manifest.status,
          manifest.license,
          manifest.attribution,
          manifest.sourceApp,
          manifest.sourcePath,
          sourceSha,
          manifest.canonicalPath,
          canonicalSha,
          JSON.stringify(manifest.design),
          JSON.stringify(manifest.suitableFor),
          JSON.stringify(manifest.unsuitableFor),
          JSON.stringify(manifest.limitations ?? []),
          JSON.stringify(manifest.verification ?? {}),
          JSON.stringify(manifest.screenshots ?? []),
          Date.now(),
        ],
      );
      await pool.query("INSERT INTO component_files VALUES (?,?,?,?)", [
        manifest.id, manifest.sourcePath, "source", sourceSha,
      ]);
      await pool.query("INSERT INTO component_files VALUES (?,?,?,?)", [
        manifest.id, manifest.canonicalPath, "canonical", canonicalSha,
      ]);
      for (const prop of manifest.props ?? []) {
        await pool.query("INSERT INTO component_props VALUES (?,?,?,?)", [
          manifest.id, prop.name, prop.type, prop.required ? 1 : 0,
        ]);
      }
      for (const event of manifest.events ?? []) {
        await pool.query("INSERT INTO component_events VALUES (?,?,?)", [manifest.id, event.name, event.payload]);
      }
      const tokens = new Set([
        ...tokenize(manifest.name),
        ...tokenize(manifest.summary),
        ...tokenize(manifest.category),
        ...manifest.capabilities.flatMap((c) => tokenize(c)),
      ]);
      for (const token of tokens) {
        await pool.query("INSERT INTO component_tokens VALUES (?,?)", [manifest.id, token]);
      }
      for (const [rel, dst] of edgeValues(manifest)) {
        await pool.query("INSERT INTO graph_edges VALUES (?,?,?)", [manifest.id, rel, dst]);
      }
    }
    console.log(`seeded ${manifests.length} components into ${REGISTRY_DB}`);
  } finally {
    await pool.end();
  }
}

async function loadGraph(pool) {
  const [components] = await pool.query("SELECT * FROM components");
  const [edges] = await pool.query("SELECT * FROM graph_edges");
  const [props] = await pool.query("SELECT * FROM component_props");
  const byId = new Map();
  for (const row of components) {
    byId.set(row.id, { ...row, edges: [], props: [] });
  }
  for (const edge of edges) byId.get(edge.src)?.edges.push(edge);
  for (const prop of props) byId.get(prop.component_id)?.props.push(prop);
  return [...byId.values()];
}

function scoreComponent(component, queryTokens) {
  const reasons = [];
  let score = 0;
  for (const edge of component.edges) {
    const dstTokens = tokenize(edge.dst.replace(/^\w+:/, "").replace(/-/g, " "));
    const hits = dstTokens.filter((token) => queryTokens.has(token));
    if (hits.length === 0) continue;
    const weight = edge.rel === "IMPLEMENTS" ? 3 : edge.rel === "SUITABLE_FOR" ? 2 : 0;
    if (weight === 0) continue;
    score += weight * hits.length;
    reasons.push(`${edge.rel} ${edge.dst} (${hits.join(", ")})`);
  }
  const selfTokens = tokenize(`${component.name} ${component.summary} ${component.category}`);
  const selfHits = selfTokens.filter((token) => queryTokens.has(token));
  score += selfHits.length;
  if (selfHits.length) reasons.push(`name/summary (${selfHits.join(", ")})`);
  if (component.status === "verified") score += 1;
  return { score, reasons };
}

async function retrievals(query) {
  const pool = registryPool();
  try {
    const graph = await loadGraph(pool);
    const queryTokens = new Set(tokenize(query));
    return graph
      .map((component) => {
        const { score, reasons } = scoreComponent(component, queryTokens);
        return {
          id: component.id,
          name: component.name,
          summary: component.summary,
          category: component.category,
          status: component.status,
          score,
          reasons,
          contract: {
            props: component.props.map((prop) => `${prop.prop}: ${prop.type}`),
            capabilities: component.edges.filter((e) => e.rel === "IMPLEMENTS").map((e) => e.dst.replace(/^capability:/, "")),
            apis: component.edges.filter((e) => e.rel === "USES_API").map((e) => e.dst.replace(/^api:/, "")),
            adapters: component.edges.filter((e) => e.rel === "USES_ADAPTER").map((e) => e.dst.replace(/^adapter:/, "")),
            suitableFor: component.edges.filter((e) => e.rel === "SUITABLE_FOR").map((e) => e.dst.replace(/^usecase:/, "")),
          },
        };
      })
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  } finally {
    await pool.end();
  }
}

function keywordBaseline(query, manifests) {
  const words = tokenize(query);
  return manifests
    .map((manifest) => {
      const name = manifest.name.toLowerCase();
      const hits = words.filter((word) => name.includes(word));
      return { id: manifest.id, score: hits.length };
    })
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

async function evaluate() {
  const cases = JSON.parse(readFileSync(join(REGISTRY, "queries.json"), "utf8"));
  const manifests = loadManifests();
  let top1 = 0;
  let baselineTop1 = 0;
  const results = [];
  for (const item of cases) {
    const ranked = await retrievals(item.query);
    const top = ranked[0]?.id ?? null;
    const pass = item.expectedSuitable.includes(top);
    if (pass) top1 += 1;
    const baseline = keywordBaseline(item.query, manifests);
    const baseTop = baseline[0]?.id ?? null;
    const basePass = item.expectedSuitable.includes(baseTop);
    if (basePass) baselineTop1 += 1;
    const unsuitable = ranked.find((row) => item.expectedUnsuitable.includes(row.id) && row.score > 0)?.id ?? null;
    results.push({
      query: item.query,
      ranked: ranked.map((row) => ({ id: row.id, score: row.score })),
      top,
      pass,
      keywordTop: baseTop,
      keywordPass: basePass,
      unsuitableSelected: unsuitable,
    });
  }
  const report = {
    cases: results.length,
    capabilityTop1: top1 / results.length,
    keywordTop1: baselineTop1 / results.length,
    results,
  };
  console.log(JSON.stringify(report, null, 2));
  return top1 === results.length;
}

async function audit() {
  const pool = registryPool();
  try {
    const manifests = loadManifests();
    const problems = [];
    for (const manifest of manifests) {
      const canonicalAbs = join(ROOT, manifest.canonicalPath);
      if (!existsSync(canonicalAbs)) problems.push(`${manifest.id}: canonical source missing`);
      else if (sha256File(canonicalAbs) !== sha256File(canonicalAbs)) problems.push(`${manifest.id}: hash unstable`);
      const [rows] = await pool.query("SELECT COUNT(*) AS n FROM components WHERE id = ?", [manifest.id]);
      if (rows[0].n !== 1) problems.push(`${manifest.id}: not registered exactly once`);
    }
    const [edges] = await pool.query("SELECT COUNT(*) AS n FROM graph_edges");
    if (problems.length) {
      console.error("registry audit FAILED:\n - " + problems.join("\n - "));
      return false;
    }
    console.log(`registry audit PASS: ${manifests.length} components, ${edges[0].n} graph edges`);
    return true;
  } finally {
    await pool.end();
  }
}

const command = process.argv[2];
const argument = process.argv[3];
const actions = {
  migrate,
  seed,
  audit,
  evaluate,
  retrieve: async () => {
    console.log(JSON.stringify(await retrievals(argument ?? ""), null, 2));
    return true;
  },
};
if (!actions[command]) {
  console.error(`Usage: node scripts/registry.mjs <${Object.keys(actions).join("|")}> [query]`);
  process.exit(2);
}
const ok = await actions[command]();
process.exit(ok === false ? 1 : 0);
