// Proves the boundary instrumentation with a fake Ollama transport (no model, no network).
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTrace, createOllamaClient, redact, approxTokens } from "../scripts/lib/ollama-client.mjs";

const fakeFetch = (captured) => async (url, init) => {
  captured.push({ url, body: JSON.parse(init.body) });
  return { ok: true, status: 200, json: async () => ({ response: '{"answer":"ok"}', done_reason: "stop", eval_count: 12, prompt_eval_count: 99, total_duration: 123456789 }) };
};
const readCall = (dir) => {
  const line = readFileSync(join(dir, "trace.jsonl"), "utf8").split("\n").filter(Boolean).map(JSON.parse).find((e) => e.type === "model.call");
  return JSON.parse(readFileSync(join(dir, line.file), "utf8"));
};

test("1. the exact outbound payload is captured", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ollama-")); const captured = [];
  const trace = createTrace(dir);
  const client = createOllamaClient({ model: "qwen2.5-coder:7b", fetchImpl: fakeFetch(captured), trace });
  const res = await client.generate({ stage: "planner", system: "S", user: "U", options: { numPredict: 321, temperature: 0.2, seed: 7 } });
  const sent = captured[0].body;
  const rec = readCall(dir);
  assert.equal(sent.model, "qwen2.5-coder:7b");
  assert.equal(sent.options.num_predict, 321);
  assert.equal(sent.options.seed, 7);
  assert.equal(rec.payload.model, sent.model);
  assert.equal(rec.payload.prompt, redact(sent.prompt));
  assert.equal(rec.settings.num_predict, 321);
  assert.equal(rec.response.eval_count, 12);
  assert.ok(rec.response.raw.includes("answer"));
  assert.equal(res.callId, rec.id);
});

test("2. source excerpts in the payload are visible in the trace", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ollama-")); const trace = createTrace(dir);
  const client = createOllamaClient({ model: "m", fetchImpl: fakeFetch([]), trace });
  const excerpt = "export function ProductCard({ title }: { title: string }) { return <article>{title}</article> }";
  await client.generate({ stage: "coder", system: "S", user: `ADAPT THIS:\n${excerpt}`, context: { source: [{ id: "c1", provider: "tailark", source_sha256: "abc123", source_path: "/x/card.tsx", excerpt, excerpt_lines: 3 }] } });
  const rec = readCall(dir);
  assert.equal(rec.context.source.length, 1);
  assert.equal(rec.context.source[0].sha256, "abc123");
  assert.ok(rec.context.source[0].included);
  assert.ok(rec.context.source[0].excerpt.includes("ProductCard"));
  assert.ok(rec.context.source[0].approxTokens > 0);
  assert.ok(rec.prompt.user.includes("ProductCard"), "excerpt is really inside the outgoing prompt");
});

test("3. knowledge records in the payload are visible in the trace", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ollama-")); const trace = createTrace(dir);
  const client = createOllamaClient({ model: "m", fetchImpl: fakeFetch([]), trace });
  const body = "Reading pages should cap measure at 65-75 characters and keep line-height >= 1.6.";
  await client.generate({ stage: "coder", system: "S", user: body, context: { knowledge: [{ id: "K-RESP-001", title: "Reading measure", body }] } });
  const rec = readCall(dir);
  assert.equal(rec.context.knowledge[0].id, "K-RESP-001");
  assert.ok(rec.context.knowledge[0].included);
  assert.ok(rec.context.knowledge[0].body.includes("65-75"));
});

test("4. missing source/knowledge is reported accurately", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ollama-")); const trace = createTrace(dir);
  const client = createOllamaClient({ model: "m", fetchImpl: fakeFetch([]), trace });
  await client.generate({ stage: "coder", system: "S", user: "U", context: { source: [{ id: "c9", provider: "p", excerpt: "" }], knowledge: [{ id: "K-X", body: "" }] } });
  const rec = readCall(dir);
  assert.equal(rec.context.source[0].included, false);
  assert.equal(rec.context.source[0].missing, true);
  assert.equal(rec.context.knowledge[0].missing, true);
  assert.equal(rec.context.sourceCount, 1);
});

test("5. model outputs and repair inputs link to their originating calls", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ollama-")); const trace = createTrace(dir);
  const client = createOllamaClient({ model: "m", fetchImpl: fakeFetch([]), trace });
  const stageId = trace.startStage("repair");
  const coder = await client.generate({ stage: "coder", system: "S", user: "write Card" });
  const repair = await client.generate({ stage: "repair", parentStageId: stageId, system: "S", user: `FIX THIS OUTPUT FROM ${coder.callId}:\n${coder.parsed}` });
  const files = readFileSync(join(dir, "trace.jsonl"), "utf8").split("\n").filter(Boolean).map(JSON.parse);
  const repairEntry = files.find((e) => e.type === "model.call" && e.stage === "repair");
  const rec = JSON.parse(readFileSync(join(dir, repairEntry.file), "utf8"));
  assert.equal(rec.parentStageId, stageId);
  assert.ok(rec.prompt.user.includes(coder.callId), "repair prompt references the originating call id");
});

test("6. secrets are redacted before saving", () => {
  assert.ok(redact("api_key=abcd1234").includes("<redacted>"));
  assert.ok(!redact("sk-abcdefgh12345678").includes("abcdefgh"));
});
