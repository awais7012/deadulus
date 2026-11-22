import { join } from "node:path";
import express, { type Express } from "express";
import type { Config } from "./config.js";
import type { Site } from "./contracts/site.js";
import type { Pool } from "./db/pool.js";
import {
  apiHeaders,
  attachUser,
  errorHandler,
  notFoundApi,
  requireSiteRequest,
} from "./middleware.js";
import { UsersRepository } from "./repositories/users.js";
import { authRoutes } from "./routes/auth.js";
import { catalogueRoutes } from "./routes/catalogue.js";
import { chatRoutes } from "./routes/chat.js";
import { manageRoutes } from "./routes/manage.js";
import { metricsRoutes } from "./routes/metrics.js";
import { recordsRoutes } from "./routes/records.js";

export interface AppContext {
  pool: Pool;
  config: Config;
  site: Site;
  webDist?: string;
}

export function createApp({ pool, config, site, webDist }: AppContext): Express {
  const users = new UsersRepository(pool);
  const app = express();
  app.disable("x-powered-by");
  app.use("/api", apiHeaders);
  app.use("/api", express.json({ limit: "32kb" }));
  app.use("/api", attachUser(users));
  app.use("/api", requireSiteRequest);
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok" });
  });
  app.get("/api/site", (_req, res) => {
    res.json(site);
  });
  app.use("/api", recordsRoutes(pool));
  app.use("/api", authRoutes(users, config));
  app.use("/api", manageRoutes(pool));
  app.use("/api", catalogueRoutes(pool));
  app.use("/api", metricsRoutes(pool));
  app.use("/api", chatRoutes(pool));
  app.use("/api", notFoundApi);

  if (webDist) {
    app.use(express.static(webDist));
    app.use((req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api")) {
        next();
        return;
      }
      res.sendFile(join(webDist, "index.html"));
    });
  }

  app.use(errorHandler);
  return app;
}
