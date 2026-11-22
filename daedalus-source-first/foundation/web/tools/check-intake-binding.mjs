import ts from "typescript";
import fs from "node:fs";
import path from "node:path";

const [project, alias, symbol, exampleFile] = process.argv.slice(2);
const config = ts.readConfigFile(path.join(project, "tsconfig.json"), ts.sys.readFile);
if (config.error) throw Error(ts.flattenDiagnosticMessageText(config.error.messageText, "\n"));
const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, project);
const resolved = ts.resolveModuleName(alias, path.join(project, "src/__intake.tsx"), parsed.options, ts.sys).resolvedModule;
const expectedModule = path.join(project, "src", alias.slice(2));
if (!resolved || resolved.resolvedFileName.replace(/\.[cm]?tsx?$/, "") !== expectedModule) throw Error("Target cannot import " + alias);
const file = path.join(project, "__intake_binding__.tsx");
const host = ts.createCompilerHost(parsed.options);
const read = host.readFile.bind(host);
let snippet = fs.readFileSync(exampleFile, "utf8");
host.readFile = id => id === file ? snippet : read(id);
const check = () => {
  const program = ts.createProgram([file, resolved.resolvedFileName, path.join(project, "node_modules/vite/client.d.ts")], parsed.options, host);
  const errors = [...parsed.errors, ...ts.getPreEmitDiagnostics(program)];
  if (errors.length) throw Error(ts.formatDiagnostics(errors, {
    getCurrentDirectory: () => project, getCanonicalFileName: s => s, getNewLine: () => "\n",
  }));
  return program;
};
const program = check();
const checker = program.getTypeChecker();
const source = program.getSourceFile(resolved.resolvedFileName);
const exports = checker.getExportsOfModule(checker.getSymbolAtLocation(source));
const found = exports.find(s => s.name === symbol);
if (!found) throw Error("Missing component: " + symbol);
const typeNames = exports.filter(s => s.flags & (ts.SymbolFlags.Interface | ts.SymbolFlags.TypeAlias)).map(s => s.name);
const list = [symbol, ...typeNames.map(name => "type " + name)].join(", ");
const statement = symbol === "default"
  ? 'import Block, { ' + typeNames.map(s => "type " + s).join(", ") + ' } from ' + JSON.stringify(alias) + ';'
  : 'import { ' + list + ' } from ' + JSON.stringify(alias) + ';';
snippet = statement + (typeNames.length ? "\nexport type { " + typeNames.join(", ") + " };" : "") + "\nexport const Selected = " + (symbol === "default" ? "Block" : symbol) + ";\n";
check();
console.log(JSON.stringify({ statement, typeNames }));
