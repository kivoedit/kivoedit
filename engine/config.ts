import { existsSync } from "node:fs";
import { cpus } from "node:os";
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

/** All engine settings come from env vars so the same code runs locally, in the worker and in Docker. */
export const config = {
  get geminiKey() {
    return process.env.GEMINI_API_KEY ?? "";
  },
  get geminiModel() {
    // Stable Flash model (Nov 2026). Cheaper alternatives: gemini-3.5-flash-lite, gemini-3-flash-preview (legacy).
    return process.env.GEMINI_MODEL || "gemini-3.8-flash";
  },
  get plannerModel() {
    return process.env.PLANNER_MODEL || this.geminiModel;
  },
  /**
   * Who plans the edit from text (moment list, transcript, chat request). "groq" = gpt-oss on Groq: ~5x cheaper than
   * Gemini, very fast, generous free tier. "gemini" = Gemini first. Either way the other one is the fallback.
   * Watching footage always needs Gemini (video understanding).
   */
  get plannerProvider(): "gemini" | "groq" {
    return process.env.PLANNER_PROVIDER === "groq" ? "groq" : "gemini";
  },
  get groqPlannerModel() {
    return process.env.GROQ_PLANNER_MODEL || "openai/gpt-oss-120b";
  },
  /** Tried in order when the main model is slow, busy, out of quota or retired (comma-separated in GEMINI_FALLBACK_MODEL). */
  get geminiFallbackModels(): string[] {
    return (process.env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash,gemini-3.5-flash-lite")
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean);
  },
  get groqKey() {
    return process.env.GROQ_API_KEY ?? "";
  },
  /**
   * Vision model on Groq that "watches" clips from contact sheets of frames: fast and reliable, used when Gemini is
   * slow, out of quota or not set up. VISION_MODEL=off turns it off.
   */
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
  /** ElevenLabs: AI sound effects (and optionally voice isolation). Any paid plan allows commercial use. */
  get elevenLabsKey() {
    return process.env.ELEVENLABS_API_KEY ?? "";
  },
  /** Text-to-sound model (v2 is retired on 2027-03-01). */
  get sfxModel() {
    return process.env.ELEVENLABS_SFX_MODEL || "eleven_text_to_sound_v3";
  },
  /** SFX_AI=off keeps every edit on the library sounds even with an ElevenLabs key. */
  get sfxAi() {
    return process.env.SFX_AI !== "off";
  },
  /** Most AI-made sounds in one edit (each new prompt costs ~200 ElevenLabs credits; repeats are cached). */
  get sfxAiMax() {
    return Math.max(0, num(process.env.SFX_AI_MAX, 3));
  },
  /** VOICE_ISOLATION=elevenlabs cleans talking clips with ElevenLabs' voice isolator (about $0.12 a minute of source). */
  get voiceIsolation(): "off" | "elevenlabs" {
    return process.env.VOICE_ISOLATION === "elevenlabs" && this.elevenLabsKey ? "elevenlabs" : "off";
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
  get concurrency() {
    // Shots render in parallel: half the CPU cores (2–6) unless VOLT_CONCURRENCY says otherwise.
    return Math.max(1, num(process.env.VOLT_CONCURRENCY, Math.max(2, Math.min(6, Math.floor(cpus().length / 2)))));
  },
  prices: {
    get geminiInput() {
      return num(process.env.GEMINI_INPUT_PRICE, 0.75);
    },
    get geminiOutput() {
      return num(process.env.GEMINI_OUTPUT_PRICE, 3.75);
    },
    get whisperPerHour() {
      return num(process.env.GROQ_WHISPER_PRICE_PER_HOUR, 0.04);
    },
    get groqInput() {
      return num(process.env.GROQ_LLM_INPUT_PRICE, 0.15);
    },
    get groqOutput() {
      return num(process.env.GROQ_LLM_OUTPUT_PRICE, 0.6);
    },
  },
};
