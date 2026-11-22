import { z } from "zod";

const envSchema = z.object({
  DB_HOST: z.string().min(1),
  DB_PORT: z.coerce.number().int().positive(),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  DB_NAME: z.string().regex(/^daedalus_app_[a-z0-9_]+$/, "must be an isolated app database"),
  ADMIN_EMAIL: z.email(),
  ADMIN_PASSWORD: z.string().min(8),
  API_PORT: z.coerce.number().int().positive().default(4310),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
});

export interface Config {
  dbHost: string;
  dbPort: number;
  dbUser: string;
  dbPassword: string;
  dbName: string;
  adminEmail: string;
  adminPassword: string;
  apiPort: number;
  secureCookies: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment: ${issues}`);
  }
  const e = parsed.data;
  return {
    dbHost: e.DB_HOST,
    dbPort: e.DB_PORT,
    dbUser: e.DB_USER,
    dbPassword: e.DB_PASSWORD,
    dbName: e.DB_NAME,
    adminEmail: e.ADMIN_EMAIL,
    adminPassword: e.ADMIN_PASSWORD,
    apiPort: e.API_PORT,
    secureCookies: e.NODE_ENV === "production",
  };
}
