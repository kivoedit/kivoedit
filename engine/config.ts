import { existsSync } from "node:fs";
import { availableParallelism } from "node:os";
import path from "node:path";

let envLoaded = false;

/** Load `.env` from the current working directory once (Node's built-in loader, no dependency). */
export function loadEnv(): void {
  if (envLoaded) return;
  envLoaded = true;
  const file = path.resolve(process.cwd(), ".env");
  if (existsSync(file)) process.loadEnvFile(file);
}

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v);
  return Number.isFinite(n) && v !== undefined && v !== "" ? n : fallback;
};

/** Claude's list prices, $ per 1M tokens [input, output], by model family (CLAUDE_<FAMILY>_INPUT_PRICE / _OUTPUT_PRICE override). */
const CLAUDE_PRICES = { haiku: [0.1, 0.5], sonnet: [2, 10], opus: [4, 20], fable: [8, 40] } as const;
/** A cached prompt read back, as a share of the input price: Haiku 5.5 0.1×, Sonnet and Opus 5.5 0.05×, Fable 5.2 0.025×. */
const CLAUDE_CACHE_READ = { haiku: 0.1, sonnet: 0.05, opus: 0.05, fable: 0.025 } as const;

/** All engine settings come from env vars so the same code runs locally, in the worker and in Docker. */
export const config = {
  /** Claude (Anthropic), the main AI: views the clips and plans every edit and chat change (engine/claude.ts). */
  get anthropicKey() {
    return (process.env.ANTHROPIC_API_KEY ?? "").trim();
  },
  /**
   * The Claude Console workspace (wrkspc_…) every call runs in. Needed only for a key that isn't scoped to a workspace
   * (sk-ant-usr…): Anthropic answers 400 without it. A workspace key (sk-ant-api03…) leaves this unset.
   */
  get anthropicWorkspace() {
    return (process.env.ANTHROPIC_WORKSPACE_ID ?? "").trim();
  },
  /**
   * Plans and directs edits on Agent, Creator and the $1 trial, makes their chat changes step by step (AI_EDITOR), and does the
   * quick jobs (caption translation). Opus 5.5 by default: the director edits each style with its skill. off = Groq
   * plans.
   */
  get claudePlannerModel() {
    return process.env.CLAUDE_PLANNER_MODEL || "claude-opus-5-5";
  },
  /** Views each clip from contact sheets of its frames (Haiku 5.5: a quick look). off = Groq's vision model views them. */
  get claudeVisionModel() {
    return process.env.CLAUDE_VISION_MODEL || "claude-haiku-5-5";
  },
  /**
   * Plans, directs and changes edits on Pro, and makes every chat change the one-shot chat planner makes, on every plan.
   * Opus 5.5 by default. off = these use CLAUDE_PLANNER_MODEL.
   */
  get claudeProModel() {
    return process.env.CLAUDE_PRO_MODEL || "claude-opus-5-5";
  },
  /**
   * Makes the chat changes of KivoEdit's AI editor on every plan: Sonnet 5.5 by default, while first edits stay on the
   * planning model (Opus). Measured 13 December 2026 on the same three cuts: Sonnet 5.5 made the same cuts as Opus 5.5
   * for half the cost ($0.027 against $0.055 a change). off = the model that plans (the planner model, the Pro model on
   * Pro).
   */
  get claudeEditorModel() {
    return process.env.CLAUDE_EDITOR_MODEL || "claude-sonnet-5-5";
  },
  /**
   * KivoEdit's AI editor (engine/agent-tools.ts): Claude makes chat changes step by step with editing tools, on
   * CLAUDE_EDITOR_MODEL when set, else the planner model (the Pro model on Pro). off = the one-shot chat planner makes
   * them, as before.
   */
  get aiEditor() {
    return process.env.AI_EDITOR !== "off";
  },
  /**
   * KivoEdit's director: on a first edit of someone talking, Claude (the planner model) makes the planners' draft a
   * finished edit in the template's style with that style's editing skill (engine/editor-skills), then checks the
   * render and fixes what it sees. On by default for every such first edit (when Claude is set up); off = only when a
   * job asks for it.
   */
  get aiDirector() {
    return process.env.AI_DIRECTOR !== "off";
  },
  /** Most the director may spend on Claude for one first edit, the check included (dollars). */
  get directorUsd() {
    const v = Number(process.env.AI_DIRECTOR_USD);
    return Number.isFinite(v) && v > 0 ? v : 1;
  },
  /** How hard the director thinks: low, medium, high (the default) or xhigh. */
  get directorEffort(): "low" | "medium" | "high" | "xhigh" {
    const v = process.env.AI_DIRECTOR_EFFORT;
    return v === "low" || v === "medium" || v === "xhigh" ? v : "high";
  },
  /** Groq: captions (Whisper) always; viewing and planning when Claude isn't set up or can't answer. */
  get groqKey() {
    return process.env.GROQ_API_KEY ?? "";
  },
  /** Plans the edit from text: the moment list, the transcript, the chat request. */
  get groqPlannerModel() {
    return process.env.GROQ_PLANNER_MODEL || "openai/gpt-oss-120b";
  },
  /** Tried in order when the planner is slow, busy, out of quota or retired (comma-separated in GROQ_FALLBACK_MODEL). */
  get groqFallbackModels(): string[] {
    return (process.env.GROQ_FALLBACK_MODEL || "openai/gpt-oss-20b")
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean);
  },
  /** Vision model on Groq that views each clip from contact sheets of its frames. VISION_MODEL=off: FFmpeg only. */
  get visionModel() {
    return process.env.VISION_MODEL || "qwen/qwen3.8-27b";
  },
  get ffmpeg() {
    return process.env.FFMPEG_PATH || "ffmpeg";
  },
  get ffprobe() {
    return process.env.FFPROBE_PATH || "ffprobe";
  },
  get workDir() {
    return path.resolve(/*turbopackIgnore: true*/ process.env.VOLT_WORK_DIR || ".volt");
  },
  get fontsDir() {
    // Bundled open-license fonts live in public/fonts (also served to the browser for exact previews).
    if (process.env.FONTS_DIR) return path.resolve(/*turbopackIgnore: true*/ process.env.FONTS_DIR);
    const pub = path.resolve(/*turbopackIgnore: true*/ "public/fonts");
    return existsSync(pub) ? pub : path.resolve(/*turbopackIgnore: true*/ "assets/fonts");
  },
  get musicDir() {
    return path.resolve(/*turbopackIgnore: true*/ process.env.MUSIC_DIR || "assets/music");
  },
  /** Stock footage for AI B-roll: free keys from pexels.com/api and pixabay.com/api/docs. */
  get pexelsKey() {
    return process.env.PEXELS_API_KEY ?? "";
  },
  get pixabayKey() {
    return process.env.PIXABAY_API_KEY ?? "";
  },
  /** A folder of the user's own B-roll clips (file names are the search words), used before any stock site. */
  get brollDir() {
    return process.env.BROLL_DIR ? path.resolve(/*turbopackIgnore: true*/ process.env.BROLL_DIR) : "";
  },
  /**
   * The CPUs the worker may use. Set VOLT_CPUS when that is fewer than the machine has: a container's CPU limit
   * (compose `cpus:`) is invisible to Node, which then sizes thread pools for the whole host.
   */
  get cpus() {
    return Math.max(1, Math.floor(num(process.env.VOLT_CPUS, availableParallelism())));
  },
  get concurrency() {
    // Shots render in parallel: half the CPUs (2–6) unless VOLT_CONCURRENCY says otherwise.
    return Math.max(1, num(process.env.VOLT_CONCURRENCY, Math.max(2, Math.min(6, Math.floor(this.cpus / 2)))));
  },
  prices: {
    get whisperPerHour() {
      return num(process.env.GROQ_WHISPER_PRICE_PER_HOUR, 0.04);
    },
    get groqInput() {
      return num(process.env.GROQ_LLM_INPUT_PRICE, 0.15);
    },
    get groqOutput() {
      return num(process.env.GROQ_LLM_OUTPUT_PRICE, 0.6);
    },
    /**
     * A Claude model's $ per 1M tokens, by family; an unknown model is priced like Opus (an estimate on the high side).
     * cacheRead: a cached prompt read back; writing one to the cache costs 1.25× input (5-minute entries).
     */
    claude(model: string): { input: number; output: number; cacheRead: number } {
      const family = /haiku/.test(model) ? "haiku" : /sonnet/.test(model) ? "sonnet" : /fable|mythos/.test(model) ? "fable" : "opus";
      const [input, output] = CLAUDE_PRICES[family];
      const key = family.toUpperCase();
      const inputPrice = num(process.env[`CLAUDE_${key}_INPUT_PRICE`], input);
      return { input: inputPrice, output: num(process.env[`CLAUDE_${key}_OUTPUT_PRICE`], output), cacheRead: inputPrice * CLAUDE_CACHE_READ[family] };
    },
  },
};
