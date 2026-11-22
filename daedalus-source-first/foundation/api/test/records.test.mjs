import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

import { createApp } from "../dist/app.js";
import { loadConfig } from "../dist/config.js";
import { siteSchema } from "../dist/contracts/site.js";
import { migrate } from "../dist/db/migrate.js";
import { createPool } from "../dist/db/pool.js";
import { seedSite } from "../dist/db/seed.js";
import { hashPassword } from "../dist/security.js";
import { UsersRepository } from "../dist/repositories/users.js";

const here = dirname(fileURLToPath(import.meta.url));
const site = siteSchema.parse(JSON.parse(readFileSync(join(here, "..", "site.json"), "utf8")));

const base = loadConfig();
const TEST_DB = "daedalus_app_test";
const config = { ...base, dbName: TEST_DB, adminEmail: "test-admin@example.test", adminPassword: "test-admin-password" };
const SITE_HEADER = { "x-site-request": "1" };

const pool = createPool(config);
let server;
let origin;

async function api(method, path, { body, cookie, headers = {} } = {}) {
  const res = await fetch(origin + path, {
    method,
    redirect: "manual",
    headers: {
      ...(body ? { "content-type": "application/json" } : {}),
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const setCookies = res.headers.getSetCookie?.() ?? [];
  const sid = setCookies.find((c) => c.startsWith("sid="))?.split(";")[0] ?? cookie;
  let json = null;
  try {
    json = await res.json();
  } catch {}
  return { status: res.status, json, cookie: sid };
}

before(async () => {
  await pool.query("SET FOREIGN_KEY_CHECKS = 0");
  for (const table of ["records", "users", "sessions", "setup", "schema_migrations"]) {
    await pool.query(`DROP TABLE IF EXISTS ${table}`);
  }
  await pool.query("SET FOREIGN_KEY_CHECKS = 1");
  await migrate(pool);
  await seedSite(pool, site);
  await new UsersRepository(pool).ensureAdmin(config.adminEmail, hashPassword(config.adminPassword));
  const app = createApp({ pool, config, site });
  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  origin = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await pool.end();
});

test("seeds the reference records", async () => {
  const r = await api("GET", "/api/records");
  assert.equal(r.status, 200);
  assert.equal(r.json.length, 3);
});

test("anonymous session is null and unauthenticated writes are refused", async () => {
  assert.equal((await api("GET", "/api/session")).json, null);
  const write = await api("POST", "/api/manage", { body: { title: "x", description: "y", category: "z" }, headers: SITE_HEADER });
  assert.equal(write.status, 401);
});

test("non-GET requests require the site header (CSRF guard)", async () => {
  const r = await api("POST", "/api/manage", { body: { title: "x", description: "y", category: "z" } });
  assert.equal(r.status, 403);
});

test("unknown API route returns 404", async () => {
  assert.equal((await api("GET", "/api/nope")).status, 404);
  assert.equal((await api("POST", "/api/records", { body: {}, headers: SITE_HEADER })).status, 404);
});

test("login, session, and full CRUD with optimistic revision", async () => {
  const bad = await api("POST", "/api/login", { body: { email: config.adminEmail, password: "wrong-password" }, headers: SITE_HEADER });
  assert.equal(bad.status, 401);

  const login = await api("POST", "/api/login", { body: { email: config.adminEmail, password: config.adminPassword }, headers: SITE_HEADER });
  assert.equal(login.status, 200);
  assert.ok(login.cookie.startsWith("sid="));
  const cookie = login.cookie;

  const session = await api("GET", "/api/session", { cookie });
  assert.equal(session.json.role, "admin");

  const create = await api("POST", "/api/manage", { body: { title: "Record A", description: "first", category: "QA" }, cookie, headers: SITE_HEADER });
  assert.equal(create.status, 201);
  assert.equal(create.json.revision, 1);
  const created = create.json;

  const update = await api("PUT", `/api/manage/${created.id}`, {
    body: { title: "Record A edited", description: created.description, category: created.category, revision: 1 },
    cookie,
    headers: SITE_HEADER,
  });
  assert.equal(update.status, 200);
  assert.equal(update.json.revision, 2);

  const stale = await api("PUT", `/api/manage/${created.id}`, {
    body: { title: "stale", description: created.description, category: created.category, revision: 1 },
    cookie,
    headers: SITE_HEADER,
  });
  assert.equal(stale.status, 409);

  const invalid = await api("PUT", `/api/manage/${created.id}`, { body: { title: "" }, cookie, headers: SITE_HEADER });
  assert.equal(invalid.status, 400);

  const read = await api("GET", `/api/records/${created.id}`);
  assert.equal(read.json.title, "Record A edited");

  const remove = await api("DELETE", `/api/manage/${created.id}`, { body: { revision: 2 }, cookie, headers: SITE_HEADER });
  assert.equal(remove.status, 200);
  const removeAgain = await api("DELETE", `/api/manage/${created.id}`, { body: { revision: 2 }, cookie, headers: SITE_HEADER });
  assert.equal(removeAgain.status, 409);

  const remaining = await api("GET", "/api/records");
  assert.equal(remaining.json.length, 3);

  await api("POST", "/api/logout", { cookie, headers: SITE_HEADER });
  assert.equal((await api("GET", "/api/session", { cookie })).json, null);
});
