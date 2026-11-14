import { existsSync } from "node:fs";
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
    return process.env.GEMINI_MODEL || "gemini-3-flash-preview";
  },
  get plannerModel() {
    return process.env.PLANNER_MODEL || this.geminiModel;
  },
  get groqKey() {
    return process.env.GROQ_API_KEY ?? "";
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
    return path.resolve(/*turbopackIgnore: true*/ process.env.FONTS_DIR || "assets/fonts");
  },
  get musicDir() {
    return path.resolve(/*turbopackIgnore: true*/ process.env.MUSIC_DIR || "assets/music");
  },
  get concurrency() {
    return Math.max(1, num(process.env.VOLT_CONCURRENCY, 2));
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
  },
};
