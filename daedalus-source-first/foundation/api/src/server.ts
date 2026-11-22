import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";
import { loadConfig } from "./config.js";
import { catalogueSchema } from "./contracts/catalogue.js";
import { siteSchema } from "./contracts/site.js";
import { migrate } from "./db/migrate.js";
import { createPool } from "./db/pool.js";
import { seedCatalogue, seedSite } from "./db/seed.js";
import { UsersRepository } from "./repositories/users.js";
import { hashPassword } from "./security.js";

const here = dirname(fileURLToPath(import.meta.url));
const config = loadConfig();
const site = siteSchema.parse(JSON.parse(readFileSync(join(here, "..", "site.json"), "utf8")));
const catalogue = catalogueSchema.parse(
  JSON.parse(readFileSync(join(here, "..", "catalogue.json"), "utf8")),
);

const pool = createPool(config);
const applied = await migrate(pool);
if (applied.length) console.log(`migrations applied: ${applied.join(", ")}`);
const seeded = await seedSite(pool, site);
if (seeded) console.log(`seeded ${seeded} records`);
const catalogueSeeded = await seedCatalogue(pool, catalogue);
if (catalogueSeeded) console.log(`seeded ${catalogueSeeded} products`);
await new UsersRepository(pool).ensureAdmin(config.adminEmail, hashPassword(config.adminPassword));

const webDist = process.env.WEB_DIST;
const app = createApp({ pool, config, site, ...(webDist ? { webDist } : {}) });
const server = app.listen(config.apiPort, "127.0.0.1", () => {
  console.log(`API listening on http://127.0.0.1:${config.apiPort}`);
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    server.close(() => {
      void pool.end().then(() => process.exit(0));
    });
  });
}
