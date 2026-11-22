// Idempotent test-data seeder for the Sneaker Product Hero integration.
//
// Why: the catalogue is a pottery dataset, so the shoe hero had no compatible row (it was showing a
// mug). This inserts two clearly-marked FOOTWEAR TEST ROWS so the live binding exercises a real
// product instead. It never touches the existing pottery records and never invents sizes, stock,
// ratings or orders — the schema has no columns for those, and the component keeps saying so.
//
//   node --env-file=../../.env scripts/seed-footwear-test-data.mjs            # apply
//   node --env-file=../../.env scripts/seed-footwear-test-data.mjs --status   # inspect only
import mysql from "mysql2/promise";

const MARKER = "footwear-test-data";

// Images are locally authored assets served by the web app (public/media).
const ROWS = [
  {
    code: "FW-TEST-001",
    name: "Kestrel Vapor Pace 3",
    description:
      "TEST DATA (not a real product). Sideline profile of the Vapor Pace 3 in Stone. Inserted by scripts/seed-footwear-test-data.mjs so the Sneaker Product Hero can bind a footwear row; the catalogue's pottery records are unchanged.",
    category: "Footwear",
    priceCents: 25000,
    currency: "USD",
    imageUrl: "/media/sneaker-silhouette-a.svg",
  },
  {
    code: "FW-TEST-002",
    // Named as the COLOURWAY: the hero shows the variant name as the giant word behind the shoe, and
    // the product name/copy come from the first row.
    name: "Terracotta",
    description:
      "TEST DATA (not a real product). The Kestrel Vapor Pace 3 in the Terracotta colourway: a second real row so the hero's colourway swap uses a database value. The product name and copy come from row #7.",
    category: "Footwear",
    priceCents: 26500,
    currency: "USD",
    imageUrl: "/media/sneaker-silhouette-b.svg",
  },
];

const pool = mysql.createPool({
  host: process.env.DB_HOST ?? "127.0.0.1",
  port: Number(process.env.DB_PORT ?? 3306),
  user: process.env.DB_USER ?? "root",
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME ?? "daedalus_app_ref",
  charset: "utf8mb4",
});

async function marked() {
  const [rows] = await pool.query("SELECT name FROM setup WHERE name = ?", [MARKER]);
  return rows.length > 0;
}

async function report() {
  const [rows] = await pool.query(
    "SELECT id, name, category, price_cents, currency, image_url FROM products ORDER BY id",
  );
  for (const row of rows) {
    const test = row.category === "Footwear" ? "TEST" : "    ";
    console.log(`  ${test} #${row.id}  ${row.category.padEnd(18)} ${(row.price_cents / 100).toFixed(2).padStart(8)} ${row.currency}  ${row.image_url ?? "—"}  ${row.name.slice(0, 44)}`);
  }
  console.log(`  total rows: ${rows.length} (footwear test rows: ${rows.filter((r) => r.category === "Footwear").length})`);
}

try {
  if (process.argv.includes("--status")) {
    console.log(`marker "${MARKER}" applied: ${await marked()}`);
    await report();
  } else if (process.argv.includes("--refresh")) {
    for (const row of ROWS) {
      await pool.execute(
        "UPDATE products SET name = ?, description = ?, category = ?, price_cents = ?, currency = ?, image_url = ? WHERE image_url = ?",
        [row.name, row.description, row.category, row.priceCents, row.currency, row.imageUrl, row.imageUrl],
      );
    }
    console.log(`refreshed ${ROWS.length} footwear test rows to their intended values (pottery rows untouched)`);
    await report();
  } else {
    const now = Date.now();
    const existing = (
      await pool.query("SELECT name FROM products WHERE category = 'Footwear'")
    )[0].length;
    if (existing > 0) throw new Error("Footwear rows exist without the marker; refusing to duplicate");
    for (const row of ROWS) {
      await pool.execute(
        "INSERT INTO products (name, description, category, price_cents, currency, image_url, created_at) VALUES (?,?,?,?,?,?,?)",
        [row.name, row.description, row.category, row.priceCents, row.currency, row.imageUrl, now],
      );
    }
    await pool.execute("INSERT INTO setup (name, applied_at) VALUES (?, ?)", [MARKER, now]);
    console.log(`inserted ${ROWS.length} footwear test rows (marker "${MARKER}" recorded)`);
    await report();
  }
} finally {
  await pool.end();
}
