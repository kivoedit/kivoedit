/**
 * Proves the skill catalogue: the registry is consistent, this machine's FFmpeg can run every live skill, the quality
 * check really catches black, frozen, silent, clipped and wrong-size renders, and a full edit runs end to end.
 *
 *   npm run skills:check            offline: no API keys used, nothing sent anywhere
 *   npm run skills:check -- --live  also transcribes one generated clip (needs GROQ_API_KEY)
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { buildAss } from "../engine/captions";
import { config, loadEnv } from "../engine/config";
import { ffmpeg } from "../engine/ffmpeg";
import { graphicsEvents } from "../engine/graphics";
import { beatGrid, chooseMusicStart, loadTracks } from "../engine/music";
import { runEdit } from "../engine/pipeline";
import { platformsFor } from "../engine/platforms";
import { parseInstruction } from "../engine/plan-revise";
import { inspectRender, type QcReport, type QcStatus } from "../engine/qc";
import { contactSheets, frameTimes } from "../engine/analyze-vision";
import { designData, designPage, keyWord, layerPlan } from "../engine/design";
import { renderHtmlLayer } from "../engine/html-layer";
import { matteAvailable, personMatte } from "../engine/segment";
import { maxHold, pinGraphics, placeGraphics, shotFlow } from "../engine/flow";
import { makeProxy } from "../engine/ingest";
import { VIBE_PRESETS } from "../engine/presets";
import { doctor, SKILL_CATEGORIES, SKILLS } from "../engine/skills";
import { transcribe } from "../engine/transcribe";
import { CAPTION_STYLE_IDS, EditOptionsSchema, GRAPHIC_TYPES, newUsage, ShotSchema, shotDuration, type Asset, type EDL, type Graphic, type Shot, type TimelineWord } from "../engine/types";

loadEnv();
const live = process.argv.includes("--live");
const groqKey = process.env.GROQ_API_KEY ?? "";
// Offline by design: the end-to-end edit must not spend anyone's AI quota.
process.env.GEMINI_API_KEY = "";
process.env.GROQ_API_KEY = "";

const dir = path.join(config.workDir, "skills-check");
type Outcome = "pass" | "fail" | "skip";
const results: Array<{ id: string; outcome: Outcome; detail: string }> = [];
const assert = (ok: unknown, message: string) => {
  if (!ok) throw new Error(message);
};

async function test(id: string, fn: () => Promise<string | void> | string | void) {
  const t0 = performance.now();
  try {
    const detail = (await fn()) ?? "";
    const skipped = detail.startsWith("skip:");
    results.push({ id, outcome: skipped ? "skip" : "pass", detail: skipped ? detail.slice(5).trim() : `${detail}${detail ? " · " : ""}${Math.round(performance.now() - t0)} ms` });
  } catch (e) {
    results.push({ id, outcome: "fail", detail: e instanceof Error ? e.message.split("\n")[0]!.slice(0, 220) : String(e) });
  }
}

/** A five-second clip from FFmpeg's own generators, encoded like a real export. */
async function clip(name: string, video: string, audio: string, audioFilter?: string): Promise<string> {
  const file = path.join(dir, `${name}.mp4`);
  await ffmpeg([
    ...["-f", "lavfi", "-i", video, "-f", "lavfi", "-i", audio, "-t", "5"],
    ...(audioFilter ? ["-af", audioFilter] : []),
    ...["-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-r", "30", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", file],
  ]);
  return file;
}
const TALL = "size=1080x1920:rate=30";
const PATTERN = `testsrc2=${TALL}`;
const VOICE_LIKE = "anoisesrc=color=pink:sample_rate=48000:amplitude=0.4";
const MASTER = "loudnorm=I=-14:TP=-2:LRA=11,aresample=48000";
const EXPECT = { width: 1080, height: 1920, fps: 30, duration: 5 };
const result = (r: QcReport, id: string): QcStatus | undefined => r.checks.find((c) => c.id === id)?.status;

await rm(dir, { recursive: true, force: true });
await mkdir(dir, { recursive: true });

/* ------------------------------ The registry itself ------------------------------ */
await test("registry", () => {
  const ids = new Set<string>();
  const known = new Set(["doctor", "e2e.edit", "captions.ass", "graphics.ass", "music.beats", "platforms", "revise.parse", "live.transcribe", "qc.good", "qc.black", "qc.frozen", "qc.silent", "qc.size", "qc.loud", "flow.stutter", "vision.sheets", "cutout.matte", "looks.layers", "looks.chrome"]);
  for (const s of SKILLS) {
    assert(!ids.has(s.id), `duplicate id ${s.id}`);
    ids.add(s.id);
    assert(s.id.startsWith(`${s.category}.`), `${s.id}: id must start with its category`);
    assert(s.category in SKILL_CATEGORIES, `${s.id}: unknown category`);
    for (const k of ["name", "description", "version", "license", "input", "output", "compatibility"] as const) assert(s[k].trim(), `${s.id}: ${k} is empty`);
    assert(s.security.notes.trim(), `${s.id}: security notes are empty`);
    for (const t of s.tests) assert(known.has(t), `${s.id}: unknown test "${t}"`);
    if (s.status === "live") {
      assert(s.entry.length && s.tests.length, `${s.id}: a live skill needs an entry point and a test`);
      assert(s.security.class !== "blocked", `${s.id}: a live skill can't be security-blocked`);
      for (const e of s.entry) {
        const [file, name] = e.split("#") as [string, string];
        assert(existsSync(file), `${s.id}: ${file} does not exist`);
        assert(new RegExp(`export (async )?(function|const|class) ${name}\\b`).test(readFileSync(file, "utf8")), `${s.id}: ${file} does not export ${name}`);
      }
    } else {
      assert(!s.entry.length, `${s.id}: a planned skill must not point at code`);
    }
  }
  const liveCount = SKILLS.filter((s) => s.status === "live").length;
  return `${SKILLS.length} skills in ${Object.keys(SKILL_CATEGORIES).length} categories: ${liveCount} live, ${SKILLS.length - liveCount} planned`;
});

/* ------------------------------ What this FFmpeg can do ------------------------------ */
await test("doctor", async () => {
  const d = await doctor();
  assert(d.ffmpeg, "ffmpeg did not answer -version");
  const missing = d.skills.filter((s) => s.capability === "missing");
  assert(!missing.length, `missing in this FFmpeg build: ${missing.map((s) => `${s.id} (${s.missing.join(", ")})`).join("; ")}`);
  const unknown = d.skills.filter((s) => s.capability === "unknown").length;
  return `FFmpeg ${d.ffmpeg}, ${d.filters ?? "?"} filters, ${d.skills.length - unknown}/${d.skills.length} live skills available${unknown ? `, ${unknown} unknown` : ""}`;
});

/* ------------------------------ Quality control on known-good and known-bad files ------------------------------ */
await test("qc.good", async () => {
  const r = await inspectRender(await clip("good", PATTERN, VOICE_LIKE, MASTER), EXPECT);
  const bad = r.checks.filter((c) => c.status !== "pass");
  assert(!bad.length, `a clean file should pass every check: ${bad.map((c) => `${c.id}=${c.status} (${c.detail})`).join(", ")}`);
  return `${r.checks.length} checks pass, ${r.measured.lufs?.toFixed(1)} LUFS, peak ${r.measured.truePeak?.toFixed(1)} dBFS, fits ${r.fits.join(", ")}`;
});
await test("qc.black", async () => {
  const r = await inspectRender(await clip("black", `color=c=black:${TALL}`, VOICE_LIKE, MASTER), EXPECT);
  assert(result(r, "black_frames") === "fail" && r.status === "fail", `an all-black video must fail, got ${result(r, "black_frames")}`);
  return "all-black picture is caught";
});
await test("qc.frozen", async () => {
  const r = await inspectRender(await clip("frozen", `color=c=0x2d5a88:${TALL}`, VOICE_LIKE, MASTER), EXPECT);
  assert(result(r, "frozen_frames") === "warn", `a held picture must warn, got ${result(r, "frozen_frames")}`);
  assert(result(r, "black_frames") === "pass", "a held colour is not black");
  return "five-second hold is caught";
});
await test("qc.silent", async () => {
  const r = await inspectRender(await clip("silent", PATTERN, "anullsrc=channel_layout=stereo:sample_rate=48000"), EXPECT);
  assert(result(r, "audible") === "warn", `silence must warn, got ${result(r, "audible")}`);
  return "silent audio is caught";
});
await test("qc.size", async () => {
  const r = await inspectRender(await clip("small", "testsrc2=size=720x1280:rate=30", VOICE_LIKE, MASTER), EXPECT);
  assert(result(r, "resolution") === "fail", `a wrong size must fail, got ${result(r, "resolution")}`);
  return "wrong size is caught";
});
await test("qc.loud", async () => {
  const tone = "aevalsrc=exprs=0.999*sin(2*PI*997*t)|0.999*sin(2*PI*997*t):s=48000";
  const r = await inspectRender(await clip("loud", PATTERN, tone), EXPECT);
  assert(result(r, "true_peak") === "warn" && result(r, "loudness") === "warn", `a full-scale tone must warn on peaks and loudness, got ${result(r, "true_peak")} / ${result(r, "loudness")}`);
  return `${r.measured.lufs?.toFixed(1)} LUFS and ${r.measured.truePeak?.toFixed(1)} dBFS are flagged`;
});
await test("platforms", () => {
  const names = (w: number, h: number, d: number) => platformsFor(w, h, d).map((p) => p.id);
  assert(["tiktok", "reels", "shorts"].every((p) => names(1080, 1920, 30).includes(p)), "a 30 s vertical 1080p video fits TikTok, Reels and Shorts");
  assert(names(1920, 1080, 30).includes("youtube") && !names(1920, 1080, 30).includes("reels"), "a wide video fits YouTube, not Reels");
  assert(!names(1080, 1920, 700).includes("reels"), "a long vertical video is not a Reel");
  assert(!names(1000, 1500, 30).length, "an odd shape fits nothing");
});

/* ------------------------------ A real edit, start to finish, with no AI ------------------------------ */
let edl: EDL | null = null;
await test("e2e.edit", async () => {
  const beep = "sine=frequency=220:beep_factor=4:sample_rate=48000";
  const sources = [await clip("src-a", "testsrc2=size=1280x720:rate=30", beep), await clip("src-b", "mandelbrot=size=1280x720:rate=30", beep), await clip("src-c", "smptehdbars=size=1280x720:rate=30", beep)];
  const r = await runEdit({
    files: sources,
    jobDir: path.join(dir, "job"),
    options: { vibe: "hype", length: 8, animation: "medium", captions: { enabled: false, style: "bold" }, music: "auto", resolution: "720p" },
  });
  edl = r.edl;
  assert(existsSync(r.output), "no output file");
  assert(r.edl.shots.length >= 2, `expected several shots, got ${r.edl.shots.length}`);
  assert(r.edl.qc, "the quality report is missing from the edit");
  const qc = r.edl.qc!;
  assert(qc.status !== "fail", `quality check failed: ${qc.checks.filter((c) => c.status === "fail").map((c) => `${c.id} (${c.detail})`).join(", ")}`);
  assert(qc.measured.width === 720 && qc.measured.height === 1280, `expected 720×1280, got ${qc.measured.width}×${qc.measured.height}`);
  const warns = qc.checks.filter((c) => c.status === "warn").map((c) => c.id);
  return `${r.edl.shots.length} shots, ${r.edl.duration.toFixed(1)} s, ${r.edl.music ? "library music" : "no music"}, ${qc.measured.lufs?.toFixed(1)} LUFS, QC ${qc.status}${warns.length ? ` (${warns.join(", ")})` : ""}`;
});

/* ------------------------------ Pure functions: captions, graphics, music, chat edits ------------------------------ */
await test("captions.ass", () => {
  assert(edl, "needs the end-to-end edit");
  const said = "this is how every caption style renders word by word on the beat".split(" ");
  const step = edl!.duration / (said.length + 1);
  const words: TimelineWord[] = said.map((text, i) => ({ text, start: i * step, end: i * step + step * 0.9, assetId: edl!.shots[0]!.assetId, src: i * step }));
  for (const style of CAPTION_STYLE_IDS) {
    for (const position of ["bottom", "middle", "top"] as const) {
      const ass = buildAss({ ...edl!, graphics: [], texts: [], captions: { enabled: true, style, position } }, words);
      const lines = ass.split("\n").filter((l) => l.startsWith("Dialogue:")).length;
      assert(lines >= 3, `${style}/${position}: only ${lines} caption events`);
    }
  }
  return `${CAPTION_STYLE_IDS.length} styles × 3 positions render`;
});
await test("graphics.ass", () => {
  assert(edl, "needs the end-to-end edit");
  const d = edl!.duration;
  const one = (type: Graphic["type"], i: number): Graphic => ({ type, start: (i * d) / 8, end: (i * d) / 8 + 1.2, text: type === "hook" ? "STOP SCROLLING: watch this" : "Worth knowing", value: "10K", items: ["One", "Two", "Three"] });
  for (const hookStyle of ["box", "poster", "cinema", "marker", "comic"] as const) {
    const events = graphicsEvents({ ...edl!, hookStyle }, GRAPHIC_TYPES.map(one));
    assert(events.length >= GRAPHIC_TYPES.length, `${hookStyle}: ${events.length} events for ${GRAPHIC_TYPES.length} graphics`);
  }
  return `${GRAPHIC_TYPES.length} graphic types × 5 title styles render`;
});
await test("music.beats", async () => {
  const tracks = await loadTracks(config.musicDir);
  if (!tracks.length) return "skip: no music library in assets/music";
  for (const t of tracks) {
    const start = chooseMusicStart(t, 20);
    const beats = beatGrid(t, start, 20);
    assert(beats.length > 8, `${t.id}: only ${beats.length} beats in 20 s`);
    const gaps = beats.slice(1).map((b, i) => b - beats[i]!);
    assert(gaps.every((g) => Math.abs(g - 60 / t.bpm) < 0.002), `${t.id}: beats are not evenly spaced at ${t.bpm} bpm`);
  }
  return `${tracks.length} tracks have an even beat grid`;
});
await test("revise.parse", () => {
  const options = EditOptionsSchema.parse({ vibe: "hype", length: 30, animation: "medium", captions: { enabled: true, style: "bold" }, music: "auto" });
  const shorter = parseInstruction("make it shorter", options);
  assert(shorter?.patch.length && shorter.patch.length < 30, "“make it shorter” should shorten the edit");
  const square = parseInstruction("make it square", options);
  assert(square?.patch.aspect === "1:1", "“make it square” should switch to 1:1");
  return "plain-word requests are understood without AI";
});
await test("flow.stutter", () => {
  // The stutter planners produce: three clips, each sliced into back-to-back 0.4 s pieces.
  const slices = (assetId: string, from: number, n: number): Shot[] => Array.from({ length: n }, (_, k) => ShotSchema.parse({ assetId, in: from + k * 0.5, out: from + k * 0.5 + 0.4 }));
  const plan = [...slices("a1", 0, 5), ...slices("a2", 0, 5), ...slices("a3", 0, 5)];
  const ctxFor = (vibe: keyof typeof VIBE_PRESETS) => ({ preset: VIBE_PRESETS[vibe], analyses: [] }) as unknown as Parameters<typeof shotFlow>[1];
  // Montage: every cut changes clip.
  const montage = shotFlow(plan, ctxFor("fitness"), { story: false, hold: maxHold(ctxFor("fitness")) });
  const repeats = montage.slice(1).filter((s, i) => s.assetId === montage[i]!.assetId).length;
  assert(repeats === 0, `montage still has ${repeats} cuts inside one clip`);
  // Story: the slices of each take become one shot, no longer than the hold.
  const ctx = ctxFor("vlog");
  const story = shotFlow(plan, ctx, { story: true, hold: maxHold(ctx) });
  assert(story.length === 3, `story edit should join each take's slices into one shot, got ${story.length} shots`);
  assert(story.every((s) => shotDuration(s) <= maxHold(ctx) + 0.01), "a joined shot holds longer than the vibe allows");
  // A label over a1's footage stays over a1's footage after the montage reorders the shots.
  const label: Graphic = { type: "callout", start: 1.6, end: 2.8, text: "PUNCH" };
  const [moved] = placeGraphics(pinGraphics([label], plan), montage);
  assert(moved, "the label was lost");
  let t = 0;
  const under = montage.find((s) => {
    const hit = moved!.start >= t - 1e-6 && moved!.start < t + shotDuration(s);
    t += shotDuration(s);
    return hit;
  });
  assert(under?.assetId === "a1", `the label moved onto ${under?.assetId ?? "nothing"} instead of a1`);
  return `${plan.length} stutter slices → montage with 0 same-clip cuts, story with ${story.length} shots, labels follow their footage`;
});
await test("vision.sheets", async () => {
  // Offline: builds the contact sheets the vision model would read (no API call).
  const src = await clip("vision-src", "testsrc2=size=1080x1920:rate=30", "anullsrc=r=48000:cl=stereo");
  const asset = { id: "v1", path: src, name: "vision-src.mp4", sha256: "test", duration: 5, width: 1080, height: 1920, fps: 30, hasAudio: true, hdr: false } satisfies Asset;
  const proxy = path.join(dir, "vision-proxy.mp4");
  await makeProxy(asset, proxy);
  const times = frameTimes(asset.duration);
  const sheetDir = path.join(dir, "vision-sheets");
  await mkdir(sheetDir, { recursive: true });
  const sheets = await contactSheets(asset, proxy, times, sheetDir);
  assert(sheets.length === Math.ceil(times.length / 9), `expected ${Math.ceil(times.length / 9)} sheet(s), got ${sheets.length}`);
  for (const s of sheets) assert(existsSync(s), `missing ${s}`);
  return `${times.length} frames → ${sheets.length} numbered contact sheet${sheets.length > 1 ? "s" : ""}`;
});
await test("cutout.matte", async () => {
  // Runs the cut-out model on a generated clip (nobody in it, so the matte is empty): proves the model loads and runs.
  if (!matteAvailable()) throw new Error("assets/models/modnet.onnx is missing");
  const src = await clip("cutout-src", "testsrc2=size=1080x1920:rate=30", "anullsrc=r=48000:cl=stereo");
  const out = path.join(dir, "cutout.mkv");
  const m = await personMatte(src, out, { width: 1080, height: 1920, duration: 1, fps: 5 });
  assert(existsSync(out), "no matte file was written");
  assert(m.width === 224 && m.height === 384, `unexpected matte size ${m.width}x${m.height}`);
  return `MODNet ran on ${Math.round(m.fps)} frames a second at ${m.width}x${m.height}`;
});
await test("looks.layers", () => {
  const base = { ...(edl as EDL), width: 1080, height: 1920, duration: 10, graphics: [
    { type: "hook", start: 0, end: 2.4, text: "3 things I wish I knew" },
    { type: "emphasis", start: 4, end: 4.8, text: "power" },
    { type: "number", start: 6, end: 7.5, text: "steps a day", value: "10K" },
  ] as Graphic[] };
  assert(keyWord("3 things I wish I knew") === "THINGS", `keyWord picked ${keyWord("3 things I wish I knew")}`);
  const kinds = (look: "depth" | "halo" | "studio") => layerPlan(designData(base, look, null, "behind"), 30).map((l) => `${l.name}:${l.kind}`).join(",");
  assert(kinds("depth") === "behind:timed", `depth layers: ${kinds("depth")}`);
  assert(kinds("halo") === "behind:loop,front:timed", `halo layers: ${kinds("halo")}`);
  assert(kinds("studio") === "bg:still,behind:timed,front:timed", `studio layers: ${kinds("studio")}`);
  return "depth = 1 timed layer, halo = ring loop + chips, studio = still set + title + cards";
});
await test("looks.chrome", async () => {
  // Draws the studio set once in Chrome: proves Puppeteer finds a browser and the fonts and CSS load.
  const out = path.join(dir, "studio-still.png");
  const data = designData({ ...(edl as EDL), width: 540, height: 960, duration: 2, graphics: [] }, "studio", null, "bg");
  await renderHtmlLayer({ html: designPage(), data, width: 540, height: 960, fps: 1, duration: 1, out, dir, still: true });
  assert(existsSync(out) && statSync(out).size > 5000, "Chrome didn't draw the studio set");
  return "Chrome drew the studio set";
});
await test("live.transcribe", async () => {
  if (!live) return "skip: run with --live to send one generated clip to Groq Whisper";
  if (!groqKey) return "skip: GROQ_API_KEY is not set";
  process.env.GROQ_API_KEY = groqKey;
  const file = await clip("speech", "testsrc2=size=640x360:rate=30", "flite=text='This is a test of the caption engine':voice=slt");
  const words = await transcribe({ id: "a1", path: file, name: "speech.mp4", duration: 5 } as Parameters<typeof transcribe>[0], path.join(dir, "speech.flac"), newUsage());
  process.env.GROQ_API_KEY = "";
  assert(words.length >= 3, `expected words back, got ${words.length}`);
  return `${words.length} words with timings`;
});

await rm(dir, { recursive: true, force: true }).catch(() => undefined);

/* ------------------------------ Report ------------------------------ */
const ICON: Record<Outcome, string> = { pass: "✔", fail: "✘", skip: "·" };
const width = Math.max(...results.map((r) => r.id.length));
console.log("\nKivoEdit skills check\n");
for (const r of results) console.log(`  ${ICON[r.outcome]} ${r.id.padEnd(width)}  ${r.detail}`);
const failed = new Set(results.filter((r) => r.outcome === "fail").map((r) => r.id));
const skipped = new Set(results.filter((r) => r.outcome === "skip").map((r) => r.id));
const liveSkills = SKILLS.filter((s) => s.status === "live");
const broken = liveSkills.filter((s) => s.tests.some((t) => failed.has(t)));
const unproven = liveSkills.filter((s) => !broken.includes(s) && s.tests.every((t) => skipped.has(t)));
console.log(`\n  ${liveSkills.length - broken.length - unproven.length}/${liveSkills.length} live skills verified${unproven.length ? `, ${unproven.length} need a key to verify (${unproven.map((s) => s.id).join(", ")})` : ""}.`);
if (broken.length) console.log(`  Not working: ${broken.map((s) => s.id).join(", ")}`);
console.log("");
process.exit(failed.size ? 1 : 0);
