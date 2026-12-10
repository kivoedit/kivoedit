import { execFile } from "node:child_process";
import { and, asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { assets, projects, versions } from "@/db/schema";
import { config } from "@/engine/config";
import { DESIGN_INFO } from "@/engine/design";
import { isFillerWord } from "@/engine/plan-rules";
import { DESIGNS, GRAPHIC_TYPES, type EDL, type Word } from "@/engine/types";
import { HttpError } from "./http-error";
import { FORMATS } from "./formats";
import { wordsFromEdl, type ClipFacts } from "./preview";
import type { EditableTimeline } from "./projects";
import { isLocalStorage, localPath, storage } from "./storage";
import { shotSpans } from "./timeline-ops";

/**
 * What the MCP server shows an agent about a video beyond its timeline (app/api/mcp/route.ts): frames of the render,
 * the transcript, and the catalog of templates, looks and graphics it can use. Read-only; templates and fields only.
 */

const r2 = (t: number) => Math.round(t * 100) / 100;

/* ---------------- catalog ---------------- */

/** The text graphics an agent can place with add_text / edit_text: built-in templates with typed fields, never code. */
export const GRAPHICS_CATALOG: Array<{ type: (typeof GRAPHIC_TYPES)[number]; description: string; fields: Record<string, string> }> = [
  { type: "hook", description: "A big kinetic title, usually in the first 2 or 3 seconds.", fields: { text: "up to 80 characters" } },
  { type: "callout", description: "A short label that points something out.", fields: { text: "up to 80 characters" } },
  { type: "number", description: "A number that counts up when it's said, with a label under it.", fields: { value: 'up to 16 characters, e.g. "10K", "$5,000", "73%"', text: "the label, up to 80 characters" } },
  { type: "list", description: "A numbered list that builds item by item.", fields: { text: "the title, up to 80 characters", items: "1 to 5 items of up to 42 characters" } },
  { type: "emphasis", description: "One impact word or a short phrase, big.", fields: { text: "up to 80 characters" } },
  { type: "cta", description: "A call to action, usually at the end (follow, comment, link in bio).", fields: { text: "up to 80 characters" } },
  { type: "progress", description: "A thin progress bar along the whole video.", fields: {} },
];

/** Templates (the composer's cards): each sets the pacing, effects, grade, captions, music feel and maybe a look. */
export const templateCatalog = () =>
  FORMATS.filter((f) => f.category).map((f) => ({
    id: f.id,
    label: f.label,
    description: f.blurb,
    category: f.category!,
    style: f.vibe,
    look: f.design ?? "none",
    caption_style: f.captions,
    motion_graphics: f.graphics,
    length_seconds: f.length,
    mode: f.mode,
  }));

/** The designed looks with what each one draws and the captions it brings. */
export const lookCatalog = () => DESIGNS.map((id) => ({ id, label: DESIGN_INFO[id].label, description: DESIGN_INFO[id].blurb, caption_style: DESIGN_INFO[id].caption }));

/* ---------------- versions ---------------- */

/** The stored version an agent asked about, after checking the account owns it. */
async function ownedVersion(versionId: string, userId: string) {
  const [row] = await db
    .select({ projectId: versions.projectId, outputKey: versions.outputKey, duration: versions.duration, edl: versions.edl, userId: projects.userId })
    .from(versions)
    .innerJoin(projects, eq(projects.id, versions.projectId))
    .where(eq(versions.id, versionId));
  if (!row || row.userId !== userId) throw new HttpError(404, "Version not found.");
  return row;
}

/* ---------------- frames ---------------- */

export const FRAMES_MAX = 9;
const FRAME_SIZE = 640;

/** One JPEG of `src` (a file or a link) at `t` seconds, its long side FRAME_SIZE pixels. */
export function grabFrame(src: string, t: number): Promise<Buffer> {
  const scale = `scale='if(gt(iw,ih),${FRAME_SIZE},-2)':'if(gt(iw,ih),-2,${FRAME_SIZE})'`;
  // Our own render, read from disk or through a short-lived signed link: nothing else may be opened.
  const allowed = /^https:/.test(src) ? "https,tls,tcp" : /^http:/.test(src) ? "http,tcp" : "file";
  const args = ["-hide_banner", "-nostdin", "-loglevel", "error", "-protocol_whitelist", allowed, "-ss", t.toFixed(3), "-i", src, "-frames:v", "1", "-vf", scale, "-q:v", "5", "-f", "image2pipe", "-vcodec", "mjpeg", "pipe:1"];
  return new Promise((resolve, reject) => {
    execFile(config.ffmpeg, args, { encoding: "buffer", maxBuffer: 8 * 1024 * 1024, timeout: 20_000, windowsHide: true }, (err, stdout) => {
      if (err || !stdout?.length) reject(err ?? new Error("no frame"));
      else resolve(stdout);
    });
  });
}

/** Runs `fn` over `items`, at most `limit` at a time, keeping the order. */
async function pool<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i]!);
      }
    }),
  );
  return out;
}

export interface Frame {
  time: number;
  jpeg: Buffer;
  /** Shot number on the listed timeline (kivoedit_get_timeline), or null past the last shot. */
  shot: number | null;
  /** Graphics on screen, as "text_index:type". */
  graphics: string[];
  /** Caption words around this moment. */
  caption: string;
}

/**
 * Frames of a finished version at `times` (timeline seconds), or `count` frames spread evenly over it, each with what
 * the timeline has there. FFmpeg reads only what it needs: the local file, or a short-lived signed link to storage.
 */
export async function versionFrames(tl: EditableTimeline, userId: string, opts: { times?: number[]; count?: number }): Promise<Frame[]> {
  const v = await ownedVersion(tl.versionId, userId);
  const duration = v.duration || tl.duration;
  const last = Math.max(0, duration - 0.05);
  const count = Math.min(FRAMES_MAX, Math.max(1, Math.round(opts.count ?? 6)));
  const spread = Array.from({ length: count }, (_, i) => (duration * (i + 0.5)) / count);
  const times = (opts.times?.length ? opts.times : spread).slice(0, FRAMES_MAX).map((t) => r2(Math.min(last, Math.max(0, t))));
  const src = isLocalStorage() ? localPath(v.outputKey) : await storage.presignGet(v.outputKey, { expiresSec: 900 });
  const spans = shotSpans(tl.shots);
  const grabbed = await pool(times, 3, (t) => grabFrame(src, t).catch(() => null));
  const frames = times.flatMap((time, i): Frame[] => {
    const jpeg = grabbed[i];
    if (!jpeg) return [];
    const k = spans.findIndex((s) => time >= s.t0 && time < s.t1);
    return [
      {
        time,
        jpeg,
        shot: k === -1 ? null : k + 1,
        graphics: tl.graphics.flatMap((g, j) => (time >= g.start && time < g.end ? [`${j + 1}:${g.type}`] : [])),
        caption: tl.words
          .filter((w) => w.end > time - 1.2 && w.start < time + 1.2)
          .map((w) => w.text)
          .join(" "),
      },
    ];
  });
  if (!frames.length) throw new HttpError(502, "Couldn't read frames from this version right now. Try again in a minute.");
  return frames;
}

/* ---------------- transcript ---------------- */

/** Words in lines, broken at pauses of `gap` seconds or more, at the end of a sentence, or every 16 words. */
function lines(words: Array<{ text: string; start: number; end: number }>, gap = 0.5) {
  const out: Array<{ start: number; end: number; text: string }> = [];
  let cur: typeof words = [];
  const flush = () => {
    if (cur.length) out.push({ start: r2(cur[0]!.start), end: r2(cur.at(-1)!.end), text: cur.map((w) => (isFillerWord(w.text) ? `(${w.text})` : w.text)).join(" ") });
    cur = [];
  };
  for (const w of words) {
    const prev = cur.at(-1);
    if (prev && (w.start - prev.end >= gap || /[.?!]$/.test(prev.text) || cur.length >= 16)) flush();
    cur.push(w);
  }
  flush();
  return out;
}

/** What is said in the version, in timeline seconds, numbered like fix_caption's words, with pauses and fillers marked. */
export function editTranscript(tl: EditableTimeline) {
  const words = tl.words.map((w, i) => ({ word: i + 1, text: w.text, start: r2(w.start), end: r2(w.end), ...(isFillerWord(w.text) ? { filler: true } : {}) }));
  const pauses = tl.words.flatMap((w, i) => {
    const next = tl.words[i + 1];
    const gap = next ? next.start - w.end : 0;
    return gap >= 0.5 ? [{ after_word: i + 1, start: r2(w.end), end: r2(next!.start), seconds: r2(gap) }] : [];
  });
  return { words, pauses, lines: lines(tl.words) };
}

/** Everything said in each uploaded clip (source seconds), for picking moments to add with add_shot. */
export async function sourceTranscript(tl: EditableTimeline, userId: string, maxWords = 8000) {
  const v = await ownedVersion(tl.versionId, userId);
  const rows = await db
    .select({ name: assets.name, meta: assets.meta })
    .from(assets)
    .where(and(eq(assets.projectId, v.projectId), eq(assets.status, "uploaded")))
    .orderBy(asc(assets.position));
  const fallback = wordsFromEdl(v.edl as EDL);
  let budget = maxWords;
  let truncated = false;
  const clips = rows.map((r, i) => {
    const id = `a${i + 1}`;
    const facts = r.meta as ClipFacts | null;
    const all: Word[] = facts?.words ?? fallback.get(id) ?? [];
    const words = all.slice(0, Math.max(0, budget));
    if (words.length < all.length) truncated = true;
    budget -= words.length;
    return {
      clip: id,
      name: r.name,
      duration: r2(facts?.duration ?? tl.sources.find((s) => s.id === id)?.duration ?? 0),
      transcribed: Boolean(facts?.words ?? fallback.get(id)),
      words: words.map((w) => ({ text: w.text, start: r2(w.start), end: r2(w.end) })),
      lines: lines(words),
    };
  });
  return { clips, truncated };
}
