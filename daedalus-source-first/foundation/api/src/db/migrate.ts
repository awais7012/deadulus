import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { RowDataPacket } from "mysql2";
import type { Pool } from "./pool.js";

const migrationsDir = join(dirname(fileURLToPath(import.meta.url)), "migrations");

function statements(sqlText: string): string[] {
  return sqlText
    .split("\n")
    .filter((line) => !line.trimStart().startsWith("--"))
    .join("\n")
    .split(";")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export async function migrate(pool: Pool): Promise<string[]> {
  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();
  await pool.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       name VARCHAR(255) NOT NULL,
       applied_at BIGINT NOT NULL,
       PRIMARY KEY (name)
     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
  );
  const [rows] = await pool.query<RowDataPacket[]>("SELECT name FROM schema_migrations");
  const applied = new Set(rows.map((r) => r.name as string));
  const done: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sqlText = readFileSync(join(migrationsDir, file), "utf8");
    const connection = await pool.getConnection();
    try {
      for (const statement of statements(sqlText)) await connection.query(statement);
      await connection.query("INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)", [
        file,
        Date.now(),
      ]);
      done.push(file);
    } finally {
      connection.release();
    }
  }
  return done;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const { loadConfig } = await import("../config.js");
  const { createPool } = await import("./pool.js");
  const pool = createPool(loadConfig());
  try {
    const applied = await migrate(pool);
    process.stdout.write(
      applied.length ? `applied ${applied.length}: ${applied.join(", ")}\n` : "no pending migrations\n",
    );
  } finally {
    await pool.end();
  }
}
