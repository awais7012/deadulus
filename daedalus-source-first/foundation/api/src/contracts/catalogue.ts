import { z } from "zod";

export const catalogueItemSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    description: z.string().trim().min(1).max(2000),
    category: z.string().trim().min(1).max(80),
    price: z.number().nonnegative().max(1_000_000),
    currency: z.string().length(3).default("USD"),
    image_url: z.string().max(500).nullable().default(null),
  })
  .strict();

export const catalogueSchema = z.array(catalogueItemSchema).min(1).max(500);

export type CatalogueItem = z.infer<typeof catalogueItemSchema>;
