import { Router } from "express";
import type { Pool } from "../db/pool.js";
import { HttpError } from "../http-error.js";
import { RecordsRepository } from "../repositories/records.js";
import { RecordsService } from "../services/records.js";

function idParam(value: unknown): number {
  const id = Number(Array.isArray(value) ? value[0] : value);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "Invalid record id.");
  return id;
}

export function recordsRoutes(pool: Pool): Router {
  const records = new RecordsService(new RecordsRepository(pool));
  const router = Router();
  router.get("/records", async (_req, res) => {
    res.json(await records.list());
  });
  router.get("/records/:id", async (req, res) => {
    res.json(await records.get(idParam(req.params.id)));
  });
  return router;
}
