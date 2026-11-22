import { Router } from "express";
import { createRecordInput, deleteRecordInput, updateRecordInput } from "../contracts/records.js";
import type { Pool } from "../db/pool.js";
import { HttpError } from "../http-error.js";
import { requireAdmin } from "../middleware.js";
import { RecordsRepository } from "../repositories/records.js";
import { RecordsService } from "../services/records.js";

function idParam(value: unknown): number {
  const id = Number(Array.isArray(value) ? value[0] : value);
  if (!Number.isInteger(id) || id <= 0) throw new HttpError(400, "Invalid record id.");
  return id;
}

export function manageRoutes(pool: Pool): Router {
  const records = new RecordsService(new RecordsRepository(pool));
  const router = Router();

  router.post("/manage", requireAdmin, async (req, res) => {
    const parsed = createRecordInput.safeParse(req.body);
    if (!parsed.success) {
      throw new HttpError(400, "Provide a title, description and category within the form limits.");
    }
    res.status(201).json(await records.create(parsed.data));
  });

  router.put("/manage/:id", requireAdmin, async (req, res) => {
    const parsed = updateRecordInput.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "Check the fields and try again.");
    res.json(await records.update(idParam(req.params.id), parsed.data));
  });

  router.delete("/manage/:id", requireAdmin, async (req, res) => {
    const parsed = deleteRecordInput.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "Missing record version.");
    await records.remove(idParam(req.params.id), parsed.data.revision);
    res.json(null);
  });

  return router;
}
