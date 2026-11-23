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
// the stored prompt is redacted before saving, so the needle must be redacted identically
const needle = (text, n = 80) => redact(String(text ?? "")).slice(0, n);
const report = { run: dir, checked_at: new Date().toISOString(), calls: [], failures: [] };
for (const file of files) {
  const rec = JSON.parse(readFileSync(join(callDir, file), "utf8"));
  const prompt = rec.payload?.prompt ?? "";
  const entry = { call: file, id: rec.id, stage: rec.stage, promptChars: rec.prompt?.chars ?? 0,
    source: [], knowledge: [], assets: [], ok: true };
  for (const s of rec.context?.source ?? []) {
    if (!s.included) continue;
    const n = needle(s.excerpt, 60);
    const present = n.length > 10 && prompt.includes(n);
    entry.source.push({ id: s.id, in_payload: present, needle: n.slice(0, 40) });
    if (!present) { entry.ok = false; report.failures.push(`${file}: source ${s.id} excerpt claimed but not found in the payload`); }
  }
  for (const k of rec.context?.knowledge ?? []) {
    if (!k.included) continue;
    const n = needle(k.body, 60);
    const present = n.length > 10 && prompt.includes(n);
    entry.knowledge.push({ id: k.id, in_payload: present, body_chars: String(k.body ?? "").length });
    if (!present) { entry.ok = false; report.failures.push(`${file}: knowledge ${k.id} body claimed but not found in the payload`); }
  }
  for (const a of rec.context?.assets ?? []) {
    const present = Boolean(a.servedPath) && prompt.includes(a.servedPath);
    entry.assets.push({ id: a.id, servedPath: a.servedPath, in_payload: present });
    if (!present) { entry.ok = false; report.failures.push(`${file}: asset ${a.id} path ${a.servedPath} claimed but not found in the payload`); }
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
