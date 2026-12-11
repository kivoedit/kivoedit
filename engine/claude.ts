import Anthropic from "@anthropic-ai/sdk";
import { config } from "./config";
import type { Usage } from "./types";

/**
 * Claude (Anthropic) is KivoEdit's main AI when ANTHROPIC_API_KEY is set: it views the clips from contact sheets
 * (engine/analyze-vision.ts) and plans every edit and chat change (engine/ai.ts). Groq stays for captions (Whisper,
 * Claude has no audio input) and is the fallback whenever Claude isn't set up, is slow or busy, or declines.
 *
 * Plans come back as JSON enforced by structured outputs (output_config.format); a schema the API can't compile is
 * asked for in words instead. Thinking is adaptive at a low or medium effort, so answers stay quick.
 */

export interface ClaudeAsk {
  model: string;
  text: string;
  /** JPEG images, shown before the text. */
  images?: Buffer[];
  effort: "low" | "medium";
  /** The answer's JSON schema: enforced when the API can compile it (strictSchema), else only asked for. */
  schema?: Record<string, unknown>;
  /** Room for the thinking and the answer together. */
  maxTokens: number;
  signal?: AbortSignal;
}

export const claudeReady = () => Boolean(config.anthropicKey);

let shared: { key: string; client: Anthropic } | null = null;
function client(): Anthropic {
  const key = config.anthropicKey;
  // Our own deadline aborts a slow call (the timeout only spares the SDK's streaming heuristic); one quick retry for a
  // dropped connection or an overloaded moment, after which Groq takes over.
  if (shared?.key !== key) shared = { key, client: new Anthropic({ apiKey: key, authToken: null, maxRetries: 1, timeout: 10 * 60_000 }) };
  return shared.client;
}

/** Models that take the server-side fallback (a declined request is retried on another model in the same call). Haiku has none. */
const SERVER_FALLBACK = /^claude-(sonnet-5-5|opus-5|fable-5|mythos-5)/;

/** Ask Claude; its answer as text. Throws when it declines, is cut off or fails, so the caller can try Groq. */
export async function askClaude(a: ClaudeAsk, usage: Usage): Promise<string> {
  const format = a.schema ? strictSchema(a.schema) : null;
  const images = (a.images ?? []).map((img) => ({ type: "image" as const, source: { type: "base64" as const, media_type: "image/jpeg" as const, data: img.toString("base64") } }));
  const send = (enforce: boolean) => {
    const enforced = enforce && format;
    // A schema the API doesn't enforce goes in the prompt, so the shape is still known.
    const text = a.schema && !enforced ? `${a.text}\n\nReply with only a JSON object that matches this JSON schema:\n${JSON.stringify(a.schema)}` : a.text;
    return client().beta.messages.create(
      {
        model: a.model,
        max_tokens: a.maxTokens,
        thinking: { type: "adaptive" },
        output_config: { effort: a.effort, ...(enforced ? { format: { type: "json_schema" as const, schema: enforced } } : {}) },
        messages: [{ role: "user", content: [...images, { type: "text" as const, text }] }],
        ...(SERVER_FALLBACK.test(a.model) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      },
      { signal: a.signal },
    );
  };
  let msg: Anthropic.Beta.BetaMessage;
  try {
    msg = await send(true);
  } catch (e) {
    // A schema the grammar compiler won't take ("too complex", an unsupported keyword): ask for the JSON in words.
    if (!format || !(e instanceof Anthropic.BadRequestError) || !/schema|output_config|format|grammar/i.test(e.message)) throw e;
    msg = await send(false);
  }
  countClaude(usage, a.model, msg.usage);
  if (msg.stop_reason === "refusal") throw new Error(`Claude declined${msg.stop_details?.category ? ` (${msg.stop_details.category})` : ""}`);
  if (msg.stop_reason === "max_tokens" || msg.stop_reason === "model_context_window_exceeded") throw new Error(`Claude's answer was cut off (${msg.stop_reason})`);
  // After a server-side fallback the answer is what follows the last switch point.
  const after = msg.content.slice(msg.content.findLastIndex((b) => b.type === "fallback") + 1);
  const text = after
    .flatMap((b) => (b.type === "text" ? [b.text] : []))
    .join("")
    .trim();
  if (!text) throw new Error("Claude returned an empty answer");
  return text;
}

/** Count a call's tokens and their price (every Claude model has its own rate, so each call is priced as it's made). */
export function countClaude(usage: Usage, model: string, u: { input_tokens: number; output_tokens: number; cache_creation_input_tokens?: number | null; cache_read_input_tokens?: number | null }) {
  // No request sets cache_control, so the cache fields stay empty; if one ever does, they're priced as plain input.
  const input = u.input_tokens + (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
  usage.claudeInputTokens += input;
  usage.claudeOutputTokens += u.output_tokens;
  usage.claudeUsd += claudeCost(model, input, u.output_tokens);
}

/** Dollars for one call. Haiku bills a prompt over 100K tokens at five times its rate, both ways. */
export function claudeCost(model: string, inputTokens: number, outputTokens: number): number {
  const p = config.prices.claude(model);
  const long = /haiku/.test(model) && inputTokens > 100_000 ? 5 : 1;
  return ((inputTokens * p.input + outputTokens * p.output) * long) / 1e6;
}

/** Keywords structured outputs reject: number, string and array bounds (minItems is allowed at 0 or 1). */
const UNSUPPORTED = new Set(["$schema", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf", "minLength", "maxLength", "maxItems", "uniqueItems", "minProperties", "maxProperties"]);
/** The API's limits across one request's schemas. */
const MAX_OPTIONAL = 24;
const MAX_UNIONS = 16;

/**
 * A caller's best-effort JSON schema in the form structured outputs take: every object closed
 * (additionalProperties: false) and the unsupported bounds left out (the descriptions still give them, and callers
 * validate with zod). null when it has more optional fields or unions than the API compiles: the JSON is then only
 * asked for.
 */
export function strictSchema(schema: Record<string, unknown>): Record<string, unknown> | null {
  let optional = 0;
  let unions = 0;
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (!node || typeof node !== "object") return node;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(node)) {
      if (UNSUPPORTED.has(k) || (k === "minItems" && typeof v === "number" && v > 1) || (k === "enum" && Array.isArray(v) && !v.length)) continue;
      // Property names are data, not keywords: a field called "minimum" stays.
      out[k] = (k === "properties" || k === "$defs" || k === "definitions") && v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([name, s]) => [name, walk(s)])) : walk(v);
    }
    if (out.type === "object" || out.properties) {
      out.additionalProperties = false;
      const required = new Set(Array.isArray(out.required) ? (out.required as string[]) : []);
      optional += Object.keys((out.properties as object | undefined) ?? {}).filter((p) => !required.has(p)).length;
    }
    if (out.anyOf || Array.isArray(out.type)) unions++;
    return out;
  };
  const out = walk(schema) as Record<string, unknown>;
  return optional <= MAX_OPTIONAL && unions <= MAX_UNIONS ? out : null;
}

/** The JSON object in an answer that may wrap it in a code fence or a sentence (structured answers are already bare). */
export function jsonOnly(text: string): string {
  const body = text.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  const a = body.indexOf("{");
  const b = body.lastIndexOf("}");
  return a !== -1 && b > a ? body.slice(a, b + 1) : body;
}

/** One readable line from a Claude error: "429 rate_limit_error: …", "401 authentication_error: …". */
export function claudeError(e: unknown): string {
  if (e instanceof Anthropic.APIError && e.status) {
    const body = e.error as { error?: { type?: string; message?: string } } | undefined;
    const type = body?.error?.type ?? "";
    const message = body?.error?.message ?? e.message;
    return `${e.status} ${type}: ${String(message).split("\n")[0]!.slice(0, 160)}`.trim();
  }
  return (e instanceof Error ? e.message : String(e)).slice(0, 200);
}
