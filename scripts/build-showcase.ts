/**
 * Builds the marketing-site footage: free-license Pexels clips edited by the real KivoEdit engine, published as web
 * loops in public/showcase (+ lib/showcase.json, read by components/marketing/showcase-data.ts).
 *
 *   npm run showcase                  render every clip below
 *   npm run showcase -- --only gym,party
 *
 * Each clip demonstrates one format card (lib/formats.ts) and is edited with that card's own settings (style,
 * captions, pacing, graphics), so what the card says is what the clip shows.
 *
 * B-roll clips get a short sample voiceover (an offline voice: Windows' own, or espeak-ng on the server) so the engine can caption it word by
 * word, exactly as it would a creator's narration. The voice is never published: the web copy carries the edit's own
 * music track (KivoEdit's royalty-free library) from the same point the edit was cut to, so the beat cuts line up.
 * Clips of people talking to camera have no real speech, so they get a title only: nobody is made to "say" words they
 * didn't say. The 9 styles' cards need words to draw, so they use footage of someone who isn't talking, cut to the same
 * kind of sample voiceover; Archive (no one on screen) gets the voiceover alone, as a creator would upload it.
 * Raw clips live in .volt/showcase/raw (Pexels license: free for commercial use; authors credited in lib/showcase.json).
 */
import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { loadEnv } from "../engine/config";
import { runEdit } from "../engine/pipeline";
import type { EditOptionsInput } from "../engine/types";
import { NO_FX } from "../engine/types";
import { FORMATS } from "../lib/formats";
import { encodeLoop, encodePoster, LOOP_MAX_SECONDS } from "./web-media";

const { values } = parseArgs({ options: { only: { type: "string" } } });
loadEnv();

const RAW = path.resolve(".volt/showcase/raw");
const WORK = path.resolve(".volt/showcase/work");
const OUT = path.resolve(".volt/showcase/out");
const PUB = path.resolve("public/showcase");

const ff = (args: string[]) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "ignore", "inherit"] });
const probe = (f: string) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim());
const exists = (p: string) => stat(p).then(() => true, () => false);

interface Source {
  file: string;
  page: string;
  author: string;
}
const px = (page: string, file: string, author: string): Source => ({ file, page: `https://www.pexels.com/video/${page}/`, author });

// Raw clips are saved as <pexels id>.mp4 (downloaded by hand from the page; this script never downloads).
const SRC = {
  glow: px("7812577", "7812577.mp4", "Pavel Danilyuk"),
  skyline: px("26956672", "26956672.mp4", "Max Medyk"),
  gaming: px("9071003", "9071003.mp4", "Yan Krukau"),
  writing: px("6219724", "6219724.mp4", "Monstera Production"),
  suit: px("13801227", "13801227.mp4", "Mizuno K"),
  cheer: px("8724248", "8724248.mp4", "Tima Miroshnichenko"),
  phone: px("7252525", "7252525.mp4", "Ivan S"),
  studio: px("35088550", "35088550.mp4", "khezez"),
} satisfies Record<string, Source>;

interface Spec {
  /** Clip id the site reads from lib/showcase.json (hero cards, carousel, login, 404, styles page). */
  id: string;
  /** The format card (lib/formats.ts) this clip demonstrates; its settings drive the edit. */
  format: string;
  label: string;
  scene?: "gym" | "beach" | "podcast" | "city" | "kitchen" | "street" | "sunset" | "studio";
  /** The title the edit opens on. */
  hook: string;
  /** Narrated B-roll: footage pieces (source, start second) cut to the voiceover, in order. */
  segments?: Array<[Source, number]>;
  voice?: string;
  /** The voiceover alone, with no footage (Archive). */
  voiceOnly?: boolean;
  /** Title-only clips: the sources the engine edits freely, and how long the edit runs. */
  sources?: Source[];
  length?: number;
  /** Also publish the untouched footage as raw-<id> for the site's before/after demo. */
  before?: boolean;
  /** Second the poster frame is taken at (default 1.6, once the title is on screen); move it off a flash or transition. */
  poster?: number;
}

// The 9 looks, each on its own footage and its own words, so the cards are easy to tell apart and each shows its look
// on a kind of video it suits. Nobody on screen is talking (posing, gaming, writing, cheering, scrolling), and the
// words speak to the viewer, never as "I", so they read as a voiceover and never as the person's own.
const SPECS: Spec[] = [
  { id: "look-gilded", format: "gilded", label: "Gilded", hook: "Your best year starts now", segments: [[SRC.glow, 2.5]], voice: "Your best year starts now. Three small habits. Wake up early. Move every day. Save before you spend." },
  { id: "look-headline", format: "headline", label: "Headline", hook: "This city never sleeps", segments: [[SRC.skyline, 0.5]], voice: "This city never sleeps. Big plans. Late nights. Early wins. Make it count." },
  { id: "look-pulse", format: "pulse", label: "Pulse", hook: "Level up your setup", segments: [[SRC.gaming, 2]], voice: "Level up your setup. One big screen. Good light. A chair that fits. Then play all night." },
  { id: "look-notebook", format: "notebook", label: "Notebook", hook: "How to remember what you read", segments: [[SRC.writing, 1]], voice: "How to remember what you read. Write one line per chapter. Say it out loud. Read your notes on Sunday." },
  { id: "look-chrome", format: "chrome", label: "Chrome", hook: "Ask for the raise", segments: [[SRC.suit, 0.5]], voice: "Ask for the raise. Know your numbers. Pick the right moment. Name the figure. Then stop talking." },
  { id: "look-poster", format: "poster", label: "Poster", hook: "Weekend plans, sorted", segments: [[SRC.cheer, 1.2]], voice: "Weekend plans, sorted. Sleep in. Call a friend. Try one new place. Say yes." },
  { id: "look-glass", format: "glass", label: "Glass", hook: "Your phone, but calmer", segments: [[SRC.phone, 0.5]], voice: "Your phone, but calmer. Turn off alerts. Clear your home screen. Check messages twice a day." },
  { id: "look-velvet", format: "velvet", label: "Velvet", hook: "Start posting with confidence", segments: [[SRC.studio, 2]], voice: "Start posting with confidence. Film in daylight. Hook them in one second. Post at the same time every day." },
  // A story film from a voiceover, with no one on screen: well-known facts only (the look never invents any).
  { id: "look-archive", format: "archive", label: "Archive", hook: "In 1903, two brothers flew for twelve seconds", voiceOnly: true, voice: "In 1903, two brothers flew for twelve seconds. Their plane was wood and cloth. Sixty six years later, people walked on the Moon." },
];

/**
 * Sample narration with an offline voice (no API, no quota): Windows' built-in voice, or espeak-ng on the server.
 * The voice is never published (see the header), it only gives the engine words to caption. Text goes through a
 * file, never the command line.
 */
function speak(text: string, wav: string) {
  const txt = wav.replace(/\.wav$/, ".txt");
  const raw = wav.replace(/\.wav$/, "-raw.wav");
  writeFileSync(txt, text, "utf8");
  if (process.platform === "win32") {
    const ps = [
      "Add-Type -AssemblyName System.Speech",
      "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer",
      "$s.SelectVoice('Microsoft Zira Desktop')",
      "$s.Rate = 1",
      `$s.SetOutputToWaveFile('${raw.replace(/'/g, "''")}')`,
      `$s.Speak([IO.File]::ReadAllText('${txt.replace(/'/g, "''")}'))`,
      "$s.Dispose()",
    ].join("; ");
    execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], { stdio: ["ignore", "ignore", "inherit"] });
  } else {
    execFileSync("espeak-ng", ["-v", "en-us", "-s", "150", "-f", txt, "-w", raw], { stdio: ["ignore", "ignore", "inherit"] });
  }
  ff(["-i", raw, "-af", "silenceremove=start_periods=1:start_threshold=-45dB,apad=pad_dur=0.6", "-ar", "48000", "-ac", "2", wav]);
}

const rawFile = async (src: Source) => {
  const file = path.join(RAW, src.file);
  if (!(await exists(file))) throw new Error(`Missing raw clip ${src.file} (this script never downloads; see .volt/showcase/raw)`);
  return file;
};

/** Cut pieces of each segment back to back at 9:16 (30 fps, no audio), then join them. */
async function joinPieces(dir: string, segs: Array<[Source, number]>, each: number, w: number, h: number, crf: number) {
  const parts: string[] = [];
  for (const [i, [src, from]] of segs.entries()) {
    const part = path.join(dir, `part${i}.mp4`);
    ff(["-ss", String(from), "-t", each.toFixed(3), "-i", await rawFile(src), "-vf", `scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h},fps=30,setsar=1`, "-an", "-c:v", "libx264", "-preset", "medium", "-crf", String(crf), part]);
    parts.push(part);
  }
  const list = path.join(dir, "parts.txt");
  writeFileSync(list, parts.map((p) => `file '${p.replace(/\\/g, "/")}'`).join("\n"));
  return list;
}

/** Footage cut to the voiceover: equal pieces of each segment, 1080×1920, with the narration as the audio track. */
async function narratedSource(spec: Spec): Promise<string> {
  const dir = path.join(WORK, spec.id);
  await mkdir(dir, { recursive: true });
  const voice = path.join(dir, "voice.wav");
  speak(spec.voice!, voice);
  const list = await joinPieces(dir, spec.segments!, probe(voice) / spec.segments!.length, 1080, 1920, 16);
  const source = path.join(dir, "source.mp4");
  ff(["-f", "concat", "-safe", "0", "-i", list, "-i", voice, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-c:a", "aac", "-b:a", "192k", "-shortest", source]);
  return source;
}

/** A voiceover alone, saved the way a creator would upload one (no picture): Archive makes the whole film from it. */
async function voiceSource(spec: Spec): Promise<string> {
  const dir = path.join(WORK, spec.id);
  await mkdir(dir, { recursive: true });
  const voice = path.join(dir, "voice.wav");
  speak(spec.voice!, voice);
  const source = path.join(dir, "voice.m4a");
  ff(["-i", voice, "-c:a", "aac", "-b:a", "192k", source]);
  return source;
}

/** The "before" for the site's demo: the same raw clips, back to back and untouched (no grade, captions or music). */
async function rawBefore(spec: Spec): Promise<string> {
  const dir = path.join(WORK, `${spec.id}-raw`);
  await mkdir(dir, { recursive: true });
  const segs = spec.segments!.map(([src, from]): [Source, number] => [src, Math.max(0, from - 0.3)]);
  const list = await joinPieces(dir, segs, 3, 720, 1280, 18);
  const source = path.join(dir, "raw.mp4");
  ff(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", source]);
  return source;
}

interface Music {
  file: string;
  start: number;
}

/**
 * Web loop within the site's media budget (scripts/web-media.ts): 720×1280, at most LOOP_MAX_SECONDS, with the edit's
 * own music under it (faded at both ends so the loop doesn't click), plus a poster frame taken once the title is on
 * screen. No music (the raw "before") means no audio track. The music is mixed into a near-lossless copy first, then
 * encodeLoop sizes the picture to the budget.
 */
async function webCopy(input: string, id: string, seconds: number, music: Music | null, posterAt = 1.6) {
  const mp4 = path.join(PUB, `${id}.mp4`);
  const jpg = path.join(PUB, `${id}.jpg`);
  const mixed = path.join(PUB, `${id}.mix.mp4`);
  const len = Math.min(seconds, LOOP_MAX_SECONDS);
  const t = len.toFixed(2);
  const audio = music
    ? ["-stream_loop", "-1", "-ss", music.start.toFixed(3), "-i", music.file, "-map", "0:v:0", "-map", "1:a:0", "-af", `afade=t=in:d=0.08,afade=t=out:st=${Math.max(0, len - 0.9).toFixed(2)}:d=0.9,loudnorm=I=-16:TP=-1.5:LRA=11`, "-c:a", "aac", "-b:a", "128k", "-ar", "48000"]
    : ["-an"];
  ff(["-i", input, ...audio, "-t", t, "-c:v", "libx264", "-preset", "fast", "-crf", "12", "-pix_fmt", "yuv420p", mixed]);
  try {
    encodeLoop(mixed, mp4);
  } finally {
    await rm(mixed, { force: true });
  }
  encodePoster(mp4, jpg, Math.min(posterAt, len - 0.1));
  // A version in the URL, so visitors who cached an older render get the new one (the files are cached for a day).
  const v = (await stat(mp4)).size.toString(16);
  return { src: `/showcase/${id}.mp4?v=${v}`, poster: `/showcase/${id}.jpg?v=${v}`, bytes: (await stat(mp4)).size };
}

function optionsFor(spec: Spec, narrated: boolean): EditOptionsInput {
  const f = FORMATS.find((x) => x.id === spec.format);
  if (!f) throw new Error(`Unknown format ${spec.format} for ${spec.id}`);
  return {
    vibe: f.vibe === "auto" ? "hype" : f.vibe,
    length: spec.length ?? 10,
    autoLength: narrated,
    animation: f.animation,
    graphics: f.graphics,
    captions: narrated ? { enabled: true, style: f.captions === "auto" ? "neon" : f.captions } : { enabled: false, style: "bold" },
    music: "auto",
    sfx: false,
    aspect: "9:16",
    resolution: "1080p",
    keepCut: narrated,
    seed: 7,
    design: f.design ?? "none",
    fx: { ...NO_FX, ...f.fx },
    musicMood: f.musicMood,
    // "hook: …" first: the engine uses labelled hook text exactly as written (engine/plan-rules.ts hookFromNote).
    note: [`hook: ${spec.hook}.`, f.brief].filter(Boolean).join(" "),
  };
}

const credits = (sources: Source[]) => [...new Map(sources.map((s) => [s.file, s])).values()].map((s) => ({ author: s.author, page: s.page }));

async function main() {
  for (const d of [WORK, OUT, PUB]) await mkdir(d, { recursive: true });
  const list = SPECS.filter((s) => !values.only || values.only.split(",").includes(s.id));
  const out: Array<Record<string, unknown>> = [];
  for (const spec of list) {
    process.stdout.write(`${spec.id.padEnd(10)} `);
    const narrated = Boolean(spec.voice && (spec.segments || spec.voiceOnly));
    const files = spec.voiceOnly ? [await voiceSource(spec)] : narrated ? [await narratedSource(spec)] : await Promise.all((spec.sources ?? []).map(rawFile));
    const r = await runEdit({ files, output: path.join(OUT, `${spec.id}.mp4`), jobDir: path.join(OUT, `job-${spec.id}`), options: optionsFor(spec, narrated) });
    const music = r.edl.music ? { file: r.edl.music.file, start: r.edl.music.start } : null;
    const web = await webCopy(r.output, spec.id, r.edl.duration, music, spec.poster);
    console.log(`${r.edl.shots.length} shots, ${r.edl.duration.toFixed(1)}s, captions ${narrated ? (r.edl.words?.length ?? 0) + " words" : "off"}, music ${r.edl.music?.trackId ?? "none"}, ${(web.bytes / 1024).toFixed(0)} KB`);
    const sources = spec.segments ? spec.segments.map(([s]) => s) : (spec.sources ?? []);
    out.push({ id: spec.id, label: spec.label, scene: spec.scene ?? null, src: web.src, poster: web.poster, shots: r.edl.shots.length, narrated, credits: credits(sources) });
    if (spec.before && spec.segments) {
      const raw = await webCopy(await rawBefore(spec), `raw-${spec.id}`, 9, null);
      out.push({ id: `raw-${spec.id}`, label: "Raw footage", scene: null, src: raw.src, poster: raw.poster, shots: spec.segments.length, narrated: false, credits: credits(sources) });
      console.log(`${`raw-${spec.id}`.padEnd(10)} untouched before clip, ${(raw.bytes / 1024).toFixed(0)} KB`);
    }
  }
  const file = path.resolve("lib/showcase.json");
  const prev = JSON.parse(await readFile(file, "utf8").catch(() => "[]")) as Array<{ id: string }>;
  // Clips made again keep their place in the file (new ones go at the end), so a re-render changes only their lines.
  const merged = [...prev.map((p) => out.find((o) => o.id === p.id) ?? p), ...out.filter((o) => !prev.some((p) => p.id === o.id))];
  await writeFile(file, `${JSON.stringify(merged, null, 2)}\n`);
  console.log(`\nWrote ${out.length} clips to public/showcase and lib/showcase.json`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
