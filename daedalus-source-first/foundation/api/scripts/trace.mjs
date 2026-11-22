// Local structured tracing (no cloud service). One run_id per replay/generation; every stage writes a
// span to events.jsonl with parent id, timings, inputs, outputs, model params, file hashes and
// artifacts. Secrets are redacted on the way in. OpenTelemetry-shaped field names (trace_id, span_id,
// parent_span_id, name, start/end, attributes) so it can be exported later.
import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";

const SECRET = /(authorization|cookie|set-cookie|token|secret|password|api[_-]?key)/i;

export function redact(value, depth = 0) {
  if (value === null || value === undefined) return value;
  if (depth > 6) return "[truncated]";
  if (typeof value === "string") return value.length > 4000 ? value.slice(0, 4000) + "…[truncated]" : value;
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => redact(item, depth + 1));
  if (typeof value === "object") {
    const out = {};
    for (const [key, val] of Object.entries(value)) out[key] = SECRET.test(key) ? "[redacted]" : redact(val, depth + 1);
    return out;
  }
  return value;
}

export const sha = (text) => createHash("sha256").update(text).digest("hex");

export class Trace {
  constructor(root, runId) {
    this.runId = runId;
    this.dir = join(root, "evidence", "pipeline-traces", runId);
    mkdirSync(join(this.dir, "artifacts"), { recursive: true });
    this.traceId = sha(runId).slice(0, 16);
    this.events = [];
    this.stack = [];
    this.startedAt = new Date().toISOString();
  }

  artifact(name, content) {
    const path = join(this.dir, "artifacts", name);
    writeFileSync(path, typeof content === "string" ? content : JSON.stringify(content, null, 2) + "\n");
    return { artifact: path.replace(this.dir + "/", "artifacts/"), sha256: sha(typeof content === "string" ? content : JSON.stringify(content)) };
  }

  /** Run `fn(span)` inside a traced stage. Records the span even when fn throws. */
  async stage(name, impl, inputs, fn) {
    const span = {
      trace_id: this.traceId,
      span_id: randomUUID().slice(0, 16),
      parent_span_id: this.stack.at(-1)?.span_id ?? null,
      name,
      implementation: impl,
      start: new Date().toISOString(),
      start_ms: Date.now(),
      input: redact(inputs),
      attributes: {},
      error: null,
    };
    this.stack.push(span);
    try {
      const output = await fn(span);
      span.status = "ok";
      span.output = redact(output);
      return output;
    } catch (error) {
      span.status = "error";
      span.error = { message: String(error?.message ?? error), stack: String(error?.stack ?? "").split("\n").slice(0, 6) };
      throw error;
    } finally {
      this.stack.pop();
      span.end_ms = Date.now();
      span.end = new Date().toISOString();
      span.duration_ms = span.end_ms - span.start_ms;
      delete span.start_ms;
      delete span.end_ms;
      this.events.push(span);
      appendFileSync(join(this.dir, "events.jsonl"), JSON.stringify(span) + "\n");
    }
  }

  modelCall(model, digest, options, prompt, response, usage) {
    const span = {
      trace_id: this.traceId,
      span_id: randomUUID().slice(0, 16),
      parent_span_id: this.stack.at(-1)?.span_id ?? null,
      name: "model.inference",
      implementation: "ollama /api/generate (raw ChatML)",
      model,
      model_digest: digest,
      parameters: redact(options),
      prompt_sha256: sha(prompt),
      prompt: redact(prompt),
      response_sha256: sha(response ?? ""),
      response: redact(response),
      usage: usage ?? null,
      start: new Date().toISOString(),
      end: new Date().toISOString(),
      duration_ms: 0,
      status: usage?.unavailable ? "unavailable" : "ok",
    };
    this.events.push(span);
    appendFileSync(join(this.dir, "events.jsonl"), JSON.stringify(span) + "\n");
    return span;
  }

  finish(summary) {
    const stages = this.events.map((event) => ({
      name: event.name,
      implementation: event.implementation,
      parent: event.parent_span_id,
      duration_ms: event.duration_ms,
      status: event.status,
      error: event.error?.message ?? null,
    }));
    writeFileSync(join(this.dir, "events.json"), JSON.stringify({ run_id: this.runId, trace_id: this.traceId, started_at: this.startedAt, events: this.events }, null, 2) + "\n");
    const lines = [
      `# Pipeline trace ${this.runId}`,
      "",
      `trace_id: ${this.traceId}`,
      `started: ${this.startedAt}`,
      `events: ${this.events.length}`,
      "",
      "| stage | implementation | parent | ms | status | note |",
      "|---|---|---|---|---|---|",
      ...stages.map((s) => `| ${s.name} | \`${s.implementation}\` | ${s.parent ?? "—"} | ${s.duration_ms} | ${s.status} | ${s.error ?? ""} |`),
      "",
      ...Object.entries(summary ?? {}).map(([k, v]) => `**${k}:** ${typeof v === "string" ? v : "```json\n" + JSON.stringify(v, null, 2) + "\n```"}`),
      "",
    ];
    writeFileSync(join(this.dir, "summary.md"), lines.join("\n"));
    writeFileSync(join(this.dir, "summary.json"), JSON.stringify({ run_id: this.runId, trace_id: this.traceId, stages, ...summary }, null, 2) + "\n");
    return this.dir;
  }
}
