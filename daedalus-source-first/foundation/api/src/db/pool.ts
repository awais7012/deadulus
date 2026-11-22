import mysql from "mysql2/promise";
import type { Config } from "../config.js";

export function createPool(config: Config) {
  return mysql.createPool({
    host: config.dbHost,
    port: config.dbPort,
    user: config.dbUser,
    password: config.dbPassword,
    database: config.dbName,
    waitForConnections: true,
    connectionLimit: 8,
    timezone: "Z",
    charset: "utf8mb4",
  });
}

export type Pool = ReturnType<typeof createPool>;
