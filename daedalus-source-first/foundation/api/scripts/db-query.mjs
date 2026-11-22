// Read-only DB inspection for verification. Only whitelisted queries are allowed.
import { loadConfig } from "../dist/config.js";
import { createPool } from "../dist/db/pool.js";

const QUERIES = {
  records: "SELECT id, title, category, revision FROM records ORDER BY id",
  users: "SELECT id, email, role FROM users ORDER BY id",
  sessions: "SELECT COUNT(*) AS count FROM sessions",
  products: "SELECT id, name, category, price_cents FROM products ORDER BY id",
  messages: "SELECT id, role FROM messages ORDER BY id",
};

const name = process.argv[2];
const sql = QUERIES[name];
if (!sql) {
  console.error(`Unknown query "${name}". Known: ${Object.keys(QUERIES).join(", ")}`);
  process.exit(2);
}

const pool = createPool(loadConfig());
try {
  const [rows] = await pool.query(sql);
  process.stdout.write(JSON.stringify(rows));
} finally {
  await pool.end();
}
