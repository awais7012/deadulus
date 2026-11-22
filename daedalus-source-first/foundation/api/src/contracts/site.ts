import { z } from "zod";

export const itemFields = z
  .object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().min(1).max(5000),
    category: z.string().trim().min(1).max(80),
  })
  .strict();

export const siteSchema = z
  .object({
    name: z.string().trim().min(1).max(160),
    headline: z.string().trim().min(1).max(240),
    description: z.string().trim().min(1).max(1500),
    collection: z.string().trim().min(1).max(160),
    itemLabel: z.string().trim().min(1).max(160),
    modules: z.array(z.enum(["browse", "details", "login", "admin"])).min(1),
    items: z.array(itemFields).max(500),
  })
  .strict()
  .superRefine((site, ctx) => {
    if (!site.modules.includes("browse")) {
      ctx.addIssue({ code: "custom", message: "Include browse for the collection" });
    }
    if (new Set(site.modules).size !== site.modules.length) {
      ctx.addIssue({ code: "custom", message: "Select each module once" });
    }
    if (site.modules.includes("admin") && !site.modules.includes("login")) {
      ctx.addIssue({ code: "custom", message: "Admin requires the login module" });
    }
  });

export type Site = z.infer<typeof siteSchema>;
export type SiteItem = z.infer<typeof itemFields>;
