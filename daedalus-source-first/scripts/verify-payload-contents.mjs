#!/usr/bin/env node
// Proof that the outbound Qwen payload really contained the selected material.
// Reads a run's calls/*.json and checks each claimed source excerpt, knowledge body and asset path
// against the exact prompt that was sent. Exits non-zero if any claim is not actually in the payload.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { redact } from "./lib/ollama-client.mjs";

const dir = process.argv[2];
if (!dir) { console.error("usage: node scripts/verify-payload-contents.mjs <run-dir>"); process.exit(2); }
const callDir = join(dir, "calls");
const files = readdirSync(callDir).filter((f) => f.endsWith(".json")).sort();
// Compare against the RAW text: the prompt contains the stored text verbatim, so collapsing
// whitespace in the needle would create false mismatches (this was a real bug in the first version).
// The prompt is stored redacted and the stored context is redacted+truncated, so a single prefix can
// straddle a redaction span. Take several short windows from the claimed text (redacted the same way)
// and require at least one to appear verbatim in the prompt: tolerant of redaction, still specific.
const windows = (text) => {
  const t = redact(String(text ?? ""));
  const lines = t.split("\n").map((l) => l.trim()).filter((l) => l.length >= 18);
  const probes = [0, Math.floor(t.length / 3), Math.floor((2 * t.length) / 3)]
    .map((i) => t.slice(i, i + 60).trim()).filter((w) => w.length >= 18);
  return [...new Set([...lines.slice(0, 2), ...probes])];
};
const contains = (prompt, text) => windows(text).some((w) => prompt.includes(w));
const report = { run: dir, checked_at: new Date().toISOString(), calls: [], failures: [] };
for (const file of files) {
  const rec = JSON.parse(readFileSync(join(callDir, file), "utf8"));
  const prompt = rec.payload?.prompt ?? "";
  const entry = { call: file, id: rec.id, stage: rec.stage, promptChars: rec.prompt?.chars ?? 0,
    source: [], knowledge: [], assets: [], ok: true };
  for (const s of rec.context?.source ?? []) {
    if (!s.included) continue;
    const ok = contains(prompt, s.excerpt);
    entry.source.push({ id: s.id, in_payload: ok, probes: windows(s.excerpt).length });
    if (!ok) { entry.ok = false; report.failures.push(`${file}: source ${s.id} excerpt claimed but not found in the payload`); }
  }
  for (const k of rec.context?.knowledge ?? []) {
    if (!k.included) continue;
    const ok = contains(prompt, k.body);
    entry.knowledge.push({ id: k.id, in_payload: ok, body_chars: String(k.body ?? "").length });
    if (!ok) { entry.ok = false; report.failures.push(`${file}: knowledge ${k.id} body claimed but not found in the payload`); }
  }
  for (const a of rec.context?.assets ?? []) {
    const ok = Boolean(a.servedPath) && prompt.includes(a.servedPath);
    entry.assets.push({ id: a.id, servedPath: a.servedPath, in_payload: ok });
    if (!ok) { entry.ok = false; report.failures.push(`${file}: asset ${a.id} path ${a.servedPath} claimed but not found in the payload`); }
  }
  if ((rec.context?.assets ?? []).length && entry.assets.every((a) => !a.in_payload)) {
    entry.ok = false; report.failures.push(`${file}: call declares assets but none appear in the payload`);
  }
  report.calls.push(entry);
}
report.summary = {
  calls: report.calls.length,
  calls_with_source_in_payload: report.calls.filter((c) => c.source.some((s) => s.in_payload)).length,
  calls_with_knowledge_in_payload: report.calls.filter((c) => c.knowledge.some((k) => k.in_payload)).length,
  calls_with_assets_in_payload: report.calls.filter((c) => c.assets.some((a) => a.in_payload)).length,
  failures: report.failures.length,
};
writeFileSync(join(dir, "payload-verification.json"), JSON.stringify(report, null, 1) + "\n");
console.log(JSON.stringify(report.summary, null, 1));
for (const c of report.calls) console.log(`  ${c.stage.padEnd(22)} prompt=${String(c.promptChars).padStart(6)}ch source=${c.source.filter((s) => s.in_payload).length} knowledge=${c.knowledge.filter((k) => k.in_payload).length} assets=${c.assets.filter((a) => a.in_payload).length} ${c.ok ? "OK" : "MISMATCH"}`);
process.exit(report.failures.length ? 1 : 0);
