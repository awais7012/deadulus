import { z } from "zod";

export const createRecordInput = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().min(1).max(5000),
    category: z.string().trim().min(1).max(80),
  })
  .strict();

export const updateRecordInput = createRecordInput
  .extend({ revision: z.number().int().positive() })
  .strict();

export const deleteRecordInput = z.object({ revision: z.number().int().positive() }).strict();

export const credentialsInput = z
  .object({
    email: z.email().max(254).transform((s) => s.toLowerCase()),
    password: z.string().min(8).max(256),
  })
  .strict();

export type CreateRecordInput = z.infer<typeof createRecordInput>;
export type UpdateRecordInput = z.infer<typeof updateRecordInput>;

export interface RecordRow {
  id: number;
  title: string;
  description: string;
  category: string;
  revision: number;
  created_at: number;
  updated_at: number;
}

export interface AuthUser {
  id: number;
  email: string;
  role: "admin" | "member";
}
