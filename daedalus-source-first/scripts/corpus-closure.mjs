// Corpus source-group resolver: turn one indexed file into a structured *source closure*.
// Resolves relative and alias imports recursively inside a cloned repository, classifies every file,
// collects external dependencies (with versions from the repo's package.json), detects asset references
// and framework-specific imports that would block installation into Daedalus's Vite foundation.
//
//   node scripts/corpus-closure.mjs <entry-file> [more entries...]
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const IMPORT = /(?:^|\n)\s*(?:import|export)\s+(?:[\s\S]*?\sfrom\s+)?["']([^"']+)["']/g;

function repoRoot(file) {
  let dir = dirname(resolve(file));
  for (let i = 0; i < 12; i += 1) {
    if (existsSync(join(dir, "package.json")) && existsSync(join(dir, ".git"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return dirname(resolve(file));
}

function nearestConfig(start, root) {
  let dir = dirname(resolve(start));
  for (let i = 0; i < 12; i += 1) {
    for (const name of ["tsconfig.json", "jsconfig.json"]) {
      const file = join(dir, name);
      if (existsSync(file)) return { file, dir };
    }
    if (dir === root || dirname(dir) === dir) break;
    dir = dirname(dir);
  }
  return null;
}

function aliases(root, start) {
  const map = new Map();
  const config = nearestConfig(start, root);
  const configDir = config ? config.dir : root;
  // Next.js default: "@/*" -> the app root ("baseUrl": ".").
  map.set("@", [configDir]);
  if (!config) return map;
  for (const name of [relative(configDir, config.file)]) {
    const file = join(configDir, name);
    if (!existsSync(file)) continue;
    let raw = readFileSync(file, "utf8").replace(/\/\/.*$/gm, "");
    try {
      const json = JSON.parse(raw);
      for (const [key, values] of Object.entries(json.compilerOptions?.paths ?? {})) {
        const list = Array.isArray(values) ? values : [values];
        map.set(key.replace(/\/\*$/, ""), list.map((value) => resolve(configDir, value.replace(/\/\*$/, ""))));
      }
    } catch { /* tsconfig with comments: fall through to regex */ }
    for (const match of raw.matchAll(/"(@\/[^"]*)"\s*:\s*\[\s*"([^"]+)"/g)) {
      map.set(match[1].replace(/\/\*$/, ""), [resolve(configDir, match[2].replace(/\/\*$/, ""))]);
    }
  }
  return map;
}

const EXT = ["", ".tsx", ".ts", ".jsx", ".js", ".mts", ".mjs", "/index.tsx", "/index.ts", "/index.jsx"];

function resolveSpecifier(spec, fromFile, root, alias) {
  let bases = [];
  if (spec.startsWith(".")) bases = [resolve(dirname(fromFile), spec)];
  else {
    const key = [...alias.keys()].find((candidate) => spec === candidate || spec.startsWith(candidate + "/"));
    if (key) bases = alias.get(key).map((base) => resolve(base, spec.slice(key.length)));
    else return null; // bare package specifier
  }
  for (const base of bases) for (const ext of EXT) if (existsSync(base + ext) && statSync(base + ext).isFile()) return base + ext;
  return null;
}

/** true when the specifier targeted a local alias/relative path (so a miss is unresolved, not an npm package) */
function isLocalSpecifier(spec, alias) {
  if (spec.startsWith(".")) return true;
  return [...alias.keys()].some((key) => spec === key || spec.startsWith(key + "/"));
}

function importsOf(file) {
  const text = readFileSync(file, "utf8");
  const specs = new Set();
  for (const match of text.matchAll(IMPORT)) specs.add(match[1]);
  return { specs: [...specs], text };
}

function classify(file, root) {
  const rel = relative(root, file);
  if (/\/ui\/|\/components\/ui\//.test(rel)) return "primitive";
  if (/(^|\/)(app|pages)\/.*(page|layout|template)\.(t|j)sx$/.test(rel)) return "page";
  if (/\/(sections?|blocks?|registry\/[^/]+\/(blocks|components))\//.test(rel)) return "section";
  if (/\/(lib|hooks|utils|data)\//.test(rel)) return "support";
  if (/\.(css|scss)$/.test(rel)) return "style";
  if (/\.(png|jpe?g|webp|svg|gif|avif|mp4|woff2?|ttf|otf)$/.test(rel)) return "asset";
  return "component";
}

function closure(entry) {
  const root = repoRoot(entry);
  const alias = aliases(root, entry);
  const packageJson = existsSync(join(root, "package.json")) ? JSON.parse(readFileSync(join(root, "package.json"), "utf8")) : {};
  const deps = { ...(packageJson.dependencies ?? {}), ...(packageJson.devDependencies ?? {}) };
  const files = new Map();
  const external = new Set();
  const assets = new Set();
  const framework = new Set();
  const unresolved = new Set();
  const queue = [resolve(entry)];
  while (queue.length) {
    const file = queue.shift();
    if (files.has(file)) continue;
    if (!existsSync(file) || !statSync(file).isFile()) { unresolved.add(file); continue; }
    const { specs, text } = importsOf(file);
    files.set(file, { kind: classify(file, root), imports: specs.length });
    for (const spec of specs) {
      if (spec.startsWith("next/") || spec.startsWith("next")) framework.add(`next (${spec})`);
      if (/^(next|@next)\b/.test(spec)) continue;
      const assetMatch = spec.match(/\.(png|jpe?g|webp|svg|gif|avif|mp4|woff2?)$/);
      if (assetMatch) { assets.add(relative(root, resolve(dirname(file), spec))); continue; }
      const local = resolveSpecifier(spec, file, root, alias);
      if (local) queue.push(local);
      else if (isLocalSpecifier(spec, alias)) unresolved.add(`${relative(root, file)} -> ${spec}`);
      else external.add(spec.split("/").slice(0, spec.startsWith("@") ? 2 : 1).join("/"));
    }
    for (const match of text.matchAll(/(?:src|url|href)=\{?["'`](\/[^"'`)]+\.(?:png|jpe?g|webp|svg|avif|mp4))["'`]/g)) assets.add(match[1]);
  }
  const kinds = {};
  for (const { kind } of files.values()) kinds[kind] = (kinds[kind] ?? 0) + 1;
  const externalPinned = [...external].sort().map((name) => ({ name, version: deps[name] ?? null }));
  const unpinned = externalPinned.filter((dep) => !dep.version).map((dep) => dep.name);
  return {
    repo: relative(process.cwd(), root),
    entry: relative(root, resolve(entry)),
    closure_files: files.size,
    kinds,
    files: [...files.entries()].map(([file, meta]) => ({ path: relative(root, file), kind: meta.kind })),
    external: externalPinned,
    unpinnedExternal: unpinned,
    assetsReferenced: [...assets].sort(),
    frameworkBlockers: [...framework].sort(),
    unresolvedImports: [...unresolved].sort().slice(0, 10),
    typescript: existsSync(join(root, "tsconfig.json")),
    licenseFile: ["LICENSE", "LICENSE.md", "LICENSE.txt"].find((name) => existsSync(join(root, name))) ?? null,
  };
}

const out = process.argv.slice(2).map((entry) => closure(entry));
const verbose = process.argv.includes("--files");
console.log(JSON.stringify(verbose ? out : out.map(({ files, ...rest }) => ({ ...rest, count: files.length })), null, 1));
