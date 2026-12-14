import { AsyncLocalStorage } from "node:async_hooks";
import { throwIfJobAborted, withJob } from "./abort";
import { askClaude, claudeError, claudeReady, jsonOnly } from "./claude";
import { config } from "./config";
import { newUsage, type Usage } from "./types";

/**
 * Every AI text call in the engine goes through generate(): Claude first (engine/claude.ts, when ANTHROPIC_API_KEY is
 * set), then Groq's OpenAI-compatible chat API (GROQ_PLANNER_MODEL, then GROQ_FALLBACK_MODEL), with a deadline per
 * attempt, so a slow, busy, rate-limited, declining or retired model never fails an edit. When every model fails, the
 * caller falls back to the rule-based editor. Only text is sent here (the moment list, the transcript, the chat
 * request); clips are viewed from small contact sheets (engine/analyze-vision.ts).
 */

/** How hard the model reasons before answering: low for lookups and translation, medium for planning an edit. */
export const ThinkingLevel = { LOW: "low", MEDIUM: "medium" } as const;
export type ThinkingLevel = (typeof ThinkingLevel)[keyof typeof ThinkingLevel];

/**
 * What a call is for, which picks the Claude model: "plan" a new edit or direct it (CLAUDE_PRO_MODEL on Pro, else
 * CLAUDE_PLANNER_MODEL); "edit", a chat change the AI editor makes step by step (CLAUDE_EDITOR_MODEL, Sonnet 5.5 unless set; off =
 * as "plan"); "chat", a change the one-shot chat planner makes (CLAUDE_PRO_MODEL on every plan); "quick", translation and
 * other small jobs (CLAUDE_PLANNER_MODEL). Opus 5.5 unless set, except "edit".
 */
export type AiTask = "plan" | "edit" | "chat" | "quick";
/** The running job's plan, as far as the AI is concerned. */
export type AiTier = "standard" | "pro";

const tiers = new AsyncLocalStorage<AiTier>();
/** Run fn with `tier` as the plan for every AI call it makes (the worker sets it per job; elsewhere it's standard). */
export const withAiTier = <T>(tier: AiTier, fn: () => Promise<T>): Promise<T> => tiers.run(tier, fn);

const usable = (model: string) => (model && model !== "off" ? model : null);
/** The Claude model for a task on a plan; null when Claude isn't set up or that model is switched off. */
export function claudeModelFor(task: AiTask, tier: AiTier = tiers.getStore() ?? "standard"): string | null {
  if (!claudeReady()) return null;
  const planner = usable(config.claudePlannerModel);
  const pro = usable(config.claudeProModel) ?? planner;
  if (task === "edit") return usable(config.claudeEditorModel) ?? (tier === "pro" ? pro : planner);
  return task === "chat" || (task === "plan" && tier === "pro") ? pro : planner;
}

/** Some AI can plan an edit or a chat change (else the rule-based editor does it all). */
export const aiReady = () => Boolean(config.groqKey || claudeModelFor("plan") || claudeModelFor("chat"));

export interface GenerateRequest {
  /** What it's for: picks the Claude model. */
  task: AiTask;
  /** The prompt. */
  contents: string;
  config?: {
    /** "application/json" asks for a JSON answer. */
    responseMimeType?: "application/json";
    /** The answer's JSON schema, best effort (optional fields allowed); callers validate the JSON with zod either way. */
    responseJsonSchema?: Record<string, unknown>;
    /** Groq only (Claude's current models take no sampling settings). */
    temperature?: number;
    seed?: number;
  };
  thinking: ThinkingLevel;
  /** Give up on one model after this long and try the next (a stuck request otherwise hangs the whole edit). */
  timeoutMs: number;
  /** Try at most this many models (a quicker give-up when another way to finish the job exists). */
  maxAttempts?: number;
  /** Where the tokens are counted: every billed attempt, also one whose answer couldn't be used. */
  usage?: Usage;
}

export interface AiResponse {
  text: string;
}

export async function generate(req: GenerateRequest): Promise<{ res: AiResponse; model: string }> {
  const claude = claudeModelFor(req.task);
  const groq = config.groqKey ? [...new Set([config.groqPlannerModel, ...config.groqFallbackModels])] : [];
  const attempts = [...(claude ? [{ model: claude, claude: true }] : []), ...groq.map((model) => ({ model, claude: false }))].slice(0, req.maxAttempts ?? Infinity);
  if (!attempts.length) throw new AiUnavailable(["no AI key configured"]);
  const usage = req.usage ?? newUsage();
  const failures: string[] = [];
  for (const attempt of attempts) {
    // Past the job's deadline: no point asking the next model.
    throwIfJobAborted();
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), req.timeoutMs);
    const signal = withJob(abort.signal) ?? abort.signal;
    try {
      const text = attempt.claude ? await callClaude(req, attempt.model, signal, usage) : await callGroq(req, attempt.model, signal, usage);
      if (failures.length) console.warn(`[ai] ${req.task}: ${failures.join("; ")}; ${attempt.model} answered`);
      usage.ai.push(`${req.task} ${attempt.model}`);
      return { res: { text }, model: attempt.model };
    } catch (e) {
      throwIfJobAborted();
      failures.push(`${attempt.model}: ${abort.signal.aborted ? `no answer within ${Math.round(req.timeoutMs / 1000)}s` : describeError(e)}`);
    } finally {
      clearTimeout(timer);
    }
  }
  throw new AiUnavailable(failures);
}

/** Claude: the schema enforced by structured outputs, adaptive thinking at the request's effort. */
async function callClaude(req: GenerateRequest, model: string, signal: AbortSignal, usage: Usage): Promise<string> {
  const schema = req.config?.responseJsonSchema;
  // Room for the thinking and a long plan together (billing is by the tokens used, not this cap).
  const text = await askClaude({ model, text: req.contents, effort: req.thinking, schema, maxTokens: 32_000, signal }, usage);
  return schema || req.config?.responseMimeType === "application/json" ? jsonOnly(text) : text;
}

/** Groq's OpenAI-compatible chat completions. */
async function callGroq(req: GenerateRequest, model: string, signal: AbortSignal, usage: Usage): Promise<string> {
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
  usage.groqInputTokens += j.usage?.prompt_tokens ?? 0;
  usage.groqOutputTokens += j.usage?.completion_tokens ?? 0;
  const text = j.choices?.[0]?.message?.content ?? "";
  if (!text) throw new Error("Groq returned an empty answer");
  return text;
}

/** Every model failed. `quota` = they all ran out (rate limit, free-tier daily limit, billing), so retrying now won't help. */
export class AiUnavailable extends Error {
  readonly quota: boolean;
  constructor(readonly failures: string[]) {
    super(`AI unavailable — ${failures.join("; ")}`);
    this.quota = failures.length > 0 && failures.every((f) => /429|quota|RESOURCE_EXHAUSTED|rate.?limit|credit balance|billing/i.test(f));
  }
}

/** One readable line from an HTTP error (Groq's carry the whole JSON response as the message; Claude's are SDK errors). */
function describeError(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e);
  try {
    const j = JSON.parse(raw) as { error?: { code?: number | string; status?: string; type?: string; message?: string } };
    if (j.error) return `${j.error.code ?? ""} ${j.error.status ?? j.error.type ?? ""}: ${String(j.error.message ?? "").split("\n")[0]!.slice(0, 160)}`.trim();
  } catch {
    /* not JSON */
  }
  return claudeError(e);
}
