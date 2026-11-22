import type { RowDataPacket } from "mysql2";
import type { CatalogueItem } from "../contracts/catalogue.js";
import type { Site } from "../contracts/site.js";
import { RecordsRepository } from "../repositories/records.js";
import type { Pool } from "./pool.js";

async function marked(pool: Pool, name: string): Promise<boolean> {
  const [rows] = await pool.query<RowDataPacket[]>("SELECT name FROM setup WHERE name = ?", [name]);
  return rows.length > 0;
}

async function mark(pool: Pool, name: string): Promise<void> {
  await pool.execute("INSERT INTO setup (name, applied_at) VALUES (?, ?)", [name, Date.now()]);
}

export async function seedSite(pool: Pool, site: Site): Promise<number> {
  if (await marked(pool, "seed")) return 0;
  const created = await new RecordsRepository(pool).seed(site.items);
  await mark(pool, "seed");
  return created;
}

export async function seedCatalogue(pool: Pool, items: CatalogueItem[]): Promise<number> {
  if (await marked(pool, "catalogue")) return 0;
  if (items.length) {
    const now = Date.now();
    const values = items.map((item) => [
      item.name,
      item.description,
      item.category,
      Math.round(item.price * 100),
      item.currency,
      item.image_url,
      now,
    ]);
    await pool.query(
      `INSERT INTO products (name, description, category, price_cents, currency, image_url, created_at)
       VALUES ?`,
      [values],
    );
  }
  await mark(pool, "catalogue");
  return items.length;
}
