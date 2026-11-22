import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { transform } from "lightningcss";

const web = fileURLToPath(new URL("../", import.meta.url));
const [slug, entry, symbol, example] = process.argv.slice(2);
const block = path.join(web, "src/components/blocks", slug);
const config = ts.readConfigFile(path.join(web, "tsconfig.json"), ts.sys.readFile);
if (config.error) throw Error(ts.flattenDiagnosticMessageText(config.error.messageText, "\n"));
const { options, errors } = ts.parseJsonConfigFileContent(config.config, ts.sys, web);
const flat = process.argv[6] === "--flat";
const entryFile = flat ? block + ".tsx" : path.join(block, entry);
const files = flat ? [entryFile] : ts.sys.readDirectory(block, [".tsx", ".ts", ".mts"]);
const virtualExample = path.join(web, "__intake_example__.tsx");
const host = ts.createCompilerHost(options);
const read = host.readFile.bind(host);
host.readFile = file => file === virtualExample ? fs.readFileSync(example, "utf8") : read(file);
const viteTypes = path.join(web, "node_modules/vite/client.d.ts");
const program = ts.createProgram([...files, virtualExample, viteTypes], options, host);
const diagnostics = [...errors, ...ts.getPreEmitDiagnostics(program)];
if (diagnostics.length) throw Error(ts.formatDiagnostics(diagnostics, {
  getCanonicalFileName: x => x, getCurrentDirectory: () => web, getNewLine: () => "\n",
}));
const checker = program.getTypeChecker();
const lock = JSON.parse(fs.readFileSync(path.join(web, "package-lock.json")));
const dependencies = new Map();
const visited = new Set();
const modules = {};
const declarations = {};
const format = ts.TypeFormatFlags.NoTruncation;
function recordPackage(name) {
  const pkg = name.startsWith("@") ? name.split("/").slice(0, 2).join("/") : name.split("/")[0];
  const version = lock.packages["node_modules/" + pkg]?.version;
  if (!version) throw Error("Unpinned dependency: " + name);
  dependencies.set(pkg, version);
}
const stylesheets = {};
const visitedCSS = new Set();
function inspectCSS(file) {
  if (visitedCSS.has(file)) return;
  visitedCSS.add(file);
  const { dependencies } = transform({ filename:file, code:fs.readFileSync(file), analyzeDependencies:true });
  if (!dependencies?.length) return;
  const edges = [];
  stylesheets[path.relative(web, file)] = edges;
  for (const {url, type} of dependencies) {
    if (/^(?:#|data:)/.test(url)) continue;
    if (/^(?:[a-z]+:|\/\/)/i.test(url)) throw Error("Review and vendor external style asset: " + url);
    if (type === "import" && !url.startsWith(".") && !url.startsWith("/")) {
      const adjacent = path.resolve(path.dirname(file), url);
      if (!fs.existsSync(adjacent)) {
        recordPackage(url);
        edges.push({type, package:url});
        continue;
      }
    }
    const asset = url.startsWith("/") ? path.join(web, "public", url) : path.resolve(path.dirname(file), url.split(/[?#]/)[0]);
    if (!fs.existsSync(asset) || !fs.statSync(asset).isFile() || fs.realpathSync(asset) !== asset || !asset.startsWith(block + path.sep)) {
      throw Error("Bundle this stylesheet dependency within the block: " + url);
    }
    edges.push({type, path:path.relative(web, asset)});
    if (type === "import") inspectCSS(asset);
  }
}
function visit(file) {
  if (visited.has(file)) return;
  visited.add(file);
  const source = program.getSourceFile(file);
  if (!source) throw Error("Unresolved source: " + file);
  const key = path.relative(web, file);
  const module = checker.getSymbolAtLocation(source);
  const exports = module ? checker.getExportsOfModule(module).map(s => s.name).sort() : [];
  const imports = [];
  modules[key] = { exports, imports, sha256: createHash("sha256").update(fs.readFileSync(file)).digest("hex") };
  for (const node of source.statements) {
    if ((ts.isTypeAliasDeclaration(node) || ts.isInterfaceDeclaration(node)) && !file.includes("/components/ui/")) {
      declarations[key + "#" + node.name.text] = node.getText(source);
    }
  }
  if (file.endsWith(".tsx")) recordPackage("react");
  for (const {fileName: name} of ts.preProcessFile(source.text, true, true).importedFiles) {
    if (!name.startsWith(".") && !name.startsWith("@/")) {
      recordPackage(name);
      imports.push({ name, package: name });
      continue;
    }
    const local = name.startsWith("@/") ? path.join(web, "src", name.slice(2)) : path.resolve(path.dirname(file), name);
    const resolved = ts.resolveModuleName(name, file, options, ts.sys).resolvedModule?.resolvedFileName ?? local;
    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) throw Error("Unresolved import: " + name);
    if (!resolved.startsWith(path.join(web, "src") + path.sep)) throw Error("Import outside the foundation: " + name);
    imports.push({ name, path: path.relative(web, resolved) });
    if (/\.[cm]?tsx?$/.test(resolved)) visit(resolved);
    if (resolved.endsWith(".css")) inspectCSS(resolved);
  }
}
for (const file of files.sort()) visit(file);
const source = program.getSourceFile(entryFile);
if (!source) throw Error("Entry module unavailable: " + entry);
const found = checker.getExportsOfModule(checker.getSymbolAtLocation(source)).find(s => s.name === symbol);
if (!found) throw Error("Missing named export: " + symbol);
const type = checker.getTypeOfSymbolAtLocation(found, source);
const signatures = type.getCallSignatures().map(sig => {
  const param = sig.getParameters()[0];
  const params = param ? checker.getTypeOfSymbolAtLocation(param, source) : undefined;
  return { signature: checker.signatureToString(sig, source, format).replaceAll(path.join(web, "node_modules") + path.sep, ""), props: params ? checker.getPropertiesOfType(params).map(prop => ({
    name: prop.name, required: !(prop.flags & ts.SymbolFlags.Optional),
    type: checker.typeToString(checker.getTypeOfSymbolAtLocation(prop, prop.valueDeclaration ?? source), source, format),
  })) : [] };
});
if (!signatures.length) throw Error(symbol + " is not a component function");
console.log(JSON.stringify({ compiler: ts.version, symbol, importPath: "@/" + path.relative(path.join(web, "src"), entryFile).replace(/\.[cm]?tsx?$/, ""),
  signatures, declarations, modules, ...(Object.keys(stylesheets).length ? {stylesheets} : {}), dependencies: Array.from(dependencies).sort(([a],[b]) => a.localeCompare(b)).map(([name, version]) => ({package:name,version})) }, null, 2));
