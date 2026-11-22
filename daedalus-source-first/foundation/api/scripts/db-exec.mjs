// Whitelisted, verification-only mutations for the isolated test database.
import { loadConfig } from "../dist/config.js";
import { createPool } from "../dist/db/pool.js";

const ACTIONS = {
  "truncate-products": "DELETE FROM products",
  "clear-messages": "DELETE FROM messages",
};

const name = process.argv[2];
const sql = ACTIONS[name];
if (!sql) {
  console.error(`Unknown action "${name}". Known: ${Object.keys(ACTIONS).join(", ")}`);
  process.exit(2);
}

const pool = createPool(loadConfig());
try {
  const [result] = await pool.query(sql);
  console.log(`ok ${name} (${result.affectedRows ?? 0} rows)`);
} finally {
  await pool.end();
}
