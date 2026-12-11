import { existsSync } from "node:fs";
import { mkdir, readFile, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { throwIfJobAborted, withJob } from "./abort";
import { analyzeHeuristic } from "./analyze-heuristic";
import { askClaude, claudeError, claudeReady } from "./claude";
import { config } from "./config";
import { ffSum } from "./ffexpr";
import { ffmpeg } from "./ffmpeg";
import { PROXY_FPS } from "./ingest";
import type { Asset, ClipAnalysis, Segment, Usage } from "./types";
import { clamp, limiter, mean, round3 } from "./util";

/**
 * AI viewing. Frames from the clip, about one every 1.5 seconds (up to 24), are numbered and packed into 3 x 3 contact
 * sheets, and a vision model reads them in a few seconds: Claude (CLAUDE_VISION_MODEL) when ANTHROPIC_API_KEY is set,
 * Groq's vision model (VISION_MODEL) when it isn't or can't answer. It describes each frame, rates it and places the
 * subject, which is what the planner needs to pick moments, open on a real hook and crop around the subject. Still
 * frames can't show motion or sound, so FFmpeg's measurements from the basic analyzer (movement, exposure, colour,
 * audio) are merged in.
 *
 * The reply is compact (one short row per frame, ~25 tokens each) and read leniently (readReply). Up to
 * VISION_PARALLEL clips (default 2) are read at once, and a Groq rate-limit answer is retried once after the wait it
 * asks for. On Groq's free tier, whose output allowance for vision models is small, set VISION_PARALLEL=1 and
 * VISION_MAX_FRAMES=12.
 */

const PER_SHEET = 9;
const maxFrames = () => clamp(Math.round(Number(process.env.VISION_MAX_FRAMES) || 24), 4, 27);
const TIMEOUT_MS = 45_000;

/** The vision models in the order they're asked; null when one isn't set up or is switched off. */
const claudeVision = () => (claudeReady() && config.claudeVisionModel !== "off" ? config.claudeVisionModel : null);
const groqVision = () => (config.groqKey && config.visionModel !== "off" ? config.visionModel : null);
/** Some AI can view clips (else they're analysed by FFmpeg alone). */
export const visionReady = () => Boolean(claudeVision() || groqVision());
/** Claude views the clips first (its viewings are cached apart from Groq's). */
export const claudeViews = () => Boolean(claudeVision());

/** One frame as the model reports it: [number, what, interest, quality, subjectX, subjectY, hook]. */
const num = (fallback: number) => z.coerce.number().catch(fallback);
const FrameRow = z.tuple([num(0), z.coerce.string().catch(""), num(0.4), num(0.6), num(0.5), num(0.5), num(0.3)]).rest(z.unknown());
const ReplySchema = z.object({ s: z.coerce.string().catch(""), b: z.array(z.coerce.number()).catch([]), f: z.array(z.unknown()).catch([]) });
/** Extra interest for the frames the model picked as the clip's best, best first: absolute scores alone come out flat. */
const PICK_BONUS = [0.12, 0.08, 0.05];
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

/** Frame times for a clip: about one every 1.5 seconds (at most 24), at the middle of equal slices. */
export function frameTimes(duration: number): number[] {
  const count = clamp(Math.round(duration / 1.5), 4, maxFrames());
  const step = duration / count;
  return Array.from({ length: count }, (_, k) => round3(Math.min(duration - 0.05, (k + 0.5) * step)));
}

/** Numbered 3 x 3 contact sheets of the proxy at the given times (one FFmpeg run). */
export async function contactSheets(asset: Asset, proxy: string, times: number[], dir: string): Promise<string[]> {
  const portrait = asset.height >= asset.width;
  // Close to the proxy's own size (640 px on the long side), so faces and small subjects stay readable.
  const [tw, th] = portrait ? [320, 568] : [480, 270];
  // Exactly one proxy frame per time (the proxy runs at a fixed rate, so frame n is at n / PROXY_FPS seconds).
  const pick = ffSum([...new Set(times.map((t) => Math.round(t * PROXY_FPS)))].map((n) => `eq(n,${n})`));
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
    `The images are contact sheets of ${times.length} frames from ONE raw phone clip (${asset.duration.toFixed(1)} s long), in reading order: left to right, top to bottom; sheet 1 holds frames 1-9, sheet 2 frames 10-18, sheet 3 frames 19-27. Frame k is at about ${(asset.duration / times.length).toFixed(1)} * (k - 0.5) seconds.${labelled ? " Each frame shows its number in the top-left corner." : ""}`,
    "Look at all the frames first and compare them, then give one row for EVERY frame: [frame number, what, interest, quality, subjectX, subjectY, hook]",
    "- what: max 10 words, concrete: subject + action + framing, e.g. 'man curls heavy dumbbell, tight close-up' or 'car drifts past camera, low angle'.",
    "- interest: 0-1, how well it would hold a viewer in a short video, on an absolute scale: ordinary footage 0.3-0.6, only striking moments above 0.8 (peak action, a reveal, a reaction, a beautiful composition), dead or repetitive moments below 0.3. Frames that differ in how striking they are must get different scores: never give a whole clip one number.",
    "- quality: 0-1, sharpness and exposure. Blurry, dark, washed out, covered lens or pocket shots score low.",
    "- subjectX, subjectY: 0-1, centre of the main subject WITHIN THAT FRAME (0,0 = its top-left corner).",
    "- hook: 0-1, how well this frame would OPEN a reel: subject and action clear at once, energy or curiosity. Empty scenes, setup, getting ready or a subject far away score low.",
    "Numbers with two decimals. Also give a one-sentence summary of the clip as s (what happens and how it is filmed), and as b the numbers of the 3 frames that would hold a viewer best, best first, after comparing them against each other.",
    'Reply with JSON only: {"s": "summary", "b": [7, 2, 11], "f": [[1, "what", 0.5, 0.8, 0.5, 0.4, 0.3], [2, "...", ...]]}',
  ].join("\n");
}

/** Vision calls share one rate limit: at most VISION_PARALLEL at once (default 2), across clips and jobs in this process. */
let slots: (<T>(fn: () => Promise<T>) => Promise<T>) | null = null;
function inTurn<T>(fn: () => Promise<T>): Promise<T> {
  slots ??= limiter(clamp(Math.round(Number(process.env.VISION_PARALLEL) || 2), 1, 6));
  return slots(fn);
}

async function callGroq(content: Array<Record<string, unknown>>, usage: Usage, json: boolean, maxTokens: number): Promise<{ wait?: number; reply?: string }> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${config.groqKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: config.visionModel, messages: [{ role: "user", content }], temperature: 0.2, max_completion_tokens: maxTokens, ...(json ? { response_format: { type: "json_object" } } : {}) }),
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
 * Show the vision models some images with a question; the first answer as text: Claude's, else Groq's (JSON mode unless
 * json is false). maxTokens is the answer's size; Claude gets room to think on top of it.
 */
export async function askVision(images: string[], text: string, usage: Usage, json = true, maxTokens = 1400): Promise<string> {
  const claude = claudeVision();
  const groq = groqVision();
  if (!claude && !groq) throw new Error("no vision model set up");
  let failed = "";
  if (claude) {
    try {
      const reply = await askClaudeVision(claude, images, text, usage, maxTokens);
      usage.ai.push(`view ${claude}`);
      return reply;
    } catch (e) {
      throwIfJobAborted();
      failed = `${claude}: ${e instanceof Error ? e.message : String(e)}`;
      if (!groq) throw new Error(failed);
    }
  }
  const reply = await askGroqVision(images, text, usage, json, maxTokens);
  if (failed) console.warn(`[vision] ${failed}; ${groq} answered`);
  usage.ai.push(`view ${groq}`);
  return reply;
}

/** Claude views the images (shown before the question). A quick look: thinking stays at a low effort. */
async function askClaudeVision(model: string, images: string[], text: string, usage: Usage, maxTokens: number): Promise<string> {
  const files = await Promise.all(images.map((f) => readFile(f)));
  return inTurn(async () => {
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
    try {
      return await askClaude({ model, text, images: files, effort: "low", maxTokens: maxTokens + 8000, signal: withJob(abort.signal) }, usage);
    } catch (e) {
      throw new Error(abort.signal.aborted ? `no answer within ${TIMEOUT_MS / 1000}s` : claudeError(e));
    } finally {
      clearTimeout(timer);
    }
  });
}

/**
 * Groq's vision model. Calls take turns (see inTurn), and a rate-limit answer is retried once after the wait Groq asks
 * for (up to half a minute). maxTokens caps the answer: Groq counts it against the per-minute token allowance, so it
 * is kept close to what is needed.
 */
async function askGroqVision(images: string[], text: string, usage: Usage, json: boolean, maxTokens: number): Promise<string> {
  const content: Array<Record<string, unknown>> = [{ type: "text", text }];
  for (const f of images) content.push({ type: "image_url", image_url: { url: `data:image/jpeg;base64,${(await readFile(f)).toString("base64")}` } });
  return inTurn(async () => {
    let res = await callGroq(content, usage, json, maxTokens);
    if (res.wait !== undefined && res.wait <= 30) {
      await new Promise((r) => setTimeout(r, res.wait! * 1000 + 250));
      res = await callGroq(content, usage, json, maxTokens);
    }
    if (res.wait !== undefined) throw new Error("the vision model is rate limited right now");
    return res.reply ?? "";
  });
}

/** The frame rows and the model that wrote them: Claude when it describes enough frames, else Groq. `label` names the clip in the usage notes. */
async function askFrames(images: string[], text: string, frameCount: number, usage: Usage, label: string): Promise<{ reply: Reply; model: string }> {
  // About 35 tokens a frame row, plus the summary and the picks.
  const room = 300 + 40 * frameCount;
  const failures: string[] = [];
  const claude = claudeVision();
  if (claude) {
    try {
      const reply = readReply(await askClaudeVision(claude, images, text, usage, room));
      if (reply.frames.length >= Math.min(3, frameCount)) {
        usage.ai.push(`view ${label} ${claude}`);
        return { reply, model: claude };
      }
      failures.push(`${claude}: its answer described ${reply.frames.length} frames`);
    } catch (e) {
      throwIfJobAborted();
      failures.push(`${claude}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  const groq = groqVision();
  if (!groq) throw new Error(failures.join("; ") || "no vision model set up");
  const reply = await askGroqFrames(images, text, frameCount, usage, room);
  if (failures.length) console.warn(`[vision] ${label}: ${failures.join("; ")}; ${groq} answered`);
  usage.ai.push(`view ${label} ${groq}`);
  return { reply, model: groq };
}

async function askGroqFrames(images: string[], text: string, frameCount: number, usage: Usage, room: number): Promise<Reply> {
  const ask = (json: boolean) => askGroqVision(images, text, usage, json, room);
  let reply = readReply(await ask(true));
  // Too little came back in the strict JSON mode: once more without it, read leniently.
  if (reply.frames.length < 3) {
    const again = readReply(await ask(false));
    if (again.frames.length > reply.frames.length) reply = again;
  }
  if (!reply.frames.length) throw new Error("the vision model's answer had no frames in it");
  return reply;
}

interface Reply {
  summary: string;
  /** Frame numbers the model rates the clip's best, best first. */
  best: number[];
  frames: Array<Omit<Frame, "t">>;
}

/** The model's answer, read leniently: proper JSON when it is, otherwise the frame rows picked out of the text. */
export function readReply(text: string): Reply {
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
      if (frames.length) return { summary: parsed.s, best: parsed.b, frames };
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
  const best = (body.match(/"b"\s*:\s*\[([\d\s,.]*)\]/)?.[1] ?? "").split(",").map(Number).filter((n) => n > 0);
  return { summary: body.match(/"s"\s*:\s*"([^"]*)"/)?.[1] ?? "", best, frames: toFrames(rows) };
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

/**
 * The vision model views the clip from contact sheets; FFmpeg measures the rest (`measured`, when the caller already
 * has it). Throws if the model can't answer.
 */
export async function analyzeVision(asset: Asset, proxy: string, usage: Usage, measured?: ClipAnalysis): Promise<ClipAnalysis> {
  if (!visionReady()) throw new Error("no vision model set up");
  const base = measured ?? (await analyzeHeuristic(asset, proxy));
  const times = frameTimes(asset.duration);
  const dir = path.join(path.dirname(proxy), `sheets-${asset.id}`);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  try {
    const sheets = await contactSheets(asset, proxy, times, dir);
    if (!sheets.length) throw new Error("no frames could be read");
    const { reply, model } = await askFrames(sheets.slice(0, Math.ceil(times.length / PER_SHEET)), prompt(asset, times, true), times.length, usage, asset.id);
    const bonus = new Map<number, number>();
    for (const n of reply.best.map(Math.round)) if (!bonus.has(n) && bonus.size < PICK_BONUS.length) bonus.set(n, PICK_BONUS[bonus.size]!);
    const frames: Frame[] = reply.frames
      .filter((f) => f.i >= 1 && f.i <= times.length)
      .map((f) => ({ ...f, interest: clamp(f.interest, 0, 1) + (bonus.get(Math.round(f.i)) ?? 0), t: times[Math.round(f.i) - 1]! }));
    if (frames.length < Math.min(3, times.length)) throw new Error(`the vision model described only ${frames.length} of ${times.length} frames`);
    let segments = base.segments.map((s) => merge(s, frames));
    // Unusable footage (black, covered lens, pocket shots) is left out, as long as something usable remains.
    const usable = segments.filter((s) => s.quality > 0.12);
    if (usable.length) segments = usable;
    return { ...base, source: "vision", viewer: model, summary: reply.summary.trim() || base.summary, segments };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}
