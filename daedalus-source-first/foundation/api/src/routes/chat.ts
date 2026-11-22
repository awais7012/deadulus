import { Router } from "express";
import type { Pool, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { HttpError } from "../http-error.js";

const messageInput = z.object({ text: z.string().trim().min(1).max(2000) }).strict();

interface MessageRow extends RowDataPacket {
  id: number;
  role: "user" | "assistant";
  content: string;
}

const listMessages = (pool: Pool) =>
  pool
    .query<MessageRow[]>("SELECT id, role, content FROM messages ORDER BY id")
    .then(([rows]) => rows);

export function chatRoutes(pool: Pool): Router {
  const router = Router();

  router.get("/chat", async (_req, res) => {
    res.json(await listMessages(pool));
  });

  router.post("/chat", async (req, res) => {
    const parsed = messageInput.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, "Enter a message of up to 2000 characters.");
    const now = Date.now();
    await pool.execute("INSERT INTO messages (role, content, created_at) VALUES ('user', ?, ?)", [
      parsed.data.text,
      now,
    ]);
    // Deterministic reference assistant: no model is invoked. Clearly labelled as such.
    const reply = `You said “${parsed.data.text}”. This reference assistant replies deterministically — no model was called.`;
    await pool.execute("INSERT INTO messages (role, content, created_at) VALUES ('assistant', ?, ?)", [
      reply,
      Date.now(),
    ]);
    res.status(201).json(await listMessages(pool));
  });

  return router;
}
