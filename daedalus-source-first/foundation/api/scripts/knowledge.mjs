// Knowledge-graph tooling: migrate, seed, audit, retrieve.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, "..", "..", "..");
const KNOWLEDGE = join(ROOT, "knowledge");
const DB = "daedalus_knowledge";

function pool() {
  if (!process.env.MYSQL_CTL_PASSWORD) throw new Error("MYSQL_CTL_PASSWORD is required");
  return mysql.createPool({
    host: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 3307),
    user: "daedalus_ctl",
    password: process.env.MYSQL_CTL_PASSWORD,
    database: DB,
    multipleStatements: true,
  });
}

async function migrate() {
  const db = pool();
  try {
    await db.query(readFileSync(join(KNOWLEDGE, "schema.sql"), "utf8"));
    console.log("knowledge schema applied");
  } finally {
    await db.end();
  }
}

async function seed() {
  const records = ["records.json", "intake-records.json"].flatMap(file =>
    JSON.parse(readFileSync(join(KNOWLEDGE, file), "utf8")));
  if (new Set(records.map(record => record.id)).size !== records.length) throw Error("Duplicate knowledge id");
  const db = pool();
  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();
    for (const record of records) {
      await connection.query("DELETE FROM knowledge_nodes WHERE id = ?", [record.id]);
      await connection.query("DELETE FROM knowledge_edges WHERE src = ?", [record.id]);
      await connection.query(
        `INSERT INTO knowledge_nodes (id, kind, title, body, source, provenance, related, created_at)
         VALUES (?,?,?,?,?,?,?,?)`,
        [record.id, record.kind, record.title, record.verification ? [record.applicability, record.symptoms, record.cause, record.diagnosis, record.implementation, record.example, record.verification].join("\n") : record.body, record.source, record.provenance, JSON.stringify(record.related ?? []), Date.now()],
      );
      for (const related of record.related ?? []) {
        await connection.query("INSERT INTO knowledge_edges VALUES (?,?,?)", [record.id, "RELATED_TO", related]);
      }
    }
    await connection.commit();
    console.log(`seeded ${records.length} knowledge records into ${DB}`);
  } catch (error) {
    if (connection) await connection.rollback();
    throw error;
  } finally {
    connection?.release();
    await db.end();
  }
}

async function audit() {
  const db = pool();
  try {
    const [byProvenance] = await db.query("SELECT provenance, COUNT(*) AS n FROM knowledge_nodes GROUP BY provenance");
    const [edges] = await db.query("SELECT COUNT(*) AS n FROM knowledge_edges");
    const [ids] = await db.query("SELECT COUNT(*) AS total, COUNT(DISTINCT id) AS uniqueIds FROM knowledge_nodes");
    if (ids[0].total !== ids[0].uniqueIds) throw new Error("duplicate knowledge ids");
    console.log(
      `knowledge audit PASS: ${ids[0].total} records, ${edges[0].n} edges, ` +
        byProvenance.map((row) => `${row.provenance}=${row.n}`).join(", "),
    );
  } finally {
    await db.end();
  }
}

async function retrieve(query, limit = 5) {
  const db = pool();
  try {
    const [fulltext] = await db.query(
      `SELECT id, kind, title, provenance, MATCH(title, body) AGAINST (? IN NATURAL LANGUAGE MODE) AS score
         FROM knowledge_nodes
        WHERE MATCH(title, body) AGAINST (? IN NATURAL LANGUAGE MODE)
        ORDER BY score DESC, id ASC LIMIT ?`,
      [query, query, limit],
    );
    const selected = new Map(fulltext.map((row) => [row.id, { ...row, method: "fulltext" }]));
    // Deterministic fallback for short tokens FULLTEXT will not index (e.g. id, db, jwt).
    const tokens = query.toLowerCase().split(/[^a-z0-9]+/).filter((token) => token.length >= 2);
    for (const token of tokens) {
      if (selected.size >= limit) break;
      const [rows] = await db.query(
        `SELECT id, kind, title, provenance FROM knowledge_nodes
          WHERE title LIKE ? OR body LIKE ? ORDER BY id ASC LIMIT ?`,
        [`%${token}%`, `%${token}%`, limit],
      );
      for (const row of rows) {
        if (!selected.has(row.id) && selected.size < limit) {
          selected.set(row.id, { ...row, score: null, method: `token:${token}` });
        }
      }
    }
    return [...selected.values()];
  } finally {
    await db.end();
  }
}

const actions = {
  migrate,
  seed,
  audit,
  retrieve: async () => {
    console.log(JSON.stringify(await retrieve(process.argv[3] ?? ""), null, 2));
  },
};
const command = process.argv[2];
if (!actions[command]) {
  console.error(`Usage: node scripts/knowledge.mjs <${Object.keys(actions).join("|")}> [query]`);
  process.exit(2);
}
await actions[command]();
