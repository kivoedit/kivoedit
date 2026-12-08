import { GoogleGenAI, ThinkingLevel, type ContentListUnion, type GenerateContentConfig, type GenerateContentResponse } from "@google/genai";
import { throwIfJobAborted, withJob } from "./abort";
import { config } from "./config";
import type { Usage } from "./types";

export { ThinkingLevel };

/**
 * Every AI call in the engine goes through generate(): one request, a deadline per attempt, and a chain of
 * providers/models so a slow, busy, rate-limited or retired model never fails an edit.
 *  - Watching footage (video in the request) needs Gemini.
 *  - Planning from text (moment list, transcript, chat request) can also run on Groq's gpt-oss — about 5x cheaper
 *    than Gemini and much faster. PLANNER_PROVIDER decides who goes first; the other is the fallback.
 */

/**
 * How hard Gemini thinks before answering. Gemini 3+ models take a level (older ones use token budgets and reject
 * levels, so nothing is sent for them). Watching footage is perception — low thinking is faster and cheaper;
 * planning an edit is reasoning — medium gives better cuts without long waits.
 */
export function thinkingFor(model: string, level: ThinkingLevel) {
  return /^gemini-(3|4)/.test(model) ? { thinkingConfig: { thinkingLevel: level } } : {};
}

export interface GenerateRequest {
  /** The Gemini model to try first (fallbacks come from config). */
  model: string;
  contents: ContentListUnion;
  config?: Omit<GenerateContentConfig, "abortSignal" | "thinkingConfig">;
  thinking: ThinkingLevel;
  /** Give up on one model after this long and try the next (a stuck request otherwise hangs the whole edit). */
  timeoutMs: number;
  /** Try at most this many models (a quicker give-up when another way to finish the job exists). */
  maxAttempts?: number;
}

type Provider = "gemini" | "groq";
interface Attempt {
  provider: Provider;
  model: string;
}

function attemptsFor(req: GenerateRequest): Attempt[] {
  const gemini: Attempt[] = config.geminiKey ? [req.model, ...config.geminiFallbackModels].map((model) => ({ provider: "gemini", model })) : [];
  // Groq only reads text, so it can plan but can't watch footage.
  const groq: Attempt[] = typeof req.contents === "string" && config.groqKey ? [{ provider: "groq", model: config.groqPlannerModel }] : [];
  const ordered = config.plannerProvider === "groq" ? [...groq, ...gemini] : [...gemini, ...groq];
  const seen = new Set<string>();
  return ordered.filter((a) => !seen.has(`${a.provider}:${a.model}`) && seen.add(`${a.provider}:${a.model}`));
}

/**
 * A Gemini client whose every request gives up after `timeoutMs`. The SDK sets no timeout of its own (it even turns
 * off Node's), and file uploads take no abort signal, so without this a stalled connection waits forever.
 */
export function geminiClient(timeoutMs = 120_000) {
  return new GoogleGenAI({ apiKey: config.geminiKey, httpOptions: { timeout: timeoutMs } });
}

export async function generate(req: GenerateRequest): Promise<{ res: GenerateContentResponse; model: string; provider: Provider }> {
  const attempts = attemptsFor(req).slice(0, req.maxAttempts ?? Infinity);
  if (!attempts.length) throw new AiUnavailable(["no AI key configured"]);
  const failures: string[] = [];
  for (const { provider, model } of attempts) {
    // Past the job's deadline: no point asking the next model.
    throwIfJobAborted();
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), req.timeoutMs);
    const signal = withJob(abort.signal) ?? abort.signal;
    try {
      const res = provider === "groq" ? await callGroq(req, model, signal) : await callGemini(req, model, signal);
      return { res, model, provider };
    } catch (e) {
      throwIfJobAborted();
      failures.push(`${model}: ${abort.signal.aborted ? `no answer within ${Math.round(req.timeoutMs / 1000)}s` : describeError(e)}`);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new AiUnavailable(failures);
}

async function callGemini(req: GenerateRequest, model: string, signal: AbortSignal): Promise<GenerateContentResponse> {
  const ai = geminiClient(req.timeoutMs + 10_000);
  return ai.models.generateContent({ model, contents: req.contents, config: { ...req.config, ...thinkingFor(model, req.thinking), abortSignal: signal } });
}

/** Groq's OpenAI-compatible chat API, shaped like a Gemini response (only .text and .usageMetadata are used). */
async function callGroq(req: GenerateRequest, model: string, signal: AbortSignal): Promise<GenerateContentResponse> {
  const schema = req.config?.responseJsonSchema;
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${config.groqKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: req.contents as string }],
      temperature: req.config?.temperature ?? 0.6,
      ...(req.config?.seed !== undefined ? { seed: req.config.seed } : {}),
      ...(/gpt-oss/.test(model) ? { reasoning_effort: req.thinking === ThinkingLevel.LOW ? "low" : "medium" } : {}),
      max_completion_tokens: 16_000,
      // Best-effort schema (optional fields allowed); the caller validates the JSON with zod either way.
      ...(schema
        ? { response_format: { type: "json_schema", json_schema: { name: "volt_plan", schema } } }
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
  return { text, usageMetadata: { promptTokenCount: j.usage?.prompt_tokens ?? 0, candidatesTokenCount: j.usage?.completion_tokens ?? 0 } } as unknown as GenerateContentResponse;
}

/** Count tokens against the provider that answered (prices differ ~5x). */
export function addUsage(usage: Usage, provider: Provider, res: GenerateContentResponse) {
  const input = res.usageMetadata?.promptTokenCount ?? 0;
  const output = (res.usageMetadata?.candidatesTokenCount ?? 0) + (res.usageMetadata?.thoughtsTokenCount ?? 0);
  if (provider === "groq") {
    usage.groqInputTokens += input;
    usage.groqOutputTokens += output;
  } else {
    usage.geminiInputTokens += input;
    usage.geminiOutputTokens += output;
  }
}

/** Every provider/model failed. `quota` = they all ran out (free-tier daily limit or billing), so retrying now won't help. */
export class AiUnavailable extends Error {
  readonly quota: boolean;
  constructor(readonly failures: string[]) {
    super(`AI unavailable — ${failures.join("; ")}`);
    this.quota = failures.length > 0 && failures.every((f) => /429|quota|RESOURCE_EXHAUSTED|rate.?limit/i.test(f));
  }
}

/** One readable line from an SDK/HTTP error (they carry the whole JSON response as the message). */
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
