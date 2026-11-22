import { Router } from "express";
import type { Pool, RowDataPacket } from "mysql2/promise";

interface ProductRow extends RowDataPacket {
  id: number;
  name: string;
  description: string;
  category: string;
  price_cents: number;
  currency: string;
  image_url: string | null;
}

export function catalogueRoutes(pool: Pool): Router {
  const router = Router();

  router.get("/products", async (_req, res) => {
    const [rows] = await pool.query<ProductRow[]>(
      `SELECT id, name, description, category, price_cents, currency, image_url
         FROM products ORDER BY id`,
    );
    res.json(
      rows.map((row) => ({
        id: row.id,
        name: row.name,
        description: row.description,
        category: row.category,
        price: row.price_cents / 100,
        currency: row.currency,
        image_url: row.image_url,
      })),
    );
  });

  return router;
}
