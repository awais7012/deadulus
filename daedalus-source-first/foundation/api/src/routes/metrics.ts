import { Router } from "express";
import type { Pool, RowDataPacket } from "mysql2/promise";

export function metricsRoutes(pool: Pool): Router {
  const router = Router();

  router.get("/metrics", async (_req, res) => {
    const [categories] = await pool.query<RowDataPacket[]>(
      `SELECT category, COUNT(*) AS count FROM records
        GROUP BY category ORDER BY count DESC, category ASC`,
    );
    const [totals] = await pool.query<RowDataPacket[]>(
      "SELECT COUNT(*) AS records, COUNT(DISTINCT category) AS categories FROM records",
    );
    const [products] = await pool.query<RowDataPacket[]>("SELECT COUNT(*) AS count FROM products");
    const total = totals[0] as { records: number; categories: number };
    const series = categories.map((row) => ({ label: String(row.category), value: Number(row.count) }));
    res.json({
      metrics: [
        { key: "records", label: "Records", value: Number(total.records) },
        { key: "categories", label: "Categories", value: Number(total.categories) },
        { key: "products", label: "Products", value: Number((products[0] as { count: number }).count) },
        { key: "series", label: "Chart points", value: series.length },
      ],
      series,
    });
  });

  return router;
}
