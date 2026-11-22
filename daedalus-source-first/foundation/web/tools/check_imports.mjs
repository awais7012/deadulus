// Resolve every "@/" import to a real file. Fails on any unresolved or invalid UI import.
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const rootFlag = args.indexOf("--root");
const ROOT = rootFlag >= 0 ? args[rootFlag + 1] : join(here, "..");
const SRC = join(ROOT, "src");

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const files = walk(SRC).filter((f) => /\.(ts|tsx|js|jsx|css)$/.test(f));
const known = new Set(files.map((f) => relative(SRC, f).split("\\").join("/")));
const errors = [];
const IMPORT = /(?:from\s+["']([^"']+)["']|import\s+["']([^"']+)["'])/g;

for (const file of files) {
  if (!/\.(ts|tsx|js|jsx)$/.test(file)) continue;
  const text = readFileSync(file, "utf8");
  for (const match of text.matchAll(IMPORT)) {
    const spec = match[1] ?? match[2];
    if (!spec || !spec.startsWith("@/")) continue;
    const target = spec.slice(2);
    const candidates = [
      target,
      `${target}.ts`,
      `${target}.tsx`,
      `${target}/index.ts`,
      `${target}/index.tsx`,
    ];
    if (!candidates.some((candidate) => known.has(candidate))) {
      errors.push(`${relative(ROOT, file)} -> ${spec}`);
    }
  }
}

if (errors.length) {
  console.error("Unresolved @/ imports:");
  for (const error of errors) console.error("  " + error);
  process.exit(1);
}
console.log(`checked ${files.length} files; every @/ import resolves`);
