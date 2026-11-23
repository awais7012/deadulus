#!/usr/bin/env node
// Builds an inspectable trace viewer for a run: the real stage chain, what each stage received,
// the exact outbound payload per model call, what it returned, and the image-fidelity chain.
// Everything shown is read from the run's own artifacts — no synthetic summaries.
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
if (!dir) { console.error("usage: node scripts/trace-viewer.mjs <run-dir>"); process.exit(2); }
const read = (p, fallback = null) => { try { return JSON.parse(readFileSync(join(dir, p), "utf8")); } catch { return fallback; } };
const trace = read("trace.json", {});
const calls = readdirSync(join(dir, "calls")).filter((f) => f.endsWith(".json")).sort()
  .map((f) => JSON.parse(readFileSync(join(dir, "calls", f), "utf8")));
const assets = read("assets.json");
const plan = read("plan.json");
const payload = read("payload-verification.json");
const browser = read("browser.json") ?? read("browser.after-repair.json");
const build = read("build.json");
const buildRepaired = read("build.after-repair.json");
const authored = read("authored-files.json");
const knowledge = read("knowledge.json");
const tasks = read("tasks.json");

const CHAIN = ["user.requirements", "ui.retrieval", "asset.retrieval", "knowledge.retrieval", "planner", "coder", "composer", "builder", "browser.tester", "debugger"];
const esc = (s) => String(s ?? "").replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));
const stages = (trace.stages ?? []).filter((s) => CHAIN.includes(s.name));
const stageCards = CHAIN.map((name) => {
  const st = stages.find((s) => s.name === name);
  const related = calls.filter((c) => c.stage === name || c.stage === name.replace("user.", "visitor."));
  const pics = (name === "asset.retrieval" && assets ? assets.selected : []).map((a) => `<figure><img src="${esc(a.localPath ? "../".repeat(0) + "" : "")}${esc(a.localPath ?? "")}"><figcaption>${esc(a.id)} · ${esc(a.category)}<br>→ ${esc(a.servedPath)}</figcaption></figure>`).join("");
  return `<section class="stage" id="${name}">
  <h2>${name} <span class="badge ${st ? "ok" : "skip"}">${st ? "ran" : "not in this run"}</span></h2>
  ${related.map((c) => `<details><summary>${esc(c.id)} · prompt ${c.prompt?.chars ?? 0} chars ≈ ${c.prompt?.approxTokens ?? 0} tok · out ${c.response?.chars ?? 0} chars · ${c.timing?.milliseconds ?? "?"} ms · <b>${c.status}</b></summary>
    <p class="meta">source in payload: ${(c.context?.source ?? []).filter((s) => s.included).length} · knowledge: ${(c.context?.knowledge ?? []).filter((k) => k.included).length} · assets: ${(c.context?.assets ?? []).length} · file: calls/${esc(c.id)}</p>
    <h4>system</h4><pre>${esc(c.prompt?.system)}</pre>
    <h4>user (what the model actually received)</h4><pre>${esc(c.prompt?.user)}</pre>
    <h4>raw response</h4><pre>${esc(c.response?.raw)}</pre></details>`).join("") || `<p class="meta">deterministic stage — no model call</p>`}
  ${pics ? `<div class="pics">${pics}</div>` : ""}
  </section>`;
}).join("");

const fidelity = assets ? `<table><tr><th>asset</th><th>retrieval score</th><th>section</th><th>served path</th><th>in coder payload</th></tr>${assets.selected.map((a) => {
  const inPayload = (payload?.calls ?? []).some((c) => c.assets.some((x) => x.id === a.id && x.in_payload));
  return `<tr><td>${esc(a.id)} <img class="thumb" src="${esc(a.localPath)}"></td><td>${a.score}</td><td>${esc(a.for_section)}</td><td>${esc(a.servedPath)}</td><td>${inPayload ? "yes" : "NO"}</td></tr>`;
}).join("")}</table>` : "<p>no asset retrieval in this run</p>";

const html = `<!doctype html><meta charset="utf-8"><title>Daedalus trace — ${esc(trace.runId ?? dir)}</title><style>
body{background:#0e1116;color:#e6ecf5;font:13px/1.5 -apple-system,system-ui,sans-serif;margin:0;padding:20px}
h1{font-size:20px;margin:0 0 6px}h2{font-size:15px;margin:0 0 8px}h4{margin:10px 0 2px;color:#9fb3d1;font-size:12px}
.badge{border:1px solid #2f5c45;color:#54c08a;border-radius:5px;padding:1px 7px;font-size:11px}
.badge.skip{border-color:#4a3a26;color:#d0a35c}
.stage{background:#151a22;border:1px solid #222a36;border-radius:10px;padding:14px;margin:12px 0}
pre{background:#0b0e13;border:1px solid #1e2531;border-radius:7px;padding:9px;overflow:auto;max-height:340px;font-size:11.5px;white-space:pre-wrap}
details summary{cursor:pointer;color:#cbd8ea;font-size:12.5px}.meta{color:#93a1b5;font-size:11.5px}
table{width:100%;border-collapse:collapse;font-size:12px}th,td{border-bottom:1px solid #222a36;padding:5px;text-align:left}th{color:#93a1b5}
.thumb{width:44px;height:30px;object-fit:cover;border-radius:4px;vertical-align:middle;margin-left:6px}
.pics{display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px}.pics img{width:100%;height:84px;object-fit:cover;border-radius:6px}
.kv{display:flex;gap:18px;flex-wrap:wrap}.kv div{background:#151a22;border:1px solid #222a36;border-radius:8px;padding:8px 12px}
</style>
<h1>Daedalus run trace — ${esc(trace.runId ?? "")}</h1>
<p class="meta">request: “${esc(trace.request)}” · model ${esc(trace.model)} · status <b>${esc(trace.status ?? "?")}</b> · source ${trace.source ? "on" : "off"} · knowledge ${trace.knowledge ? "on" : "off"}</p>
<div class="kv">
 <div>files written<br><b>${Object.keys(authored ?? {}).length}</b></div>
 <div>model calls<br><b>${calls.length}</b></div>
 <div>photos selected<br><b>${assets?.selected?.length ?? 0}</b> of ${assets?.library_size ?? 0}</div>
 <div>knowledge records<br><b>${(knowledge ?? []).length}</b></div>
 <div>build<br><b>${build?.ok ? "pass" : esc(build?.kind ?? "?")}${buildRepaired ? " → repaired " + (buildRepaired.ok ? "pass" : "fail") : ""}</b></div>
 <div>browser errors<br><b>${(browser?.errors ?? []).length}</b></div>
 <div>payload check<br><b>${payload ? (payload.summary.failures ? payload.summary.failures + " mismatches" : "all verified") : "not run"}</b></div>
</div>
<h2 style="margin-top:18px">Stage chain</h2>
${stageCards}
<h2 style="margin-top:18px">Image fidelity chain</h2>
${fidelity}
<h2 style="margin-top:18px">Screenshots</h2>
<div class="pics">${(browser?.shots ?? []).map((s) => `<figure><img src="${esc(s)}"><figcaption>${esc(s)}</figcaption></figure>`).join("")}</div>
`;
writeFileSync(join(dir, "trace-viewer.html"), html);
console.log("trace-viewer.html written for", trace.runId ?? dir, "| calls:", calls.length, "| stages:", stages.length);
