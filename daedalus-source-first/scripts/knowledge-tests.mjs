// Two isolated knowledge-graph experiments through the real Ollama client.
// For each question: (a) no knowledge, (b) real retrieval, (c) the verified record supplied directly.
// Identical settings and budgets. Everything is saved per call by the instrumented client.
import { readFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { createTrace, createOllamaClient } from "./lib/ollama-client.mjs";

const ROOT = process.cwd();
const records = JSON.parse(readFileSync(join(ROOT, "knowledge/intake-records.json"), "utf8"));
const byId = (id) => records.find((r) => r.id === id);
const fullText = (r) => [r.title, r.applicability, r.symptoms, r.cause, r.diagnosis, r.implementation, r.example, r.verification].filter(Boolean).join("\n");

const QUESTIONS = [
  { id: "q1-dashboard-unsupported", recordId: "K-DASH-DATA",
    question: "List every metric that the verified Glassy Dashboard v1.1.0 data binding marks as unsupported. Output only the list, one per line.",
    facts: ["orders", "visitors", "refunds", "automation", "subscribers", "churn", "tickets", "device", "revenue history", "work board"], minFacts: 7 },
  { id: "q2-sneaker-domain-gate", recordId: "K-SNEAKER-GATE",
    question: "According to the verified record, what exact rule decides whether a catalogue row may be rendered by the Sneaker Product Hero, and what must a non-compliant product have before the hero can be used?",
    requiredGroups: [["footwear", "shoe", "sneaker", "apparel", "garment"], ["not mounted", "mount nothing", "rejection state", "rejected", "not rendered"], ["separately verified", "separate verified", "verified adaptation"]] },
];
const SYSTEM = "Answer using only the information provided. If the information is not available, say so explicitly. Be concise.";
const settings = { numPredict: 340, temperature: 0, seed: 1, numCtx: 4096 };
const grade = (text, q) => {
  const low = String(text).toLowerCase();
  if (q.requiredGroups) {
    const groups = q.requiredGroups.map((g) => g.some((term) => low.includes(term)));
    return { groups, score: groups.filter(Boolean).length / groups.length, pass: groups.every(Boolean) };
  }
  const hits = q.facts.filter((f) => low.includes(f.toLowerCase()));
  return { hits, score: hits.length / q.facts.length, pass: hits.length >= q.minFacts };
};
const results = [];
for (const q of QUESTIONS) {
  const record = byId(q.recordId);
  const dir = join(ROOT, "evidence/observability/knowledge-tests", q.id); mkdirSync(dir, { recursive: true });
  const trace = createTrace(dir);
  const client = createOllamaClient({ model: process.env.COMPOSE_MODEL ?? "qwen2.5-coder:7b", trace });
  const retrieve = spawnSync("node", ["--env-file=../../.env", "scripts/knowledge.mjs", "retrieve", q.question], { cwd: join(ROOT, "foundation/api"), encoding: "utf8" });
  let retrieved = []; try { retrieved = JSON.parse(retrieve.stdout); } catch { retrieved = []; }
  const top = (retrieved ?? []).slice(0, 2).map((r) => ({ id: r.id, title: r.title, body: String(r.body ?? "").slice(0, 2500) }));
  const conditions = [
    { name: "no-knowledge", context: [], user: `${q.question}\n\nNo reference material is provided.` },
    { name: "retrieval", context: top, user: `${q.question}\n\nRetrieved knowledge:\n${top.map((r) => `[${r.id}] ${r.body}`).join("\n\n") || "(nothing retrieved)"}` },
    { name: "direct-verified-record", context: [{ id: record.id, title: record.title, body: fullText(record) }], user: `${q.question}\n\nVerified record ${record.id}:\n${fullText(record)}` },
  ];
  for (const cond of conditions) {
    const stage = trace.startStage(`knowledge-test:${cond.name}`);
    const call = await client.generate({ stage: `knowledge-test-${cond.name}`, parentStageId: stage, system: SYSTEM, user: cond.user, options: settings, context: { knowledge: cond.context }, label: q.id });
    trace.endStage(stage, { callId: call.callId });
    results.push({ question: q.id, record: q.recordId, condition: cond.name, callId: call.callId, answer: call.raw, grade: grade(call.raw, q), retrievedIds: top.map((r) => r.id) });
  }
  trace.writeFile?.();
}
const summary = { model: process.env.COMPOSE_MODEL ?? "qwen2.5-coder:7b", settings, results };
const out = join(ROOT, "evidence/observability/knowledge-tests/summary.json");
(await import("node:fs")).writeFileSync(out, JSON.stringify(summary, null, 1) + "\n");
for (const r of results) console.log(`${r.question} | ${r.condition.padEnd(24)} | pass=${r.grade.pass} | score=${(r.grade.score * 100).toFixed(0)}% | ${r.condition === "retrieval" ? "retrieved=" + r.retrievedIds.join(",") : ""}`);
console.log("saved:", out);
