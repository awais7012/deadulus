// Section validator (Phase 3). Deterministic, no model calls.
//   node scripts/check_section.mjs foundation/web/src/sections/<slug>
// Checks the section manifest, the file inventory, the declared slots, and that every referenced
// /media asset exists. Exits non-zero on any problem.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const ROOT = join(here, "..");
const WEB = join(ROOT, "foundation", "web");
const ALLOWED_SLOTS = new Set([
  "eyebrow", "heading", "lede", "body", "branding", "media", "theme", "links", "actions", "events", "className",
]);

const dir = process.argv[2];
if (!dir) {
  console.error("usage: node scripts/check_section.mjs foundation/web/src/sections/<slug>");
  process.exit(2);
}
const sectionDir = join(ROOT, dir.replace(/^\.\//, ""));
const problems = [];
const manifestPath = join(sectionDir, "section.json");
if (!existsSync(manifestPath)) {
  console.error(`missing manifest: ${manifestPath}`);
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const slug = dir.split("/").pop();

for (const key of ["slug", "kind", "version", "license", "attribution", "slots", "entry", "symbol"]) {
  if (manifest[key] === undefined) problems.push(`manifest is missing "${key}"`);
}
if (manifest.slug && manifest.slug !== slug) problems.push(`slug "${manifest.slug}" does not match directory "${slug}"`);
if (!manifest.license?.trim()) problems.push("license must be non-empty");
if (!manifest.attribution?.trim()) problems.push("attribution must be non-empty (state copied vs authored)");

for (const slot of manifest.slots ?? []) {
  if (!ALLOWED_SLOTS.has(slot)) problems.push(`unknown slot "${slot}"`);
}

const declared = new Set([...(manifest.adaptedFiles ?? []), ...(manifest.sourceFiles ?? [])]);
for (const file of declared) {
  if (!existsSync(join(sectionDir, file))) problems.push(`declared file missing: ${file}`);
}
for (const file of readdirSync(sectionDir)) {
  if (["node_modules", "dist"].includes(file)) continue;
  if (!declared.has(file) && file !== "section.json") problems.push(`file not declared in the manifest: ${file}`);
}

const hashes = {};
for (const file of declared) {
  const path = join(sectionDir, file);
  if (existsSync(path)) hashes[file] = createHash("sha256").update(readFileSync(path)).digest("hex").slice(0, 12);
}

const markup = [...declared]
  .filter((f) => /\.(t|j)sx?$/.test(f))
  .map((f) => readFileSync(join(sectionDir, f), "utf8"))
  .join("\n");
for (const match of markup.matchAll(/https?:\/\/[^\s"')]+/g)) problems.push(`external URL: ${match[0].slice(0, 50)}`);
const mediaMentioned = new Set([...(manifest.mediaUsed ?? [])]);
for (const match of markup.matchAll(/\/media\/[A-Za-z0-9._-]+/g)) mediaMentioned.add(match[0]);
for (const asset of mediaMentioned) {
  if (!existsSync(join(WEB, "public", asset.replace(/^\//, "")))) problems.push(`referenced media missing: ${asset}`);
}

const result = {
  section: relative(ROOT, sectionDir),
  slug: manifest.slug,
  kind: manifest.kind,
  entry: manifest.entry,
  slots: manifest.slots,
  files: hashes,
  media: [...mediaMentioned],
  problems,
  ok: problems.length === 0,
};
console.log(JSON.stringify(result, null, 2));
process.exit(problems.length ? 1 : 0);
