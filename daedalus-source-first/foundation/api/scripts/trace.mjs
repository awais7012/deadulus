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

    // Human-readable timeline (Phase 7): stages with timings, attributes, model calls and artifacts.
    const rows = this.events.map((event, index) => {
      const detail = event.name === "model.inference"
        ? `<div><b>model</b> ${event.model} · ${event.model_digest?.slice(0, 12)}… · ${event.usage?.eval_count ?? "?"} tokens · ${event.usage?.seconds ?? "?"}s</div>
           <details><summary>prompt (${event.prompt_sha256?.slice(0, 10)}…)</summary><pre>${escapeHtml(event.prompt ?? "")}</pre></details>
           <details><summary>response (${event.response_sha256?.slice(0, 10)}…)</summary><pre>${escapeHtml(event.response ?? "")}</pre></details>`
        : `<details><summary>input/output</summary><pre>${escapeHtml(JSON.stringify({ input: event.input, output: event.output, attributes: event.attributes }))}</pre></details>`;
      return `<tr class="${event.status}"><td>${index + 1}</td><td><b>${event.name}</b><div class="impl">${escapeHtml(event.implementation ?? "")}</div></td><td>${event.parent_span_id ?? "—"}</td><td>${event.duration_ms ?? 0} ms</td><td>${event.status}${event.error ? `<div class="err">${escapeHtml(event.error.message)}</div>` : ""}</td><td>${detail}</td></tr>`;
    }).join("\n");
    writeFileSync(join(this.dir, "timeline.html"), `<!doctype html><meta charset="utf-8"><title>Trace ${this.runId}</title>
<style>body{font:13px/1.5 -apple-system,BlinkMacSystemFont,Segoe UI,sans-serif;margin:24px;color:#111}h1{font-size:18px}table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #e5e5e5;padding:6px 8px;vertical-align:top;text-align:left}th{background:#fafafa;position:sticky;top:0}.impl{color:#666;font-family:ui-monospace,monospace;font-size:11px}.err{color:#b00020;font-family:ui-monospace,monospace;font-size:11px}tr.error td{background:#fff4f4}pre{white-space:pre-wrap;max-height:320px;overflow:auto;background:#f7f7f7;padding:8px;border-radius:6px;font-size:11px}details{margin-top:4px}.meta{color:#666;margin-bottom:12px}</style>
<h1>Pipeline trace ${this.runId}</h1><div class="meta">trace_id ${this.traceId} · ${this.events.length} spans · started ${this.startedAt}</div>
<table><thead><tr><th>#</th><th>stage</th><th>parent</th><th>duration</th><th>status</th><th>detail</th></tr></thead><tbody>${rows}</tbody></table>`);
    function escapeHtml(value) {
      return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }
    writeFileSync(join(this.dir, "summary.json"), JSON.stringify({ run_id: this.runId, trace_id: this.traceId, stages, ...summary }, null, 2) + "\n");
    return this.dir;
  }
}
