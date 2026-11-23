// Instrumented Ollama client: the single boundary where every model request is captured.
// Records the *exact* outbound payload, the response, timings, token counts, and the source /
// knowledge context actually included — with secrets redacted — into a per-run trace.
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";

const KEY_PATTERN = /\bsk-[A-Za-z0-9_-]{8,}\b/g;
const PAIR_PATTERN = /\b(api[_-]?key|token|secret|password)\b\s*[=:]\s*["']?[^\s"',}]+/gi;
export const redact = (text) => String(text ?? "")
  .replace(KEY_PATTERN, "<redacted>")
  .replace(PAIR_PATTERN, (match, key) => `${key}=<redacted>`);
export export const approxTokens = (text) => Math.ceil(String(text ?? "").length / 4);

export function createTrace(dir) {
  mkdirSync(join(dir, "calls"), { recursive: true });
  let seq = 0;
  const stages = [];
  const path = join(dir, "trace.jsonl");
  writeFileSync(path, "");
  const emit = (entry) => appendFileSync(path, JSON.stringify(entry) + "\n");
  return {
    dir,
    startStage(name, parentStageId = null) {
      const id = `stage-${String(++seq).padStart(3, "0")}-${name}`;
      stages.push({ id, name, parentStageId, startedAt: new Date().toISOString() });
      emit({ type: "stage.start", id, name, parentStageId, at: new Date().toISOString() });
      return id;
    },
    endStage(id, detail = {}) {
      emit({ type: "stage.end", id, at: new Date().toISOString(), ...detail });
    },
    writeCall(record) {
      const name = `calls/${String(record.seq).padStart(3, "0")}-${record.stage}.json`;
      writeFileSync(join(dir, name), JSON.stringify(record, null, 1) + "\n");
      emit({ type: "model.call", id: record.id, stage: record.stage, parentStageId: record.parentStageId, file: name });
      return name;
    },
    stages,
  };
}

/**
 * @param {{url?:string, model:string, fetchImpl?:Function, trace:ReturnType<typeof createTrace>}} cfg
 */
export function createOllamaClient({ url = process.env.OLLAMA_URL ?? "http://127.0.0.1:11434", model, fetchImpl = fetch, trace }) {
  let n = 0;
  return {
    model,
    /**
     * @param {{stage:string, parentStageId?:string|null, system:string, user:string,
     *          options?:{numPredict?:number,temperature?:number,seed?:number,numCtx?:number},
     *          context?:{source?:Array<object>, knowledge?:Array<object>}, parse?:Function, label?:string}} call
     */
    async generate(call) {
      const { stage, system, user, context = {}, options = {} } = call;
      const settings = {
        temperature: options.temperature ?? 0,
        seed: options.seed ?? 1,
        num_predict: options.numPredict ?? 2600,
        num_ctx: options.numCtx ?? 8192,
      };
      const prompt = `<|im_start|>system\n${system}\n<|im_end|>\n<|im_start|>user\n${user}\n<|im_end|>\n<|im_start|>assistant\n`;
      const payload = { model, prompt, stream: false, options: settings };
      const seq = ++n;
      const id = `call-${String(seq).padStart(3, "0")}-${stage}`;
      const record = {
        id, seq, stage, parentStageId: call.parentStageId ?? null, label: call.label ?? null,
        endpoint: `${url}/api/generate`,
        payload: { ...payload, prompt: redact(prompt) },
        prompt: { system: redact(system), user: redact(user), chars: prompt.length, approxTokens: approxTokens(prompt) },
        settings,
        context: {
          source: (context.source ?? []).map((s) => ({
            id: s.id, provider: s.provider, sha256: s.source_sha256 ?? s.sha256 ?? null,
            path: s.source_path ?? s.path ?? null, excerptLines: s.excerpt_lines ?? null,
            excerpt: redact((s.excerpt ?? "").slice(0, 6000)), excerptChars: (s.excerpt ?? "").length,
            approxTokens: approxTokens(s.excerpt ?? ""), included: Boolean(s.excerpt),
            missing: !s.excerpt,
          })),
          knowledge: (context.knowledge ?? []).map((k) => ({
            id: k.id, title: k.title ?? null, body: redact(String(k.body ?? "").slice(0, 4000)),
            chars: (k.body ?? "").length, approxTokens: approxTokens(k.body ?? ""), included: Boolean(k.body),
            missing: !k.body,
          })),
          sourceCount: (context.source ?? []).length, knowledgeCount: (context.knowledge ?? []).length,
        },
        response: null, parsed: null, timing: null, error: null,
      };
      const started = Date.now();
      try {
        const res = await fetchImpl(record.endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
        if (!res || res.ok !== true) throw new Error(`ollama HTTP ${res?.status ?? "no response"}`);
        const body = await res.json();
        const raw = body.response ?? "";
        record.response = {
          raw: redact(raw), chars: raw.length, approxTokens: approxTokens(raw),
          done_reason: body.done_reason ?? null, eval_count: body.eval_count ?? null,
          prompt_eval_count: body.prompt_eval_count ?? null, total_duration_ns: body.total_duration ?? null,
        };
        if (call.parse) {
          try { record.parsed = call.parse(raw); } catch (error) { record.parsed = { error: String(error) }; }
        }
        record.timing = { startedAt: new Date(started).toISOString(), milliseconds: Date.now() - started };
        record.status = "ok";
        trace.writeCall(record);
        return { raw, parsed: record.parsed, callId: id, record };
      } catch (error) {
        record.error = String(error);
        record.status = "error";
        record.timing = { startedAt: new Date(started).toISOString(), milliseconds: Date.now() - started };
        trace.writeCall(record);
        throw error;
      }
    },
  };
}

/** Summarise a run for humans/tests: prompts present, context present, links to repairs. */
export function summariseTrace(dir) {
  const calls = [];
  const lines = readFileSyncSafe(join(dir, "trace.jsonl")).split("\n").filter(Boolean).map((l) => JSON.parse(l));
  for (const entry of lines) {
    if (entry.type === "model.call") {
      const rec = JSON.parse(readFileSyncSafe(join(dir, entry.file)));
      calls.push({ id: rec.id, stage: rec.stage, parentStageId: rec.parentStageId, status: rec.status,
        promptChars: rec.prompt?.chars ?? 0, promptSaved: Boolean(rec.prompt?.user), sourceIncluded: rec.context?.source?.filter((s) => s.included).length ?? 0,
        knowledgeIncluded: rec.context?.knowledge?.filter((k) => k.included).length ?? 0, responseChars: rec.response?.chars ?? 0 });
    }
  }
  return { calls, stages: lines.filter((l) => l.type === "stage.start").length };
}
function readFileSyncSafe(p) { try { return require("node:fs").readFileSync(p, "utf8"); } catch { return ""; } }
