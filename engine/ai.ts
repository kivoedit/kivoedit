import { throwIfJobAborted, withJob } from "./abort";
import { config } from "./config";
import type { Usage } from "./types";

/**
 * Every AI text call in the engine goes through generate(): one request to Groq's OpenAI-compatible chat API (gpt-oss
 * by default), a deadline per attempt, and a fallback model so a slow, busy, rate-limited or retired model never fails
 * an edit. Only text is sent here (the moment list, the transcript, the chat request); clips are viewed from small
 * contact sheets by the vision model (engine/analyze-vision.ts).
 */

/** How hard the model reasons before answering: low for lookups and translation, medium for planning an edit. */
export const ThinkingLevel = { LOW: "low", MEDIUM: "medium" } as const;
export type ThinkingLevel = (typeof ThinkingLevel)[keyof typeof ThinkingLevel];

export interface GenerateRequest {
  /** The prompt. */
  contents: string;
  config?: {
    /** "application/json" asks for a JSON answer. */
    responseMimeType?: "application/json";
    /** The answer's JSON schema, best effort (optional fields allowed); callers validate the JSON with zod either way. */
    responseJsonSchema?: Record<string, unknown>;
    temperature?: number;
    seed?: number;
  };
  thinking: ThinkingLevel;
  /** Give up on one model after this long and try the next (a stuck request otherwise hangs the whole edit). */
  timeoutMs: number;
  /** Try at most this many models (a quicker give-up when another way to finish the job exists). */
  maxAttempts?: number;
}

export interface AiResponse {
  text: string;
  inputTokens: number;
  outputTokens: number;
}

export async function generate(req: GenerateRequest): Promise<{ res: AiResponse; model: string }> {
  const models = config.groqKey ? [...new Set([config.groqPlannerModel, ...config.groqFallbackModels])].slice(0, req.maxAttempts ?? Infinity) : [];
  if (!models.length) throw new AiUnavailable(["no AI key configured"]);
  const failures: string[] = [];
  for (const model of models) {
    // Past the job's deadline: no point asking the next model.
    throwIfJobAborted();
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), req.timeoutMs);
    const signal = withJob(abort.signal) ?? abort.signal;
    try {
      return { res: await callGroq(req, model, signal), model };
    } catch (e) {
      throwIfJobAborted();
      failures.push(`${model}: ${abort.signal.aborted ? `no answer within ${Math.round(req.timeoutMs / 1000)}s` : describeError(e)}`);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new AiUnavailable(failures);
}

/** Groq's OpenAI-compatible chat completions. */
async function callGroq(req: GenerateRequest, model: string, signal: AbortSignal): Promise<AiResponse> {
  const schema = req.config?.responseJsonSchema;
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${config.groqKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: req.contents }],
      temperature: req.config?.temperature ?? 0.6,
      ...(req.config?.seed !== undefined ? { seed: req.config.seed } : {}),
      ...(/gpt-oss/.test(model) ? { reasoning_effort: req.thinking } : {}),
      max_completion_tokens: 16_000,
      ...(schema
        ? { response_format: { type: "json_schema", json_schema: { name: "kivo_plan", schema } } }
        : req.config?.responseMimeType === "application/json"
          ? { response_format: { type: "json_object" } }
          : {}),
    }),
    signal,
  });
  const body = await r.text();
  if (!r.ok) throw new Error(body);
  const j = JSON.parse(body) as { choices?: Array<{ message?: { content?: string } }>; usage?: { prompt_tokens?: number; completion_tokens?: number } };
  const text = j.choices?.[0]?.message?.content ?? "";
  if (!text) throw new Error("Groq returned an empty answer");
  return { text, inputTokens: j.usage?.prompt_tokens ?? 0, outputTokens: j.usage?.completion_tokens ?? 0 };
}

/** Count the tokens of an answer. */
export function addUsage(usage: Usage, res: AiResponse) {
  usage.groqInputTokens += res.inputTokens;
  usage.groqOutputTokens += res.outputTokens;
}

/** Every model failed. `quota` = they all ran out (free-tier daily limit or billing), so retrying now won't help. */
export class AiUnavailable extends Error {
  readonly quota: boolean;
  constructor(readonly failures: string[]) {
    super(`AI unavailable — ${failures.join("; ")}`);
    this.quota = failures.length > 0 && failures.every((f) => /429|quota|RESOURCE_EXHAUSTED|rate.?limit/i.test(f));
  }
}

/** One readable line from an HTTP error (they carry the whole JSON response as the message). */
function describeError(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e);
  try {
    const j = JSON.parse(raw) as { error?: { code?: number | string; status?: string; type?: string; message?: string } };
    if (j.error) return `${j.error.code ?? ""} ${j.error.status ?? j.error.type ?? ""}: ${String(j.error.message ?? "").split("\n")[0]!.slice(0, 160)}`.trim();
  } catch {
    /* not JSON */
  }
  return raw.slice(0, 200);
}
