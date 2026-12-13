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
 * B-roll clips get a short sample voiceover (Windows' built-in offline voice) so the engine can caption it word by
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

const SRC = {
  // Gym
  punch: px("7314350", "7314350-hd_1080_2048_25fps.mp4", "Kaboompics.com"),
  curl: px("5319426", "5319426-hd_1080_1920_25fps.mp4", "Tima Miroshnichenko"),
  ropes: px("8477593", "8477593-hd_1080_1920_25fps.mp4", "Yaroslav Shuraev"),
  // Party
  glitter: px("3403281", "3403281-hd_1080_1920_25fps.mp4", "cottonbro studio"),
  dance: px("5978956", "5978956-hd_1080_2048_30fps.mp4", "Katrin Bolovtsova"),
  confetti: px("34636825", "14680501_1080_1920_30fps.mp4", "Belén Montero"),
  // Travel
  island: px("39431520", "16791934_1080_1920_30fps.mp4", "Mikail Arabacı"),
  suitcase: px("11760025", "11760025-hd_1080_2048_30fps.mp4", "Roman Odintsov"),
  plane: px("39856655", "17001712_1080_1920_30fps.mp4", "Laura Rudi"),
  // Cinematic
  field: px("17613386", "17613386-hd_1080_1920_25fps.mp4", "Dasha"),
  cyclist: px("33491955", "14246295_1080_1920_60fps.mp4", "Evgenij Mikhailov"),
  couple: px("11212682", "11212682-hd_1080_1922_60fps.mp4", "Natali Yakubovych"),
  // Aesthetic / GRWM
  towel: px("5937414", "5937414-hd_1080_1920_24fps.mp4", "Sora Shimazaki"),
  mirror: px("9474154", "9474154-hd_1080_1920_24fps.mp4", "Greta Hoffman"),
  liner: px("28719638", "12460114_1080_1920_60fps.mp4", "Bubble Media"),
  // Food
  flame: px("18105251", "18105251-hd_1080_1920_30fps.mp4", "Kuiyibo Campos"),
  sear: px("10432090", "10432090-hd_1080_1920_30fps.mp4", "RDNE Stock project"),
  yolk: px("6288854", "6288854-hd_1080_1920_25fps.mp4", "Klaus Nielsen"),
  // Skate
  kickflip: px("33670184", "14305222_1080_1920_24fps.mp4", "Themba Mtegha"),
  sunsetSkate: px("33659788", "14301581_1080_1920_24fps.mp4", "Themba Mtegha"),
  parkSkate: px("32361183", "13806495_1080_1920_30fps.mp4", "Andres Idda Bianchi"),
  // Talking head and podcast (no speech in the footage: title only)
  vlogger: px("36931662", "15645415_1080_1920_60fps.mp4", "Pexels User"),
  // Car edit
  carHighway: px("39371400", "16760502_1080_1920_60fps.mp4", "Erik Mclean"),
  carBuilding: px("39733707", "16944295_1080_1920_60fps.mp4", "Erik Mclean"),
  carWaterfront: px("39285143", "16715925_1080_1920_24fps.mp4", "Erik Mclean"),
  carRace: px("39896584", "17018989_1080_1920_30fps.mp4", "Angela Victoria"),
  host: px("7599935", "7599935-hd_1080_2048_25fps.mp4", "cottonbro studio"),
  guest: px("7600048", "7600048-hd_1080_2048_25fps.mp4", "cottonbro studio"),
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

/** Gilded's card words (a sample voiceover, never published: the cards play music). */
const GLOW = "Your glow up starts today. Three simple rules. Be early. Stay curious. Keep shining.";
const GLOW_HOOK = "Your glow up starts today";

const SPECS: Spec[] = [
  { id: "gym", format: "gym", label: "Gym montage", scene: "gym", hook: "NO DAYS OFF", before: true, segments: [[SRC.punch, 0.3], [SRC.curl, 0.8], [SRC.ropes, 3.5]], voice: "No days off. Gloves on, head down, one more round. The work you do alone is what everyone sees later." },
  { id: "party", format: "viral", label: "Viral reel", scene: "city", hook: "WAIT FOR IT", poster: 1.2, segments: [[SRC.glitter, 1.3], [SRC.dance, 4.5], [SRC.confetti, 3]], voice: "Wait for it. Friday night, your favorite people and the song everyone knows. Turn it up and wait for the drop." },
  { id: "travel", format: "travel", label: "Travel vlog", scene: "beach", hook: "SAVE THIS SPOT", segments: [[SRC.island, 0.4], [SRC.suitcase, 15.2], [SRC.plane, 0.2]], voice: "Save this spot for your next trip. Warm sand, clear water and no crowds. Book the flight, pack light and just go." },
  { id: "golden", format: "cinematic", label: "Cinematic", scene: "sunset", hook: "GOLDEN HOUR", segments: [[SRC.field, 0.4], [SRC.cyclist, 0.3], [SRC.couple, 3.8]], voice: "Golden hour, nowhere to be. The light goes soft, the noise fades out, and for a minute everything slows down." },
  { id: "grwm", format: "aesthetic", label: "Aesthetic / GRWM", hook: "SLOW MORNINGS", segments: [[SRC.towel, 0.5], [SRC.mirror, 1], [SRC.liner, 2.5]], voice: "Slow mornings start like this. Warm water, a little skincare, soft music on. Ten quiet minutes and you are ready." },
  { id: "cooking", format: "food", label: "Recipe / food", scene: "kitchen", hook: "15-MINUTE DINNER", segments: [[SRC.flame, 0.8], [SRC.sear, 2], [SRC.yolk, 0.4]], voice: "A fifteen minute dinner. Hot pan, a splash of oil, sear it golden, then plate it like a restaurant. Weeknights, sorted." },
  { id: "skate", format: "polish", label: "Hype edit", scene: "street", hook: "LAND IT CLEAN", segments: [[SRC.kickflip, 3.2], [SRC.sunsetSkate, 11.2], [SRC.parkSkate, 3]], voice: "How to land it clean. Commit early, eyes up, knees bent, and roll away like it was easy." },
  { id: "podcast", format: "podcast", label: "Podcast clip", scene: "podcast", hook: "THE BEST ADVICE I GOT", sources: [SRC.host, SRC.guest], length: 8 },
  { id: "storytime", format: "talking", label: "Talking head", scene: "studio", hook: "STORYTIME", sources: [SRC.vlogger], length: 8 },
  // Viral edits on footage with no one talking: cut to the music with the template's ramps, flashes and shakes.
  { id: "car-edit", format: "car", label: "Car edit", hook: "PURE SPEED", sources: [SRC.carHighway, SRC.carBuilding, SRC.carWaterfront, SRC.carRace], length: 12 },
  { id: "velocity", format: "velocity", label: "Velocity edit", hook: "SEND IT", sources: [SRC.kickflip, SRC.parkSkate, SRC.cyclist, SRC.sunsetSkate], length: 12 },
  // The 9 styles, each on its own footage and its own words, so the cards are easy to tell apart and each shows its
  // style on a kind of video it suits. Nobody on screen is talking (dancing, lifting, blowing glitter, boxing, skincare,
  // lip liner, cooking, walking), and the words speak to the viewer, never as "I", so they read as a voiceover and never
  // as the person's own. The person is cut out so the style sits behind them; Notebook puts the footage in its cards.
  { id: "look-headline", format: "headline", label: "Headline", hook: "Friday night is calling", segments: [[SRC.dance, 4.5]], voice: "Friday night is calling. Grab your friends. Wear the glitter. Dance until the lights come on." },
  { id: "look-chrome", format: "chrome", label: "Chrome", hook: "Build muscle at home", segments: [[SRC.curl, 0.8]], voice: "Build muscle at home. Three sets. Twelve reps. Ninety seconds of rest. Thirty days to real results." },
  { id: "look-gilded", format: "gilded", label: "Gilded", hook: GLOW_HOOK, segments: [[SRC.glitter, 0]], voice: GLOW },
  { id: "look-pulse", format: "pulse", label: "Pulse", hook: "No days off", segments: [[SRC.punch, 0.3]], voice: "No days off. Gloves on. Head down. One more round. Champions train when nobody is watching." },
  { id: "look-glass", format: "glass", label: "Glass", hook: "Your night routine in five minutes", segments: [[SRC.mirror, 0.5]], voice: "Your night routine in five minutes. Cleanse. Serum. Moisturize. Then sleep, and wake up glowing." },
  { id: "look-velvet", format: "velvet", label: "Velvet", hook: "Ten thousand followers in thirty days", segments: [[SRC.liner, 2.5]], voice: "Ten thousand followers in thirty days. Post every single day. Reply to every comment. Watch your views climb." },
  { id: "look-notebook", format: "notebook", label: "Notebook", hook: "A fifteen minute dinner", segments: [[SRC.flame, 0.8], [SRC.sear, 2], [SRC.yolk, 0.4]], voice: "A fifteen minute dinner. Get the pan hot. Sear the salmon. Pour the sauce. Dinner is served." },
  { id: "look-poster", format: "poster", label: "Poster", hook: "Travel more, spend less", segments: [[SRC.suitcase, 14]], voice: "Travel more, spend less. Book your flights on a Tuesday. Pack one bag. Say yes to the trip." },
  // A story film from a voiceover, with no one on screen: well-known facts only (the style never invents any).
  { id: "look-archive", format: "archive", label: "Archive", hook: "In 1969, three people flew to the Moon", voiceOnly: true, voice: "In 1969, three people flew to the Moon. The trip took four days. Six hundred million people watched it live." },
];

/** Sample narration with Windows' offline voice (no API, no quota). Text goes through a file, never the command line. */
function speak(text: string, wav: string) {
  const txt = wav.replace(/\.wav$/, ".txt");
  const raw = wav.replace(/\.wav$/, "-raw.wav");
  writeFileSync(txt, text, "utf8");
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
  return { src: `/showcase/${id}.mp4`, poster: `/showcase/${id}.jpg`, bytes: (await stat(mp4)).size };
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
