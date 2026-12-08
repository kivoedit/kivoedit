import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { withJob } from "./abort";
import { analyzeHeuristic } from "./analyze-heuristic";
import { config } from "./config";
import { ffmpeg } from "./ffmpeg";
import { PROXY_FPS } from "./ingest";
import type { Asset, ClipAnalysis, Segment, Usage } from "./types";
import { clamp, mean, round3 } from "./util";

/**
 * Quick AI viewing without Gemini. Evenly spaced frames from the clip are numbered and packed into 3 x 3 contact
 * sheets, and a vision model on Groq reads them in about a second. It describes each frame, rates it and places the
 * subject, which is what the planner needs to pick moments, open on a real hook and crop around the subject. Still
 * frames can't show motion or sound, so FFmpeg's measurements from the basic analyzer (movement, exposure, colour,
 * audio) are merged in.
 *
 * Groq's free tier allows this model about 1,000 output tokens a minute, so a clip gets at most 12 frames, the reply
 * is compact (one short row per frame, ~300 tokens), calls go one at a time and a rate-limit answer is retried once
 * after the wait Groq asks for.
 */

const PER_SHEET = 9;
const MAX_FRAMES = 12;
const TIMEOUT_MS = 30_000;

/** One frame as the model reports it: [number, what, interest, quality, subjectX, subjectY, hook]. */
const num = (fallback: number) => z.coerce.number().catch(fallback);
const FrameRow = z.tuple([num(0), z.coerce.string().catch(""), num(0.4), num(0.6), num(0.5), num(0.5), num(0.3)]).rest(z.unknown());
const ReplySchema = z.object({ s: z.coerce.string().catch(""), f: z.array(z.unknown()).catch([]) });
interface Frame {
  i: number;
  what: string;
  interest: number;
  quality: number;
  subjectX: number;
  subjectY: number;
  hook: number;
  t: number;
}

/** Frame times for a clip: about one every two seconds (at most 12), at the middle of equal slices. */
export function frameTimes(duration: number): number[] {
  const count = clamp(Math.round(duration / 2), 4, MAX_FRAMES);
  const step = duration / count;
  return Array.from({ length: count }, (_, k) => round3(Math.min(duration - 0.05, (k + 0.5) * step)));
}

/** Numbered 3 x 3 contact sheets of the proxy at the given times (one FFmpeg run). */
export async function contactSheets(asset: Asset, proxy: string, times: number[], dir: string): Promise<string[]> {
  const portrait = asset.height >= asset.width;
  const [tw, th] = portrait ? [240, 426] : [400, 226];
  // Exactly one proxy frame per time (the proxy runs at a fixed rate, so frame n is at n / PROXY_FPS seconds).
  const pick = [...new Set(times.map((t) => Math.round(t * PROXY_FPS)))].map((n) => `eq(n,${n})`).join("+");
  // Numbers on the tiles, when a bundled font can be reached by a relative path (no drive letter to escape).
  const font = path.join(config.fontsDir, "Poppins-Bold.ttf");
  const rel = path.relative(dir, font).replace(/\\/g, "/");
  const label = existsSync(font) && !rel.includes(":") ? `,drawtext=fontfile='${rel}':text='%{eif\\:n+1\\:d}':x=8:y=8:fontsize=30:fontcolor=white:box=1:boxcolor=black@0.75:boxborderw=7` : "";
  await ffmpeg(
    [
      "-i",
      path.resolve(proxy),
      "-vf",
      `select='${pick}',scale=${tw}:${th}:force_original_aspect_ratio=decrease,pad=${tw}:${th}:(ow-iw)/2:(oh-ih)/2:black${label},tile=3x3:padding=6:color=white`,
      "-fps_mode",
      "vfr",
      "-frames:v",
      String(Math.ceil(times.length / PER_SHEET)),
      "-q:v",
      "5",
      "sheet%d.jpg",
    ],
    { cwd: dir },
  );
  return (await readdir(dir))
    .filter((f) => /^sheet\d+\.jpg$/.test(f))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))
    .map((f) => path.join(dir, f));
}

function prompt(asset: Asset, times: number[], labelled: boolean): string {
  return [
    "You help a professional short-form video editor (Reels, TikTok, Shorts).",
    `The images are contact sheets of ${times.length} frames from ONE raw phone clip (${asset.duration.toFixed(1)} s long), in reading order: left to right, top to bottom; sheet 1 holds frames 1-9, sheet 2 frames 10-18.${labelled ? " Each frame shows its number in the top-left corner." : ""}`,
    "For EVERY frame give one row: [frame number, what, interest, quality, subjectX, subjectY, hook]",
    "- what: what is happening, max 8 words, concrete (subject + action), e.g. 'man curls dumbbell, close-up'.",
    "- interest: 0-1, how well it would hold a viewer in a short video. Ordinary footage 0.3-0.6; only striking moments above 0.8.",
    "- quality: 0-1, sharpness and exposure. Blurry, dark, washed out, covered lens or pocket shots score low.",
    "- subjectX, subjectY: 0-1, centre of the main subject WITHIN THAT FRAME (0,0 = its top-left corner).",
    "- hook: 0-1, how well this frame would OPEN a reel: subject and action clear at once. Empty scenes, setup or getting ready score low.",
    "Numbers with one decimal. Also give a one-sentence summary of the clip as s.",
    'Reply with JSON only: {"s": "summary", "f": [[1, "what", 0.5, 0.8, 0.5, 0.4, 0.3], [2, "...", ...]]}',
  ].join("\n");
}

/** Vision calls share one rate limit, so they run one at a time (across clips and jobs in this process). */
let queue: Promise<unknown> = Promise.resolve();
function oneAtATime<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

async function callGroq(content: Array<Record<string, unknown>>, usage: Usage, json = true): Promise<{ wait?: number; reply?: string }> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.groqKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: config.visionModel, messages: [{ role: "user", content }], temperature: 0.2, max_completion_tokens: 700, ...(json ? { response_format: { type: "json_object" } } : {}) }),
      signal: withJob(abort.signal),
    });
    const body = await r.text();
    if (r.status === 429) return { wait: Number(r.headers.get("retry-after")) || 20 };
    if (!r.ok) {
      // Groq rejects JSON it can't validate but returns what the model wrote: often salvageable rows.
      const failed = (() => {
        try {
          return (JSON.parse(body) as { error?: { code?: string; failed_generation?: string } }).error;
        } catch {
          return undefined;
        }
      })();
      if (failed?.code === "json_validate_failed" && failed.failed_generation) return { reply: failed.failed_generation };
      throw new Error(body.slice(0, 300));
    }
    const j = JSON.parse(body) as { choices?: Array<{ message?: { content?: string } }>; usage?: { prompt_tokens?: number; completion_tokens?: number } };
    usage.groqInputTokens += j.usage?.prompt_tokens ?? 0;
    usage.groqOutputTokens += j.usage?.completion_tokens ?? 0;
    return { reply: j.choices?.[0]?.message?.content ?? "" };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Show the vision model some images with a question; its answer as text (JSON mode unless json is false). Calls go
 * one at a time, and a rate-limit answer is retried once after the wait Groq asks for (up to half a minute).
 */
export async function askVision(images: string[], text: string, usage: Usage, json = true): Promise<string> {
  if (!config.groqKey || config.visionModel === "off") throw new Error("no vision model set up");
  const content: Array<Record<string, unknown>> = [{ type: "text", text }];
  for (const f of images) content.push({ type: "image_url", image_url: { url: `data:image/jpeg;base64,${(await readFile(f)).toString("base64")}` } });
  return oneAtATime(async () => {
    let res = await callGroq(content, usage, json);
    if (res.wait !== undefined && res.wait <= 30) {
      await new Promise((r) => setTimeout(r, res.wait! * 1000 + 250));
      res = await callGroq(content, usage, json);
    }
    if (res.wait !== undefined) throw new Error("the vision model is rate limited right now");
    return res.reply ?? "";
  });
}

async function askGroq(images: string[], text: string, usage: Usage): Promise<{ summary: string; frames: Array<Omit<Frame, "t">> }> {
  const ask = (json: boolean) => askVision(images, text, usage, json);
  let reply = readReply(await ask(true));
  // Too little came back in the strict JSON mode: once more without it, read leniently.
  if (reply.frames.length < 3) {
    const again = readReply(await ask(false));
    if (again.frames.length > reply.frames.length) reply = again;
  }
  if (!reply.frames.length) throw new Error("the vision model's answer had no frames in it");
  return reply;
}

/** The model's answer, read leniently: proper JSON when it is, otherwise the frame rows picked out of the text. */
export function readReply(text: string): { summary: string; frames: Array<Omit<Frame, "t">> } {
  const toFrames = (rows: unknown[]) =>
    rows.flatMap((row) => {
      const r = FrameRow.safeParse(row);
      if (!r.success) return [];
      const [i, what, interest, quality, subjectX, subjectY, hook] = r.data;
      return [{ i, what, interest, quality, subjectX, subjectY, hook }];
    });
  const body = text.replace(/^```(?:json)?\s*|\s*```$/g, "").trim();
  const a = body.indexOf("{");
  const b = body.lastIndexOf("}");
  if (a !== -1 && b > a) {
    try {
      const parsed = ReplySchema.parse(JSON.parse(body.slice(a, b + 1).replace(/,\s*([}\]])/g, "$1")));
      const frames = toFrames(parsed.f);
      if (frames.length) return { summary: parsed.s, frames };
    } catch {
      /* not valid JSON: pick the rows out below */
    }
  }
  const rows = [...body.matchAll(/\[\s*(\d+)\s*,\s*"([^"]*)"\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\]/g)].map((m) => [
    Number(m[1]),
    m[2],
    Number(m[3]),
    Number(m[4]),
    Number(m[5]),
    Number(m[6]),
    Number(m[7]),
  ]);
  return { summary: body.match(/"s"\s*:\s*"([^"]*)"/)?.[1] ?? "", frames: toFrames(rows) };
}

/** Fold the frames that fall inside one measured segment into it: words and judgement from the model, motion from FFmpeg. */
function merge(seg: Segment, frames: Frame[]): Segment {
  const inside = frames.filter((f) => f.t >= seg.start && f.t < seg.end);
  const mid = (seg.start + seg.end) / 2;
  const use = inside.length ? inside : frames.length ? [frames.reduce((a, b) => (Math.abs(b.t - mid) < Math.abs(a.t - mid) ? b : a))] : [];
  if (!use.length) return seg;
  const best = use.reduce((a, b) => (b.interest + 0.3 * b.hook > a.interest + 0.3 * a.hook ? b : a));
  const weight = (f: Frame) => clamp(f.interest, 0, 1) + 0.1;
  const total = use.reduce((s, f) => s + weight(f), 0);
  return {
    ...seg,
    description: (best.what || seg.description).split(/\s+/).slice(0, 15).join(" "),
    interest: round3(clamp(0.65 * Math.max(...use.map((f) => clamp(f.interest, 0, 1))) + 0.35 * seg.interest, 0, 1)),
    quality: round3(clamp(0.6 * mean(use.map((f) => clamp(f.quality, 0, 1))) + 0.4 * seg.quality, 0, 1)),
    subjectX: round3(clamp(use.reduce((s, f) => s + clamp(f.subjectX, 0, 1) * weight(f), 0) / total, 0, 1)),
    subjectY: round3(clamp(use.reduce((s, f) => s + clamp(f.subjectY, 0, 1) * weight(f), 0) / total, 0, 1)),
    hookScore: round3(clamp(Math.max(...use.map((f) => f.hook)), 0, 1)),
    bestMoment: round3(clamp(best.t, seg.start, seg.end)),
  };
}

/** The vision model views the clip from contact sheets; FFmpeg measures the rest. Throws if the model can't answer. */
export async function analyzeVision(asset: Asset, proxy: string, usage: Usage): Promise<ClipAnalysis> {
  if (!config.groqKey || config.visionModel === "off") throw new Error("no vision model set up");
  const base = await analyzeHeuristic(asset, proxy);
  const times = frameTimes(asset.duration);
  const dir = path.join(path.dirname(proxy), `sheets-${asset.id}`);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  try {
    const sheets = await contactSheets(asset, proxy, times, dir);
    if (!sheets.length) throw new Error("no frames could be read");
    const reply = await askGroq(sheets.slice(0, Math.ceil(MAX_FRAMES / PER_SHEET)), prompt(asset, times, true), usage);
    const frames: Frame[] = reply.frames.filter((f) => f.i >= 1 && f.i <= times.length).map((f) => ({ ...f, t: times[Math.round(f.i) - 1]! }));
    if (frames.length < Math.min(3, times.length)) throw new Error(`the vision model described only ${frames.length} of ${times.length} frames`);
    let segments = base.segments.map((s) => merge(s, frames));
    // Unusable footage (black, covered lens, pocket shots) is left out, as long as something usable remains.
    const usable = segments.filter((s) => s.quality > 0.12);
    if (usable.length) segments = usable;
    return { ...base, source: "vision", summary: reply.summary.trim() || base.summary, segments };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}
