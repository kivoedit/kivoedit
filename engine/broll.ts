import { createHash } from "node:crypto";
import { existsSync, readdirSync, statSync } from "node:fs";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { withJob } from "./abort";
import { config } from "./config";
import { expr, ffmpeg, probe } from "./ffmpeg";
import type { Broll, Graphic, TimelineWord } from "./types";

/**
 * AI B-roll: when the speaker names something you can see ("coffee", "the gym", "my laptop"), a few seconds of stock
 * footage of it cut over them while their voice keeps going. The planner (or, without AI, the word list below) picks
 * the moments and the search words; this file finds the footage and gets it ready to overlay.
 *
 * Sources, first that has a match wins:
 *  local    BROLL_DIR: the user's own clips (file names are the search words)
 *  pexels   PEXELS_API_KEY (free): portrait videos, free for commercial use, credit appreciated
 *  pixabay  PIXABAY_API_KEY (free): searches cached 24 h as Pixabay asks; files stored on our side, never hotlinked
 */
export const brollAvailable = () => Boolean(config.pexelsKey || config.pixabayKey || (config.brollDir && existsSync(config.brollDir)));

const cacheDir = () => path.join(config.workDir, "cache", "broll");
const sha = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 16);
const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/* ---------------- moments, without AI ---------------- */

/** Things the camera can show, and the search that finds good footage of them. */
const VISUAL: Array<[RegExp, string]> = [
  [/^(money|cash|dollars?|rupees?|salary|paycheck|income)$/, "counting cash money"],
  [/^(invest(ing|ment|ments)?|stocks?|trading|crypto|bitcoin)$/, "stock market chart screen"],
  [/^(coffee|espresso|latte|cafe)$/, "coffee cup morning"],
  [/^(laptop|computer|typing|emails?|inbox)$/, "typing on laptop"],
  [/^(phone|iphone|scroll(ing)?|instagram|tiktok|notifications?)$/, "scrolling phone social media"],
  [/^(code|coding|programming|developer|software)$/, "programming code on screen"],
  [/^(ai|chatgpt|robot|robots|automation)$/, "artificial intelligence technology"],
  [/^(gym|workout|lifting|weights|exercise|training|muscles?|strength|fitness)$/, "gym workout"],
  [/^(run|running|marathon|jogging|cardio)$/, "running outdoors"],
  [/^(yoga|meditat(e|ion)|breathing|mindfulness)$/, "meditation calm"],
  [/^(sleep|sleeping|bed|insomnia|nap)$/, "sleeping in bed"],
  [/^(water|hydrat(e|ion)|drinking)$/, "drinking water glass"],
  [/^(food|cooking|cook|recipe|kitchen|meal|dinner|lunch|breakfast)$/, "cooking food kitchen"],
  [/^(healthy|diet|salad|vegetables|nutrition)$/, "healthy food salad"],
  [/^(city|downtown|street|streets|traffic)$/, "city street"],
  [/^(office|desk|corporate|meeting|meetings)$/, "office work meeting"],
  [/^(team|teamwork|colleagues|coworkers)$/, "team working together"],
  [/^(business|startup|company|entrepreneur|founder)$/, "entrepreneur working startup"],
  [/^(clients?|customers?|sales|selling)$/, "business handshake"],
  [/^(car|cars|driving|drive|road|traffic)$/, "driving car road"],
  [/^(travel|trip|vacation|holiday|abroad|airport|flight|flights|airplane)$/, "airplane travel"],
  [/^(beach|ocean|sea|waves|island)$/, "ocean waves beach"],
  [/^(mountain|mountains|hiking|hike)$/, "mountain landscape"],
  [/^(nature|forest|trees|outdoors|park)$/, "forest nature"],
  [/^(rain|raining|storm)$/, "rain on window"],
  [/^(sunrise|morning|sunset)$/, "sunrise sky"],
  [/^(night|midnight|late)$/, "city at night"],
  [/^(book|books|reading|read)$/, "reading a book"],
  [/^(study|studying|student|students|exam|exams|school|college|university)$/, "student studying"],
  [/^(writing|journal|notebook|notes)$/, "writing in notebook"],
  [/^(calendar|schedule|planning|plan)$/, "planning calendar"],
  [/^(clock|deadline|deadlines|hours|minutes)$/, "clock ticking time"],
  [/^(stress|stressed|anxiety|anxious|overwhelmed|burnout)$/, "stressed person"],
  [/^(happy|happiness|smile|smiling|joy)$/, "happy person smiling"],
  [/^(friends|friendship)$/, "friends laughing together"],
  [/^(family|parents|kids|children)$/, "family together home"],
  [/^(party|celebrate|celebration|concert)$/, "party crowd celebration"],
  [/^(music|song|songs|guitar|piano)$/, "musician playing music"],
  [/^(camera|photo|photos|photography|photographer)$/, "photographer with camera"],
  [/^(video|videos|youtube|content|filming|creator|creators)$/, "content creator filming video"],
  [/^(shopping|shop|store|amazon|buy|bought)$/, "shopping store"],
  [/^(house|home|apartment|rent)$/, "modern home interior"],
  [/^(dog|dogs|puppy)$/, "dog playing"],
  [/^(cat|cats|kitten)$/, "cat at home"],
  [/^(fire|flames|burning)$/, "fire flames"],
  [/^(growth|grow|growing|results|progress|success)$/, "growth success celebration"],
  [/^(data|charts?|analytics|metrics|numbers)$/, "data charts analytics screen"],
  [/^(doctor|hospital|health|medicine)$/, "doctor hospital"],
  [/^(world|global|earth|planet)$/, "earth from space"],
  [/^(fashion|clothes|outfit|style)$/, "fashion clothes outfit"],
  [/^(skin|skincare|makeup)$/, "skincare routine"],
];

const clean = (w: string) => w.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

/** Moments for B-roll from the transcript alone: a visual word, a few seconds of speech after it, spread out. */
export function planBrollRules(words: TimelineWord[], graphics: Graphic[], duration: number, max: number): Broll[] {
  const busy = graphics.filter((g) => g.type === "number" || g.type === "list" || g.type === "hook");
  const out: Broll[] = [];
  const used = new Set<string>();
  for (const w of words) {
    if (out.length >= max) break;
    if (w.start < 3 || w.start > duration - 3) continue;
    if (out.length && w.start - out[out.length - 1]!.end < 4.5) continue;
    const hit = VISUAL.find(([re]) => re.test(clean(w.text)));
    if (!hit || used.has(hit[1])) continue;
    const start = Math.max(0, w.start - 0.12);
    const end = Math.min(duration - 1.5, start + 2.4);
    if (end - start < 1.4 || busy.some((g) => g.start < end && g.end > start)) continue;
    used.add(hit[1]);
    out.push({ start: r3(start), end: r3(end), query: hit[1], layout: "full", anchor: `${w.assetId}@${w.src}` });
  }
  return out;
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/* ---------------- finding footage ---------------- */

interface Found {
  /** Identifies the clip, so one edit never shows it twice. */
  key: string;
  file: string;
  source: "local" | "pexels" | "pixabay";
  duration: number;
  credit?: string;
  url?: string;
}

async function cachedJson<T>(key: string, maxAgeMs: number, fetcher: () => Promise<T>): Promise<T> {
  const file = path.join(cacheDir(), `q-${sha(key)}.json`);
  if (existsSync(file) && Date.now() - statSync(file).mtimeMs < maxAgeMs) return JSON.parse(await readFile(file, "utf8")) as T;
  const data = await fetcher();
  await writeFile(file, JSON.stringify(data));
  return data;
}

async function download(url: string, file: string): Promise<void> {
  if (existsSync(file)) return;
  const r = await fetch(url, { signal: withJob(AbortSignal.timeout(90_000)) });
  if (!r.ok) throw new Error(`download ${r.status}`);
  const len = Number(r.headers.get("content-length") ?? 0);
  if (len > 120 * 1024 * 1024) throw new Error("clip too large");
  const tmp = `${file}.part`;
  await writeFile(tmp, Buffer.from(await r.arrayBuffer()));
  await rename(tmp, file);
}

function fromLocal(query: string): Found | null {
  const dir = config.brollDir;
  if (!dir || !existsSync(dir)) return null;
  const want = norm(query).split(" ").filter((w) => w.length > 2);
  let best: { file: string; score: number } | null = null;
  for (const f of readdirSync(dir)) {
    if (!/\.(mp4|mov|m4v|webm)$/i.test(f)) continue;
    const name = norm(f.replace(/\.[^.]+$/, ""));
    const score = want.filter((w) => name.includes(w)).length;
    if (score && (!best || score > best.score)) best = { file: path.join(dir, f), score };
  }
  return best ? { key: `local-${path.basename(best.file)}`, file: best.file, source: "local", duration: 0 } : null;
}

interface PexelsVideo {
  id: number;
  url: string;
  duration: number;
  width: number;
  height: number;
  user?: { name?: string };
  video_files: Array<{ id: number; quality?: string; file_type?: string; width?: number; height?: number; link: string }>;
}

async function fromPexels(query: string, seconds: number, avoid: Set<string>): Promise<Found | null> {
  if (!config.pexelsKey) return null;
  const data = await cachedJson(`pexels|${query}`, 24 * 3600_000, async () => {
    const u = new URL("https://api.pexels.com/v1/videos/search");
    u.searchParams.set("query", query);
    u.searchParams.set("orientation", "portrait");
    u.searchParams.set("size", "medium");
    u.searchParams.set("per_page", "15");
    const r = await fetch(u, { headers: { Authorization: config.pexelsKey }, signal: withJob(AbortSignal.timeout(20_000)) });
    if (!r.ok) throw new Error(`Pexels ${r.status}: ${(await r.text()).slice(0, 120)}`);
    return (await r.json()) as { videos?: PexelsVideo[] };
  });
  for (const v of data.videos ?? []) {
    if (v.duration < seconds + 0.6 || avoid.has(`pexels-${v.id}`)) continue;
    // The smallest MP4 that still fills a 1080-wide portrait frame (or the largest there is).
    const files = v.video_files.filter((f) => (f.file_type ?? "").includes("mp4") && (f.width ?? 0) > 0).sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
    const pick = files.find((f) => (f.width ?? 0) >= 1080 && (f.height ?? 0) >= (f.width ?? 0)) ?? files.find((f) => (f.width ?? 0) >= 720) ?? files[files.length - 1];
    if (!pick) continue;
    const file = path.join(cacheDir(), `pexels-${v.id}-${pick.id}.mp4`);
    await download(pick.link, file);
    return { key: `pexels-${v.id}`, file, source: "pexels", duration: v.duration, credit: `Video by ${v.user?.name ?? "a Pexels creator"} on Pexels`, url: v.url };
  }
  return null;
}

interface PixabayHit {
  id: number;
  pageURL: string;
  duration: number;
  user?: string;
  videos: Record<string, { url: string; width: number; height: number; size: number }>;
}

async function fromPixabay(query: string, seconds: number, avoid: Set<string>): Promise<Found | null> {
  if (!config.pixabayKey) return null;
  const data = await cachedJson(`pixabay|${query}`, 24 * 3600_000, async () => {
    const u = new URL("https://pixabay.com/api/videos/");
    u.searchParams.set("key", config.pixabayKey);
    u.searchParams.set("q", query.slice(0, 100));
    u.searchParams.set("per_page", "20");
    u.searchParams.set("safesearch", "true");
    const r = await fetch(u, { signal: withJob(AbortSignal.timeout(20_000)) });
    if (!r.ok) throw new Error(`Pixabay ${r.status}: ${(await r.text()).slice(0, 120)}`);
    return (await r.json()) as { hits?: PixabayHit[] };
  });
  // Portrait first; landscape clips are cropped to the middle.
  const hits = [...(data.hits ?? [])].sort((a, b) => Number((b.videos.large?.height ?? 0) > (b.videos.large?.width ?? 0)) - Number((a.videos.large?.height ?? 0) > (a.videos.large?.width ?? 0)));
  for (const h of hits) {
    if (h.duration < seconds + 0.6 || avoid.has(`pixabay-${h.id}`)) continue;
    const v = h.videos.large?.url ? h.videos.large : h.videos.medium;
    if (!v?.url) continue;
    const file = path.join(cacheDir(), `pixabay-${h.id}.mp4`);
    await download(v.url, file);
    return { key: `pixabay-${h.id}`, file, source: "pixabay", duration: h.duration, credit: `Video by ${h.user ?? "a Pixabay creator"} on Pixabay`, url: h.pageURL };
  }
  return null;
}

/**
 * Footage for every planned cutaway (cached by search and by clip). Cutaways with nothing found are dropped. Never
 * throws: a stock site being down only means fewer cutaways.
 */
export async function fetchBroll(list: Broll[], warnings: string[]): Promise<Broll[]> {
  if (!list.length || !brollAvailable()) return [];
  await mkdir(cacheDir(), { recursive: true });
  const out: Broll[] = [];
  const used = new Set<string>();
  for (const b of list) {
    const seconds = b.end - b.start;
    let found: Found | null = null;
    for (const source of [() => Promise.resolve(fromLocal(b.query)), () => fromPexels(b.query, seconds, used), () => fromPixabay(b.query, seconds, used)]) {
      try {
        found = await source();
      } catch (e) {
        warnings.push(`B-roll search failed for "${b.query}": ${e instanceof Error ? e.message.slice(0, 160) : String(e)}`);
      }
      if (found) break;
    }
    if (!found) continue;
    if (!found.duration) found.duration = (await probe(found.file).catch(() => null))?.duration ?? 0;
    if (found.duration < seconds) continue;
    used.add(found.key);
    out.push({ ...b, file: found.file, source: found.source, credit: found.credit, url: found.url });
  }
  return out;
}

/**
 * One cutaway, ready to overlay: cropped to the frame, the length of the cutaway, a quick settle-in zoom then a slow
 * push, colour lifted a touch. Video only (the speaker's voice keeps playing).
 */
export async function renderBroll(b: Broll, W: number, H: number, fps: number, out: string): Promise<void> {
  if (!b.file) throw new Error("B-roll without footage");
  const D = b.end - b.start;
  const info = await probe(b.file).catch(() => null);
  const len = info?.duration ?? D + 1;
  const offset = Math.max(0, Math.min(1.2, (len - D - 0.1) * 0.35));
  const n3 = (v: number) => v.toFixed(3);
  // A card: the footage in a rounded frame over the top half (the speaker stays visible underneath).
  const card = b.layout === "card";
  const cw = card ? Math.round((W * 0.86) / 2) * 2 : W;
  const ch = card ? Math.round((H * 0.42) / 2) * 2 : H;
  const Z = `(1.12-0.12*min(1,t/0.22))*(1+0.05*t/${n3(D)})`;
  const vf =
    `scale=${cw}:${ch}:force_original_aspect_ratio=increase:flags=bicubic,crop=${cw}:${ch},fps=${fps},setsar=1,` +
    `scale=w=${expr(`trunc(${cw}*${Z}/2)*2`)}:h=${expr(`trunc(${ch}*${Z}/2)*2`)}:eval=frame,crop=${cw}:${ch},` +
    `eq=saturation=1.08:contrast=1.03,format=yuv420p`;
  await ffmpeg(["-v", "error", "-y", "-ss", n3(offset), "-t", n3(D + 0.2), "-i", b.file, "-vf", vf, "-an", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "18", "-t", n3(D), out]);
}
