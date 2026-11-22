import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const hash = file => createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const read = file => JSON.parse(fs.readFileSync(file, "utf8"));

function checked(root, relative) {
  const target = path.resolve(root, relative);
  if (!target.startsWith(root + path.sep) || fs.realpathSync(target) !== target) {
    throw Error("Invalid intake file: " + relative);
  }
  return target;
}

export function withFoundationContract(root, manifest) {
  const folder = "registry/contracts/" + manifest.id;
  if (!fs.existsSync(path.join(root, folder))) return manifest;
  const relative = folder + "/contract.json";
  const contract = read(checked(fs.realpathSync(root), relative));
  for (const [file, module] of Object.entries(contract.modules)) {
    if (hash(checked(fs.realpathSync(root), "foundation/web/" + file)) !== module.sha256) {
      throw Error("Stale compiler contract: " + file);
    }
  }
  return {...manifest, contract:relative, dependencies:contract.dependencies, props:contract.signatures[0].props,
    example:folder + "/example.tsx", verification:{...manifest.verification, contract:relative}};
}

export function intakeManifests(root) {
  root = fs.realpathSync(root);
  const dir = path.join(root, "registry/active");
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(name => name.endsWith(".json")).sort().map(name => {
    const entry = read(checked(dir, name));
    if (!/^block\.[a-z0-9-]+$/.test(entry.id) || name !== entry.id + ".json" || !/^\d+\.\d+\.\d+$/.test(entry.version)) {
      throw Error("Invalid active component: " + name);
    }
    const folder = checked(root, `registry/releases/${entry.id}/${entry.version}`);
    const index = checked(folder, "hashes.json");
    if (hash(index) !== entry.releaseSha256) throw Error("Unpinned release: " + entry.id);
    const recorded = read(index);
    const actual = fs.readdirSync(folder, {recursive:true, withFileTypes:true})
      .filter(file => !file.isDirectory())
      .map(file => path.relative(folder, path.join(file.parentPath, file.name))).filter(name => name !== "hashes.json");
    if (actual.length !== Object.keys(recorded).length || actual.some(file => !(file in recorded))) {
      throw Error("Release inventory mismatch: " + entry.id);
    }
    for (const [file, sha] of Object.entries(recorded)) {
      if (hash(checked(folder, file)) !== sha) throw Error("Release drift: " + file);
    }
    const manifest = read(checked(folder, "manifest.json"));
    if (manifest.id !== entry.id || manifest.version !== entry.version) throw Error("Release identity mismatch");
    const reportFile = checked(root, entry.visualReport.path);
    if (hash(reportFile) !== entry.visualReport.sha256) throw Error("Visual report changed");
    const report = read(reportFile);
    const slug = entry.id.slice(6);
    for (const file of manifest.files.filter(file => file.role === "canonical")) {
      const local = path.relative(path.join(folder, "canonical"), checked(root, file.path));
      const runtimePath = `foundation/web/src/components/blocks/${slug}/${local}`;
      if (report.canonicalFiles[runtimePath] !== file.sha256 || hash(checked(root, runtimePath)) !== file.sha256) {
        throw Error("Browser evidence disagrees with runtime source: " + runtimePath);
      }
    }
    const screenshots = [375, 768, 1280].map(width => {
      const shot = `${report.mode}-${slug}-${width}.png`;
      const file = checked(path.dirname(reportFile), shot);
      if (!report.screenshots.includes(shot) || hash(file) !== entry.screenshotHashes[shot]) throw Error("Screenshot mismatch: " + shot);
      return path.relative(root, file);
    });
    if (!["presentation", "persistence"].includes(entry.acceptanceScope)) throw Error("Missing acceptance scope");
    const verified = entry.acceptanceScope === "presentation" || (report.mode === "live" && report.databaseVerified === true);
    return { ...manifest, status: verified ? "verified" : "pending-verification", screenshots,
      verification: {scope:entry.acceptanceScope, visualReport:entry.visualReport, databaseVerified:report.databaseVerified,
        releaseSha256:entry.releaseSha256, permittedUse:manifest.permittedUse, contract:manifest.contract,
        recipe:manifest.recipe, documentation:manifest.documentation} };
  });
}
