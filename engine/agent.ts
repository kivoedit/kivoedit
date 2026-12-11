import type Anthropic from "@anthropic-ai/sdk";
import { throwIfJobAborted, withJob } from "./abort";
import { claudeTurn } from "./claude";
import type { Usage } from "./types";

/**
 * A conversation in which Claude uses tools, run here in the worker on the Messages API (not a hosted agent): our tools
 * act on our own files and engine. Claude asks for tools, `act` runs them, their results go back, and so on until a
 * tool ends the conversation. Hard limits on steps, time and cost: past one it stops (AgentStopped), and the caller
 * falls back to the one-shot planners.
 *
 * The system prompt and the tools are cached (a breakpoint on the system prompt), and so is the conversation as it
 * grows (automatic caching), so each step reads what came before at a tenth of the price or less.
 */

export type Message = Anthropic.Beta.BetaMessageParam;
export type ToolCall = Anthropic.Beta.BetaToolUseBlock;
export type ToolResult = Anthropic.Beta.BetaToolResultBlockParam;
export type Tool = Anthropic.Beta.BetaTool;

export interface AgentLimits {
  /** Requests to Claude. */
  steps: number;
  /** Milliseconds for the whole run. */
  ms: number;
  /** Dollars of Claude for the whole run, counted in `usage` as it goes. */
  usd: number;
}

export interface AgentSpec<T> {
  model: string;
  system: string;
  tools: Tool[];
  effort: "low" | "medium" | "high" | "xhigh";
  /** Room for one step's thinking and tool calls (default 16,000; requests aren't streamed, so at most about 20,000). */
  maxTokens?: number;
  limits: AgentLimits;
  usage: Usage;
  /**
   * Runs one turn's tool calls (Claude may ask for several at once) and returns a result for each, in the same order.
   * `done` ends the conversation with the agent's answer; the results are recorded all the same, so it can go on.
   */
  act: (calls: ToolCall[], turn: { step: number }) => Promise<{ results: ToolResult[]; done?: T }>;
}

export class AgentStopped extends Error {
  constructor(
    public readonly why: "steps" | "time" | "cost" | "refusal" | "cut_off" | "idle",
    message: string,
  ) {
    super(message);
    this.name = "AgentStopped";
  }
}

/** Room for one step's thinking and tool calls. */
const MAX_TOKENS = 16_000;

/**
 * Run the conversation in `messages` (it ends with a user message) until a tool ends it. `messages` grows as it runs:
 * to go on later, add to its last message (the tool results, not yet sent) and call again.
 */
export async function runAgent<T>(spec: AgentSpec<T>, messages: Message[]): Promise<{ done: T; steps: number }> {
  const started = Date.now();
  const spentBefore = spec.usage.claudeUsd;
  let nudged = false;
  for (let step = 1; ; step++) {
    throwIfJobAborted();
    const spent = spec.usage.claudeUsd - spentBefore;
    if (spent >= spec.limits.usd) throw new AgentStopped("cost", `spent $${spent.toFixed(3)}, over its $${spec.limits.usd} limit`);
    if (step > spec.limits.steps) throw new AgentStopped("steps", `didn't finish in ${spec.limits.steps} steps`);
    const left = spec.limits.ms - (Date.now() - started);
    if (left <= 0) throw new AgentStopped("time", `didn't finish in ${Math.round(spec.limits.ms / 1000)} s`);
    // The last step: say so, so it finishes with what it has rather than being stopped.
    if (step === spec.limits.steps && step > 1) addToLast(messages, { type: "text", text: "This is your last step: call finish now." });

    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), left);
    let msg: Anthropic.Beta.BetaMessage;
    try {
      msg = await claudeTurn(
        {
          model: spec.model,
          max_tokens: Math.min(spec.maxTokens ?? MAX_TOKENS, 20_000),
          system: [{ type: "text", text: spec.system, cache_control: { type: "ephemeral" } }],
          tools: spec.tools,
          tool_choice: { type: "auto" },
          thinking: { type: "adaptive" },
          output_config: { effort: spec.effort },
          cache_control: { type: "ephemeral" },
          messages,
        },
        spec.usage,
        withJob(timeout.signal) ?? timeout.signal,
      );
    } catch (e) {
      throwIfJobAborted();
      if (timeout.signal.aborted) throw new AgentStopped("time", `didn't finish in ${Math.round(spec.limits.ms / 1000)} s`);
      throw e;
    } finally {
      clearTimeout(timer);
    }
    if (msg.stop_reason === "refusal") throw new AgentStopped("refusal", `Claude declined${msg.stop_details?.category ? ` (${msg.stop_details.category})` : ""}`);
    if (msg.stop_reason === "max_tokens" || msg.stop_reason === "model_context_window_exceeded") throw new AgentStopped("cut_off", `its answer was cut off (${msg.stop_reason})`);
    messages.push({ role: "assistant", content: msg.content });

    // After a server-side fallback the turn is what follows the last switch; a call made before it isn't run.
    const switched = msg.content.findLastIndex((b) => b.type === "fallback");
    const calls = msg.content.filter((b): b is ToolCall => b.type === "tool_use");
    const live = calls.filter((c) => msg.content.indexOf(c) > switched);
    if (!live.length) {
      if (calls.length || nudged) throw new AgentStopped("idle", "answered without using its tools");
      nudged = true;
      messages.push({ role: "user", content: [{ type: "text", text: "Use your tools: make the change, then call finish. If it can't be done, call finish and say why." }] });
      continue;
    }
    const { results, done } = await spec.act(live, { step });
    const skipped: ToolResult[] = calls.filter((c) => !live.includes(c)).map((c) => ({ type: "tool_result", tool_use_id: c.id, content: "Not run: another model took over this turn.", is_error: true }));
    messages.push({ role: "user", content: [...skipped, ...results] });
    if (done !== undefined) return { done, steps: step };
  }
}

/** Add a block to the conversation's last message (a user turn not sent yet). */
export function addToLast(messages: Message[], ...blocks: Anthropic.Beta.BetaContentBlockParam[]) {
  const last = messages.at(-1);
  if (!last || last.role !== "user") throw new Error("The conversation doesn't end with a user turn");
  last.content = [...(typeof last.content === "string" ? [{ type: "text" as const, text: last.content }] : last.content), ...blocks];
}
