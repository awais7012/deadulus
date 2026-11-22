// Component registry tooling: migrate, seed, audit, retrieve, evaluate.
// Source files stay in Git; this stores searchable metadata + the capability graph in MySQL.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { intakeManifests, withFoundationContract } from "./intake-catalogue.mjs";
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
  const legacy = readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => JSON.parse(readFileSync(join(dir, name), "utf8")));
  return [...legacy.map(m => withFoundationContract(ROOT, m)), ...intakeManifests(ROOT)];
}

/** Events may be declared as a bare callback name or as { name, payload }. */
function eventName(event) {
  const name = typeof event === "string" ? event : event?.name;
  if (typeof name !== "string" || !name) throw Error("Malformed event entry: " + JSON.stringify(event));
  return name;
}

/** Payload for the component_events row: the declared one, else the matching prop's TypeScript type. */
function eventPayload(event, manifest) {
  if (typeof event !== "string") return String(event?.payload ?? "");
  const prop = (manifest.props ?? []).find((entry) => entry.name === event);
  return (prop ? prop.type : "").slice(0, 200);
}

const edgeValues = (manifest) => {
  const edges = [];
  for (const capability of manifest.capabilities) edges.push(["IMPLEMENTS", `capability:${capability}`]);
  for (const use of manifest.suitableFor) edges.push(["SUITABLE_FOR", `usecase:${use}`]);
  for (const use of manifest.unsuitableFor) edges.push(["CONFLICTS_WITH", `usecase:${use}`]);
  for (const primitive of manifest.primitives) edges.push(["USES_PRIMITIVE", `primitive:${primitive}`]);
  for (const api of manifest.apis ?? []) edges.push(["USES_API", `api:${api}`]);
  for (const adapter of manifest.adapters ?? []) edges.push(["USES_ADAPTER", `adapter:${adapter}`]);
  if (manifest.recipe) edges.push(["INTEGRATED_BY", manifest.recipe]);
  if (manifest.contract) edges.push(["HAS_CONTRACT", manifest.contract]);
  if (manifest.verification?.visualReport) edges.push(["TESTED_BY", manifest.verification.visualReport.path]);
  for (const token of manifest.themeTokens ?? []) edges.push(["SUPPORTS_THEME", `token:${token}`]);
  for (const dep of manifest.dependencies ?? []) edges.push(["DEPENDS_ON", `package:${dep.package}@${dep.version}`]);
  for (const event of manifest.events ?? []) edges.push(["EMITS_EVENT", `event:${eventName(event)}`]);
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
    const [columns] = await pool.execute(
      "SELECT DATA_TYPE AS kind FROM information_schema.columns WHERE table_schema = ? AND table_name = 'component_props' AND column_name = 'type'",
      [REGISTRY_DB],
    );
    if (columns[0]?.kind === "varchar") await pool.query("ALTER TABLE component_props MODIFY COLUMN type TEXT NOT NULL");
    // Provenance strings (hashes, source notes) legitimately exceed 300 chars; keep them intact.
    const [attribution] = await pool.execute(
      "SELECT DATA_TYPE AS kind FROM information_schema.columns WHERE table_schema = ? AND table_name = 'components' AND column_name = 'attribution'",
      [REGISTRY_DB],
    );
    if (attribution[0]?.kind === "varchar") await pool.query("ALTER TABLE components MODIFY COLUMN attribution TEXT NOT NULL");
    // A long summary must not be truncated: the registry rejects an insert with ER_DATA_TOO_LONG otherwise.
    const [summary] = await pool.execute(
      "SELECT DATA_TYPE AS kind FROM information_schema.columns WHERE table_schema = ? AND table_name = 'components' AND column_name = 'summary'",
      [REGISTRY_DB],
    );
    if (summary[0]?.kind === "varchar") await pool.query("ALTER TABLE components MODIFY COLUMN summary TEXT NOT NULL");
    console.log("registry schema applied");
  } finally {
    await pool.end();
  }
}

async function seed() {
  const all = loadManifests();
  const manifests = argument ? all.filter(m => m.id === argument) : all;
  if (!manifests.length) throw Error("Unknown component: " + argument);
  const pool = registryPool();
  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    for (const manifest of manifests) {
      const canonicalAbs = join(ROOT, manifest.canonicalPath);
      const sourceAbs = join(ROOT, manifest.sourcePath);
      if (!existsSync(canonicalAbs)) throw new Error(`Missing canonical file: ${manifest.canonicalPath}`);
      if (!existsSync(sourceAbs)) throw new Error(`Missing source file: ${manifest.sourcePath}`);
      const canonicalSha = sha256File(canonicalAbs);
      const sourceSha = sha256File(sourceAbs);

      await connection.query("DELETE FROM components WHERE id = ?", [manifest.id]);
      await connection.query("DELETE FROM graph_edges WHERE src = ?", [manifest.id]);
      await connection.query(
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
      const files = manifest.files ?? [
        {path:manifest.sourcePath, role:"source", sha256:sourceSha},
        {path:manifest.canonicalPath, role:"canonical", sha256:canonicalSha},
      ];
      for (const file of files) {
        if (sha256File(join(ROOT, file.path)) !== file.sha256) throw Error("File hash mismatch: " + file.path);
        await connection.query("INSERT INTO component_files VALUES (?,?,?,?)", [manifest.id, file.path, file.role, file.sha256]);
      }
      for (const prop of manifest.props ?? []) {
        await connection.query("INSERT INTO component_props VALUES (?,?,?,?)", [
          manifest.id, prop.name, prop.type, prop.required ? 1 : 0,
        ]);
      }
      for (const event of manifest.events ?? []) {
        await connection.query("INSERT INTO component_events VALUES (?,?,?)", [
          manifest.id, eventName(event), eventPayload(event, manifest),
        ]);
      }
      const tokens = new Set([
        ...tokenize(manifest.name),
        ...tokenize(manifest.summary),
        ...tokenize(manifest.category),
        ...manifest.capabilities.flatMap((c) => tokenize(c)),
      ]);
      for (const token of tokens) {
        await connection.query("INSERT INTO component_tokens VALUES (?,?)", [manifest.id, token]);
      }
      for (const [rel, dst] of edgeValues(manifest)) {
        await connection.query("INSERT INTO graph_edges VALUES (?,?,?)", [manifest.id, rel, dst]);
      }
    }
    await connection.commit();
    console.log(`seeded ${manifests.length} components into ${REGISTRY_DB}`);
  } catch (error) {
    if (connection) await connection.rollback();
    throw error;
  } finally {
    connection?.release();
    await pool.end();
  }
}

async function loadGraph(pool, query) {
  const [components] = await pool.execute(
    "SELECT c.*, MATCH(name, summary, category) AGAINST (? IN NATURAL LANGUAGE MODE) AS text_score FROM components c WHERE status = 'verified'",
    [query],
  );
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
  if (component.text_score > 0) {
    score += Number(component.text_score);
    reasons.push("MySQL full-text match");
  }
  return { score, reasons };
}

async function retrievals(query) {
  const pool = registryPool();
  try {
    const graph = await loadGraph(pool, query);
    const queryTokens = new Set(tokenize(query));
    const indexed = new Map(graph.map(c => [c.id, c]));
    let active;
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
            props: component.props.map((prop) => `${prop.prop}${prop.required ? "" : "?"}: ${prop.type}`),
            capabilities: component.edges.filter((e) => e.rel === "IMPLEMENTS").map((e) => e.dst.replace(/^capability:/, "")),
            apis: component.edges.filter((e) => e.rel === "USES_API").map((e) => e.dst.replace(/^api:/, "")),
            adapters: component.edges.filter((e) => e.rel === "USES_ADAPTER").map((e) => e.dst.replace(/^adapter:/, "")),
            suitableFor: component.edges.filter((e) => e.rel === "SUITABLE_FOR").map((e) => e.dst.replace(/^usecase:/, "")),
          },
        };
      })
      .filter((row) => row.score > 0)
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
      .map(row => {
        const details = indexed.get(row.id).verification;
        const info = typeof details === "string" ? JSON.parse(details) : details;
        active ??= new Map(loadManifests().map(entry => [entry.id, entry]));
        const manifest = active.get(row.id);
        if (manifest?.contract) {
          // Registry drift is reported, never fatal: a stale index row used to abort retrieval for
          // the whole query, which is part of why the M1/M2 drivers hard-coded the selection.
          const currentSha = sha256File(join(ROOT, manifest.canonicalPath));
          if (manifest.verification.releaseSha256 !== info?.releaseSha256 ||
              currentSha !== indexed.get(row.id).canonical_sha256) {
            row.registryDrift = {
              indexed_canonical_sha256: indexed.get(row.id).canonical_sha256,
              current_canonical_sha256: currentSha,
              hint: `re-seed: node scripts/registry.mjs seed ${row.id}`,
            };
          }
          const exact = JSON.parse(readFileSync(join(ROOT, manifest.contract), "utf8"));
          const example = manifest.example ?? join(dirname(manifest.contract), "example.tsx");
          row.contract = {...row.contract, symbol:exact.symbol, importPath:exact.importPath, signatures:exact.signatures,
            props:exact.signatures[0].props.map(p => `${p.name}${p.required ? "" : "?"}: ${p.type}`), declarations:exact.declarations, example:readFileSync(join(ROOT, example), "utf8"),
            recipe:manifest.recipe, permittedUse:manifest.permittedUse ?? manifest.license};
        }
        return row;
      });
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
      const [rows] = await pool.execute("SELECT canonical_path, canonical_sha256, source_path, source_sha256 FROM components WHERE id = ?", [manifest.id]);
      if (rows.length !== 1) {
        problems.push(`${manifest.id}: missing registry row`);
        continue;
      }
      const row = rows[0];
      for (const [file, sha] of [[manifest.canonicalPath,row.canonical_sha256],[manifest.sourcePath,row.source_sha256]]) {
        if (!existsSync(join(ROOT,file)) || sha256File(join(ROOT,file)) !== sha) problems.push("Hash mismatch: " + file);
      }
      const [files] = await pool.execute("SELECT rel_path, role, sha256 FROM component_files WHERE component_id = ?", [manifest.id]);
      const expected = manifest.files ?? [{role:"source", path:manifest.sourcePath}, {role:"canonical", path:manifest.canonicalPath}];
      if (files.length !== expected.length || expected.some(file => !files.some(r => r.rel_path === file.path && r.role === file.role))) {
        problems.push("File inventory mismatch: " + manifest.id);
      }
      for (const file of files) {
        if (!existsSync(join(ROOT,file.rel_path)) || sha256File(join(ROOT,file.rel_path)) !== file.sha256) problems.push("File hash mismatch: " + file.rel_path);
      }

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
  catalogue: async () => {
    console.log(JSON.stringify(loadManifests().filter(m => !argument || m.id === argument), null, 2));
  },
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
// Never process.exit() straight after a large console.log: on a pipe the write is asynchronous and
// process.exit truncates it (retrieval output with contracts was cut at ~64 KB). Use exitCode instead.
if (ok === false) process.exitCode = 1;
