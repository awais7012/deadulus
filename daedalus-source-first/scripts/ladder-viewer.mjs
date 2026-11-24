#!/usr/bin/env node
// Renders evidence/ladder-runs/<run>/viewer.html from trace.json. Self-contained, no external assets.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const dir = process.argv[2];
if (!dir) { console.error("usage: node scripts/ladder-viewer.mjs <run-dir>"); process.exit(2); }
const t = JSON.parse(readFileSync(join(dir, "trace.json"), "utf8"));
const esc = (s) => String(s ?? "").replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[c]));
const pre = (v) => `<pre>${esc(typeof v === "string" ? v : JSON.stringify(v, null, 1))}</pre>`;
const badge = (mode) => `<span class="badge ${mode === "model" ? "model" : "code"}">${mode.toUpperCase()}</span>`;
const stages = t.stages.map((s) => `<section class="stage">
  <h2>${esc(s.id)} · ${esc(s.name)} ${badge(s.mode)}</h2>
  <div class="kv"><span>tokens: <b>${s.tokens ?? "—"}</b></span><span>duration: <b>${s.duration_ms} ms</b></span>
  <span>extraction: <b>${s.extraction ? (s.extraction.ok ? "ok" : "failed") : "—"}</b></span>
  <span>build: <b>${s.build ? (s.build.ok ? "ok (" + s.build.kind + ")" : "FAILED (" + s.build.kind + ")") : "—"}</b></span></div>
  <h3>input</h3>${pre(s.input)}
  <h3>output</h3>${pre(s.output)}
  ${s.raw_text ? `<h3>raw text (model/log output, verbatim)</h3>${pre(s.raw_text)}` : ""}
  <h3>repair attempts (${s.repairs.length})</h3>${s.repairs.length ? s.repairs.map((r) => pre(r)).join("") : `<p class="dim">none — the stage did not need a repair</p>`}
</section>`).join("");
const checks = t.checks.map((c) => `<tr><td>${esc(c.id)}</td><td>${esc(c.group)}</td>
  <td class="${c.pass ? "ok" : "bad"}">${c.pass ? "PASS" : "FAIL"}</td>
  <td>${esc(JSON.stringify(c.detail ?? c.error ?? "").slice(0, 240))}</td></tr>`).join("");
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ladder trace — ${esc(t.run)}</title><style>
body{background:#0f1218;color:#e6ecf5;font:14px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;margin:0;padding:22px}
h1{font-size:20px;margin:0 0 6px}h2{font-size:15px;margin:0 0 8px}h3{font-size:12px;margin:12px 0 4px;color:#9fb3d1}
.meta{color:#93a1b5;font-size:12px;max-width:100ch}.stage{background:#151a22;border:1px solid #222a36;border-radius:10px;padding:14px;margin:12px 0}
.badge{font-size:11px;border-radius:5px;padding:1px 7px;margin-left:6px}.badge.model{border:1px solid #5c4a2c;color:#e0a83e}
.badge.code{border:1px solid #2f5c45;color:#54c08a}.kv{display:flex;gap:16px;flex-wrap:wrap;color:#93a1b5;font-size:12px}
pre{background:#0b0e13;border:1px solid #1e2531;border-radius:7px;padding:9px;overflow:auto;max-height:320px;font-size:11.5px;white-space:pre-wrap}
table{width:100%;border-collapse:collapse;font-size:12px}th,td{border-bottom:1px solid #222a36;padding:5px;text-align:left;vertical-align:top}
th{color:#93a1b5}.ok{color:#54c08a}.bad{color:#e2705f}.dim{color:#93a1b5}
</style></head><body>
<h1>Ladder trace — ${esc(t.run)} <span class="badge code">${esc(t.rung)}</span></h1>
<p class="meta">task: “${esc(t.task)}” · mode: ${esc(t.mode)} · model: ${esc(t.model ?? "none (code-assembled)")} ·
manifest sha256: <code>${esc((t.manifest_sha256 ?? "").slice(0, 16))}</code> · protocol sha256: <code>${esc((t.protocol_sha256 ?? "").slice(0, 16))}</code> ·
started ${esc(t.started_utc)}</p>
${stages}
<section class="stage"><h2>checks</h2><table><thead><tr><th>check</th><th>group</th><th>result</th><th>detail</th></tr></thead>
<tbody>${checks}</tbody></table></section>
</body></html>`;
writeFileSync(join(dir, "viewer.html"), html);
console.log("wrote", join(dir, "viewer.html"), "| stages:", t.stages.length, "| checks:", t.checks.length);
