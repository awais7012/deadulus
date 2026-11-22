// Drop the reference-app tables so the next server start migrates and seeds fresh.
import { loadConfig } from "../dist/config.js";
import { createPool } from "../dist/db/pool.js";

const pool = createPool(loadConfig());
try {
  await pool.query("SET FOREIGN_KEY_CHECKS = 0");
  for (const table of ["records", "users", "sessions", "setup", "schema_migrations", "products", "messages"]) {
    await pool.query(`DROP TABLE IF EXISTS ${table}`);
  }
  await pool.query("SET FOREIGN_KEY_CHECKS = 1");
  console.log(`reset ${loadConfig().dbName}`);
} finally {
  await pool.end();
}
