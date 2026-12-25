/**
 * KivoEdit's checks: this machine's FFmpeg has every filter and encoder the engine relies on, the quality check really
 * catches black, frozen, silent, clipped and wrong-size renders, the 9 styles draw what their skills say, and a full
 * edit runs end to end.
 *
 *   npm run skills:check            offline: no API keys used, nothing sent anywhere (the AI tests answer themselves)
 *   npm run skills:check -- --live  also transcribes one generated clip (needs GROQ_API_KEY)
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { mkdir, mkdtemp, rm, stat } from "node:fs/promises";
import sharp from "sharp";
import path from "node:path";
import { buildAss } from "../engine/captions";
import { BUNDLED_FONTS, LINE_HEIGHTS } from "../engine/fonts";
import { config, loadEnv } from "../engine/config";
import { ffmpeg, graphFromFile, graphValue, LONGEST_COMMAND, probe } from "../engine/ffmpeg";
import { graphicsEvents, sanitizeGraphics } from "../engine/graphics";
import { beatGrid, chooseMusicStart, loadTracks } from "../engine/music";
import { estimateCost, runEdit } from "../engine/pipeline";
import { platformsFor } from "../engine/platforms";
import { applyPatch, parseInstruction, quickTweaks, settingsLabel } from "../engine/plan-revise";
import { GenerateInput, settingsPatch, SettingsInput } from "../lib/actions";
import { composeEdits, cutOnBeats, deriveCut } from "../engine/derive";
import { instantEdit } from "../engine/instant";
import { inspectRender, stripFilter, stripPlan, type QcReport, type QcStatus } from "../engine/qc";
import { askVision, contactSheets, frameTimes, visionReady } from "../engine/analyze-vision";
import { aiReady, claudeModelFor, generate, ThinkingLevel, withAiTier } from "../engine/ai";
import { claudeCost, jsonOnly, strictSchema } from "../engine/claude";
import { AgentStopped, runAgent, type AgentLimits, type Message as AgentMessage, type Tool as AgentTool } from "../engine/agent";
import { AiEditor } from "../engine/agent-tools";
import { shownKey, unseenBy } from "../engine/look-shows";
import { fillBeats } from "../engine/beats";
import { gildedWay, type GildedWay } from "../engine/looks/gilded";
import { velvetWay, type VelvetWay } from "../engine/looks/velvet";
import { BEAT_TAIL, chromeWay, DESIGN_INFO, designBeats, designData, designScenes, designSfx, headlinePhrases, keyWord, lookRequest, lookSays, matteRanges, SCENE_FROM, type Beat, type BeatKind, type ChromeWay, type Design, type DesignData } from "../engine/design";
import { allSkills, findSkill } from "../engine/editor-skills";
import { glassWay, type GlassWay } from "../engine/looks/glass";
import { pulseWay, type PulseWay } from "../engine/looks/pulse";
import { headLock, lockedHead, softLimit } from "../engine/head-lock";
import { layerInputArgs, lockPoint, lookDrawings, lookGraph, probeFrames, type LookLayer } from "../engine/look";
import { POSTER_SETS, posterWay, type PosterWay } from "../engine/looks/poster";
import { FORMATS } from "../lib/formats";
import { cardGraph } from "../engine/look";
import { layoutOf, notebookCards, notebookCrops, notebookSpreads, notebookWay, type NotebookWay } from "../engine/looks/notebook";
import { ARCHIVE_HEROES, ARCHIVE_STAGES, archiveWay, type ArchiveWay } from "../engine/looks/archive";
import { previewUrl, steadyExpiry, verifyLocalSignature } from "../lib/storage";
import { captionLanguageRequest, translateInternals } from "../engine/translate";
import { usableSentences } from "../engine/plan-speech";
import { graphicsPage } from "../engine/graphics-page";
import { changingFrames, graphicSpecs } from "../engine/graphics-spec";
import { closeLayerBrowser, renderLayers, type LayerJob } from "../engine/html-layer";
import { fillHoles, frameSelect, matteAvailable, type MatteFrames, MatteMemo, matteSize, personMatte, shapeOf, SteadyMatte } from "../engine/segment";
import { cloneWindows, cutFxGraph, evenGrid, judgeShots, outlineBeats, shotPieces, type PreparedCutFx } from "../engine/cutfx";
import { introTitleY, introWindow, placeIntro } from "../engine/intro";
import { maxHold, pinGraphics, placeGraphics, shotFlow } from "../engine/flow";
import { makeProxy } from "../engine/ingest";
import { presetFor, shotBeatsFor, VIBE_PRESETS } from "../engine/presets";
import { applyReference, describeStyle, measureReference, styleFrom, type ReferenceMeasure, type ReferenceView } from "../engine/reference";
import { checkFfmpeg, FFMPEG_ENCODERS, FFMPEG_FILTERS } from "../engine/ffmpeg-check";
import { transcribe } from "../engine/transcribe";
import { soundLibrary, pickSound } from "../engine/sfx-library";
import { SOUND_CATEGORIES } from "../engine/sfx-catalog";
import { writeSfxTrack } from "../engine/sfx";
import { designSound } from "../engine/sound-design";
import { planKeywords, planZooms } from "../engine/enhance";
import { planEmojis } from "../engine/emoji";
import { emojiAvailable } from "../engine/emoji-files";
import { readWav, rng } from "../engine/dsp";
import { ingestFiles } from "../engine/ingest";
import { joinShots, joinShotsSound, renderEdl } from "../engine/render";
import { mergeStep, Shares, stepTimer, within, type JobFacts, type JobStep } from "../engine/steps";
import { sha256File } from "../engine/util";
import { iqm, learn, rangeOf, secondsLeft, type LiveJob, type PastJob } from "../lib/eta";
import { etaLabel, mascotOf, phasesOf, type PhaseFacts } from "../lib/job-status";
import { emptyHistory, HISTORY_LIMIT, record, redo, undo, type History } from "../components/app/edit/history";
import { BUDDY_IDS, buddyFor, STYLE_BUDDIES } from "../components/brand/buddy-art";
import { CREW_EMOJI, CREW_IDS, CREW_YARN, crewImage, MOOD_EMOJI } from "../components/brand/crew";
import { KIVO_CREW, KIVO_MOODS } from "../components/brand/kivo-art";
import { chatLimit, chatLine, chatUsedNote, directedLimit, directorLine, directorUsedNote, NO_PLAN_MESSAGE, onTrialPeriod, orderedPlans, PLAN_ORDER, PLANS, TRIAL, TRIAL_CTA, trialSteps, trialTerms } from "../lib/plans";
import { PRO_STYLES } from "../lib/styles";
import { fmtBytes, fmtSpeed, keepSamples, speedOf, timeLeft, type Sample } from "../lib/upload-meter";
import { shotFraming, trackAt, velocityPts } from "../engine/motion";
import { ffExpr, ffSum, quote } from "../engine/ffexpr";
import { cameraPath, cropAxis, shotPath, subjectCentre, tracked } from "../engine/track";
import { fillerToken, jumpCut } from "../engine/plan-rules";
import { readFile } from "node:fs/promises";
import { FAQ } from "../components/marketing/faq";
import { followShots, SHOT_SLACK_FRAMES } from "../engine/timeline";
import { drainSpareWork, laterInSpareTime, spareWork, stopSpareWork } from "../engine/spare-time";
import { partLabel, partRequest, PartSchema, partSpan, replacePart } from "../engine/part";
import { grabFrame } from "../lib/agent-tools";
import { authServerMetadata, checkAuthRequest, clientFromId, CODE_TTL_MS, issueCode, protectedResourceMetadata, redeemCode, redirectUriProblem, registerClient, resourceMetadataUrl } from "../lib/oauth";
import { HttpError } from "../lib/http-error";
import type { EditableTimeline } from "../lib/projects";
import { applyOps, type TimelineOp } from "../lib/timeline-ops";
import { addUsages, BRIEF_MAX, CAPTION_STYLE_IDS, DESIGNS, EditOptionsSchema, GRAPHIC_TYPES, GRAPHIC_VARIANTS, newUsage, NO_FX, ShotSchema, shotDuration, VELOCITY_GAIN, type Asset, type ClipAnalysis, type EDL, type EditOptions, type Graphic, type Shot, type TimelineWord } from "../engine/types";

loadEnv();
const live = process.argv.includes("--live");
// --only a,b: run just those tests (while working on them); the skills summary is left out.
const onlyAt = process.argv.indexOf("--only");
const only = onlyAt >= 0 ? new Set((process.argv[onlyAt + 1] ?? "").split(",").filter(Boolean)) : null;
const groqKey = process.env.GROQ_API_KEY ?? "";
// Offline by design: the end-to-end edit must not spend anyone's AI quota.
process.env.GROQ_API_KEY = "";
process.env.ANTHROPIC_API_KEY = "";
// Paid and stock services stay out of the offline run too (AI sounds, studio sound, B-roll searches).
for (const k of ["PEXELS_API_KEY", "PIXABAY_API_KEY", "BROLL_DIR"]) process.env[k] = "";
process.env.VOICE_ISOLATION = "off";

const dir = path.join(config.workDir, "skills-check");
type Outcome = "pass" | "fail" | "skip";
const results: Array<{ id: string; outcome: Outcome; detail: string }> = [];
const assert = (ok: unknown, message: string) => {
  if (!ok) throw new Error(message);
};

async function test(id: string, fn: () => Promise<string | void> | string | void) {
  if (only && !only.has(id)) return;
  const t0 = performance.now();
  try {
    const detail = (await fn()) ?? "";
    const skipped = detail.startsWith("skip:");
    results.push({ id, outcome: skipped ? "skip" : "pass", detail: skipped ? detail.slice(5).trim() : `${detail}${detail ? " · " : ""}${Math.round(performance.now() - t0)} ms` });
  } catch (e) {
    results.push({ id, outcome: "fail", detail: e instanceof Error ? e.message.split("\n")[0]!.slice(0, 900) : String(e) });
  }
}

/** A clip from FFmpeg's own generators (five seconds unless said), encoded like a real export (or full range, as phones and stock sites deliver). */
async function clip(name: string, video: string, audio: string, audioFilter?: string, seconds = 5, pixFmt: "yuv420p" | "yuvj420p" = "yuv420p"): Promise<string> {
  const file = path.join(dir, `${name}.mp4`);
  await ffmpeg([
    ...["-f", "lavfi", "-i", video, "-f", "lavfi", "-i", audio, "-t", String(seconds)],
    ...(audioFilter ? ["-af", audioFilter] : []),
    ...["-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", pixFmt, "-r", "30", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", file],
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

/* ------------------------------ What this FFmpeg can do ------------------------------ */
await test("doctor", async () => {
  const d = await checkFfmpeg();
  assert(d.version, "ffmpeg did not answer -version");
  assert(!d.missing.length, `missing in this FFmpeg build: ${d.missing.join(", ")}`);
  if (d.unknown) return `FFmpeg ${d.version}: couldn't read its list of ${d.filters === null ? "filters" : "encoders"}, so those weren't checked`;
  return `FFmpeg ${d.version}, ${d.filters} filters: all ${FFMPEG_FILTERS.length + FFMPEG_ENCODERS.length} filters and encoders the engine relies on are there`;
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
await test("steps.record", async () => {
  // A job's steps (engine/steps.ts): reported as they start, move and end, kept as one record each; a failed one says
  // so; a later take's steps stay apart; the bar's shares never move back.
  const rec: JobStep[] = [];
  let reports = 0;
  const timings: Record<string, number> = {};
  const t = stepTimer(
    timings,
    within((s) => {
      reports++;
      mergeStep(rec, s);
    }, "render."),
  );
  await t("shots", async (tick) => {
    tick(1, 2);
    tick(2, 2);
  });
  await t("look", async () => {
    throw new Error("no person in the frames");
  }).catch(() => undefined);
  assert(rec.length === 2, `expected 2 steps, got ${rec.length}: ${rec.map((s) => s.k).join(", ")}`);
  const [shots, look] = rec as [JobStep, JobStep];
  assert(shots.k === "render.shots" && shots.done === 2 && shots.total === 2 && shots.e !== undefined && shots.e >= shots.s && !shots.failed, `shots: ${JSON.stringify(shots)}`);
  assert(look.k === "render.look" && look.failed && look.e !== undefined, `look: ${JSON.stringify(look)}`);
  assert("shots" in timings && "look" in timings, "the steps' times are missing");
  mergeStep(rec, { ...shots, take: 1 });
  assert(rec.length === 3, "a later take's step replaced the first take's");
  const shares = new Shares<"a" | "b" | "c">({ a: 1, b: 3 });
  const seen = [shares.set("a", 0.5), shares.set("c", 1), shares.set("b", 1), shares.set("a", 0.2), shares.set("a", 1)];
  const want = [0.125, 0.125, 0.875, 0.875, 1];
  assert(seen.every((v, i) => Math.abs(v - want[i]!) < 1e-9), `the shares went ${seen.join(", ")}, expected ${want.join(", ")}`);
  return `2 steps from ${reports} reports, the failed one marked, takes kept apart; shares ${seen.map((v) => v.toFixed(2)).join(" → ")}`;
});

await test("status.eta", async () => {
  // The status screen (lib/eta.ts, lib/job-status.ts): time left from finished jobs' rates, scaled by each job's footage
  // or video length; a running step timed by its own pace; a look's own history; skipped steps; later takes; bench
  // figures with a wider range when nothing is learned; and the steps grouped into the phases a person follows.
  assert(iqm([100, 1, 2, 3, 4]) === 3 && iqm([5, 1]) === 3, `iqm: ${iqm([100, 1, 2, 3, 4])}, ${iqm([5, 1])}`);
  const T = 1_000_000;
  // A finished first edit: 60 s of footage, a 30 s video rendered at `perSecond` s per second of video.
  const past = (look: string | null, perSecond: number): PastJob => {
    const steps: JobStep[] = [];
    let t = T;
    const add = (k: string, sec: number, extra: Partial<JobStep> = {}) => {
      steps.push({ k, s: t, e: t + sec * 1000, ...extra });
      t += sec * 1000;
    };
    add("ingest", 1.8);
    add("voice", 1.2);
    add("analyze", 15, { done: 3, total: 3 });
    add("transcribe", 6);
    add("plan", 8);
    steps.push({ k: "enhance", s: t, e: t + 4000 }, { k: "track", s: t, e: t + 6000 });
    t += 6000;
    const r0 = t;
    add("render.shots", 15);
    add("render.graphics", 6);
    add("render.sfx", 0.5);
    add("render.final", 30 * perSecond - 21.5);
    steps.push({ k: "render", s: r0, e: t });
    add("qc", 1.5);
    add("save", 1.5);
    return { kind: "generate", steps, inputSeconds: 60, outputSeconds: 30, look, took: t - T };
  };
  const L = learn([past(null, 1), past(null, 1), past(null, 1), past(null, 1), past("velvet", 10), past("velvet", 10)]);
  const now = T + 100_000;
  const done = (k: string, extra: Partial<JobStep> = {}): JobStep => ({ k, s: T, e: T + 1000, ...extra });
  const readAndWatched = ["ingest", "voice", "analyze", "transcribe"].map((k) => done(k));
  const planned = [...readAndWatched, done("plan"), done("enhance"), done("track")];
  const base: LiveJob = { kind: "generate", status: "running", steps: [], inputSeconds: 60, outputSeconds: 30, look: null, cutfx: false, intro: false, takes: 1, reference: false };
  const near = (a: number, b: number) => Math.abs(a - b) < 0.01;

  // Planning 3 s into its usual 8: 5 s, the side-by-side steps (the longer: 6 s), the render (30 s), qc and save.
  // Fetching the clips never ran before the steps that did, so it was skipped.
  const planning = secondsLeft(L, { ...base, steps: [...readAndWatched, { k: "plan", s: now - 3000 }] }, now);
  assert(planning.sure && near(planning.s, 44), `planning: ${planning.s} s left, expected 44`);
  // Rendering: the shots half done in 10 s (their pace says 10 s more, their history 5: half each), then graphics,
  // sound and the final pass from history (6 + 0.5 + 8.5), qc and save.
  const rendering = secondsLeft(L, { ...base, steps: [...planned, { k: "render", s: now - 10_000 }, { k: "render.shots", s: now - 10_000, done: 5, total: 10 }] }, now);
  assert(near(rendering.s, 25.5), `rendering: ${rendering.s} s left, expected 25.5`);
  // A look renders by its own history: Velvet at 10 s per second of video, not the 1 s of plain edits.
  const velvet = secondsLeft(L, { ...base, look: "velvet", steps: planned }, now);
  assert(near(velvet.s, 303), `Velvet: ${velvet.s} s left, expected 303`);
  // Three takes: the next two follow, each a cached read (bench), planning, the render, qc and save.
  const takes = secondsLeft(L, { ...base, takes: 3, steps: [...readAndWatched, { k: "plan", s: now - 3000 }] }, now);
  assert(near(takes.s, 44 + 2 * 46.14), `three takes: ${takes.s} s left, expected ${44 + 2 * 46.14}`);
  // A first edit not measured yet (still fetching its clips): the typical whole job (71 s) less the 5 s it has run.
  const early = secondsLeft(L, { ...base, inputSeconds: null, steps: [{ k: "fetch", s: now - 5000 }] }, now, now - 5000);
  assert(early.sure && near(early.s, 66), `fetching: ${early.s} s left, expected 66`);
  // Nothing learned: bench figures, a wider range.
  const fresh = secondsLeft(learn([]), { ...base, status: "queued" }, now);
  const wide = rangeOf(fresh);
  const tight = rangeOf({ s: 100, sure: true });
  assert(!fresh.sure && wide.high / fresh.s >= 1.59 && tight.low === 85 && tight.high === 125, `ranges: ${JSON.stringify(wide)} for ${fresh.s}, ${JSON.stringify(tight)}`);
  const labels = [etaLabel(100, 160), etaLabel(10, 30), etaLabel(50, 80), etaLabel(170, 190)];
  assert(labels.join("|") === "About 2–3 min left|Less than a minute left|About a minute left|About 3 min left", `labels: ${labels.join(" | ")}`);

  // Phases: a first edit with a look, cutting the person out.
  const f: PhaseFacts = { kind: "generate", status: "running", take: 0, look: true, graphics: true, reference: false, planned: { shots: 8, seconds: 31 } };
  const ph = phasesOf(
    [...readAndWatched.map((s) => (s.k === "analyze" ? { ...s, done: 3, total: 3 } : s)), done("plan"), done("enhance"), done("track"), { k: "render", s: T }, done("render.shots", { done: 8, total: 8 }), { k: "render.look", s: T + 2000 }, { k: "render.look.matte", s: T + 2000, done: 40, total: 100 }],
    f,
  );
  const shape = (ps: ReturnType<typeof phasesOf>) => ps.map((p) => `${p.id}:${p.state}`).join(" ");
  const by = (id: string) => ph.find((p) => p.id === id);
  assert(shape(ph) === "watch:done listen:done plan:done shots:done look:running polish:pending", `phases: ${shape(ph)}`);
  assert(by("watch")?.detail === "3 clips" && by("plan")?.detail === "Kept 8 moments · 31 s" && by("look")?.detail === "Cutting you out · 40%" && by("look")?.label === "Designing the look", `details: ${ph.map((p) => p.detail).join(" | ")}`);
  const m = mascotOf("running", ph);
  assert(m.character === "hue" && m.mood === "paint", `on screen: ${JSON.stringify(m)}`);
  // A chat change: the cached reading isn't worth a line; the change starts with reading the request.
  const chat = phasesOf([...readAndWatched, { k: "revise", s: T + 1000 }], { ...f, kind: "chat", look: false, graphics: false, planned: null });
  assert(shape(chat) === "plan:running shots:pending polish:pending" && chat[0]!.label === "Planning the change" && chat[0]!.detail === "Reading your request", `chat: ${shape(chat)} ${chat[0]?.label} / ${chat[0]?.detail}`);
  // A first edit the director makes from the draft: no request to read, it's directing the edit.
  const directing = phasesOf([...planned, { k: "agent", s: T + 2000 }], { ...f, planned: null }).find((p) => p.id === "plan");
  assert(directing?.state === "running" && directing.detail === "Directing the edit", `the director: ${JSON.stringify(directing)}`);
  // No graphics after all: the final pass started, so the graphics phase is dropped, not left waiting.
  const plain = phasesOf([...planned, done("render.shots"), { k: "render.final", s: T + 3000 }], { ...f, look: false });
  assert(shape(plain) === "watch:done listen:done plan:done shots:done polish:running", `skipped: ${shape(plain)}`);
  // Failed mid-step: that phase is stopped, and Kivo says oops.
  const failed = phasesOf([...planned, { k: "render.shots", s: T + 3000 }], { ...f, status: "failed" });
  assert(failed.find((p) => p.id === "shots")?.state === "stopped" && mascotOf("failed", failed).mood === "oops", `failed: ${shape(failed)}`);
  return `left: planning ${planning.s} s, rendering ${rendering.s} s, Velvet ${velvet.s} s, 3 takes ${takes.s.toFixed(1)} s, fetching ${early.s} s; phases ${shape(ph)}`;
});

await test("brand.style-crew", async () => {
  // Every character is a knitted picture with a transparent background in two sizes (scripts/build-mascots.ts), light
  // enough for old phones; every crew member and style friend has one, its own yarn and its emoji; every mood that
  // isn't idle shows an emoji.
  const sizes: number[] = [];
  for (const id of CREW_IDS) {
    for (const [file, width] of [[`public/brand/crew/${id}.webp`, 360], [`public/brand/crew/${id}-sm.webp`, 140]] as const) {
      const meta = await sharp(file).metadata();
      assert(meta.format === "webp" && meta.width === width && meta.hasAlpha, `${file}: ${meta.format} ${meta.width} px, alpha ${meta.hasAlpha}`);
      sizes.push((await stat(file)).size);
    }
    assert(CREW_EMOJI[id], `${id} has no emoji`);
  }
  assert(Math.max(...sizes) < 60_000, `the heaviest picture is ${Math.round(Math.max(...sizes) / 1024)} KB`);
  const yarns = Object.values(CREW_YARN).map((y) => ("yarn" in y ? y.yarn : "kivo"));
  assert(new Set(yarns).size === yarns.length, `two characters share a yarn: ${yarns.join(", ")}`);
  for (const b of BUDDY_IDS) assert(crewImage(b).src === `/brand/crew/${b === "auto" ? "kivo" : b}.webp` && CREW_EMOJI[b], `${b}: no picture or emoji`);
  for (const c of Object.keys(KIVO_CREW)) assert(c in CREW_YARN, `${c} isn't knitted`);
  for (const m of KIVO_MOODS) assert((m === "idle") === !MOOD_EMOJI[m], `mood ${m}: ${MOOD_EMOJI[m] ?? "no emoji"}`);
  // One friend per style, found by its look; looks without one keep the crew.
  const styles = BUDDY_IDS.map((b) => STYLE_BUDDIES[b].style);
  assert(new Set(styles).size === styles.length, `two friends share a style: ${styles.join(", ")}`);
  for (const b of BUDDY_IDS) assert(buddyFor(STYLE_BUDDIES[b].style) === b, `${b} isn't found by its style`);
  assert(buddyFor("depth") === null && buddyFor(null) === null, "a retired look, or none, has no friend");
  // Every designed look with a friend has its card in the picker, and the card is that look's.
  const looked = BUDDY_IDS.filter((b) => (DESIGNS as readonly string[]).includes(STYLE_BUDDIES[b].style));
  assert(PRO_STYLES.length === looked.length, `cards for ${PRO_STYLES.map((x) => x.buddy).join(", ")}; looks with friends: ${looked.join(", ")}`);
  for (const x of PRO_STYLES) assert(x.f.design === STYLE_BUDDIES[x.buddy].style && x.f.mode === "edit", `${x.buddy}'s card is ${x.f.id}`);
  // On the progress screen the style's friend directs and designs, the crew do their parts, Kivo owns errors.
  const T = 1_000;
  const facts: PhaseFacts = { kind: "generate", status: "running", take: 0, look: true, graphics: true, reference: false, planned: null };
  const at = (k: string) => phasesOf([{ k: "ingest", s: T, e: T + 1 }, { k, s: T + 2 }], facts);
  assert(mascotOf("running", at("render.look"), "goldie").character === "goldie" && mascotOf("running", at("render.look"), "goldie").mood === "paint", "Goldie designs the look");
  assert(mascotOf("running", at("agent"), "goldie").character === "goldie" && mascotOf("running", at("agent"), "goldie").mood === "think", "Goldie directs");
  assert(mascotOf("running", at("transcribe"), "goldie").character === "cap", "Cap still listens");
  assert(mascotOf("done", at("render.final"), "goldie").mood === "cheer" && mascotOf("done", at("render.final"), "goldie").character === "goldie", "Goldie cheers at the end");
  assert(mascotOf("failed", at("render.final"), "goldie").character === "kivo", "Kivo says oops");
  assert(mascotOf("running", at("render.look")).character === "hue", "no style: Hue designs as before");
  return `${CREW_IDS.length} knitted characters, ${Math.round(Math.min(...sizes) / 100) / 10}–${Math.round(Math.max(...sizes) / 100) / 10} KB; ${PRO_STYLES.length} styles in the picker`;
});

await test("plans.trial", () => {
  // $1 for 3 days with 1 video, then Creator monthly: the terms and the steps every card shows say the same.
  assert(TRIAL.price === 1 && TRIAL.days === 3 && TRIAL.videos === 1 && TRIAL.plan === "creator", `trial: ${JSON.stringify(TRIAL)}`);
  const terms = trialTerms();
  for (const want of ["$1", "3 days", "1 video to make", "$19/month", "Cancel any time"]) assert(terms.includes(want), `terms say nothing of "${want}": ${terms}`);
  const steps = trialSteps();
  assert(steps.length === 3, `${steps.length} steps`);
  assert(steps[0]!.when === "Today" && steps[0]!.what === "$1", `today: ${JSON.stringify(steps[0])}`);
  assert(steps[1]!.when === "Days 1–3" && steps[1]!.what === "1 video", `the trial: ${JSON.stringify(steps[1])}`);
  assert(steps[2]!.when === "Day 4" && steps[2]!.what === "$19/month" && steps[2]!.detail.includes("30 videos"), `then: ${JSON.stringify(steps[2])}`);
  // The quota holds a trial to its video (lib/usage.ts): Whop's trialing, or the trial plan still in its 3-day period
  // (a paid-$1 trial can come back active); its first full month, any other plan, or no plan at all is not the trial.
  const day = 86_400_000;
  const t0 = new Date("2026-12-13T00:00:00Z");
  const sub = (status: string, productId: string, days: number) => ({ status, productId, start: t0, end: new Date(t0.getTime() + days * day) });
  assert(onTrialPeriod([sub("trialing", "plan_creator", 3)], "plan_trial"), "Whop's trialing is the trial");
  assert(onTrialPeriod([sub("active", "plan_trial", 3)], "plan_trial"), "the $1 plan's first 3 days are the trial");
  assert(!onTrialPeriod([sub("active", "plan_trial", 31)], "plan_trial"), "its first month is Creator");
  assert(!onTrialPeriod([sub("active", "plan_creator", 3)], "plan_trial"), "a plain Creator month is not the trial");
  assert(!onTrialPeriod([sub("trialing", "plan_trial", 3), sub("active", "plan_pro", 30)], "plan_trial"), "a paid plan beside it wins");
  assert(!onTrialPeriod([], "plan_trial") && !onTrialPeriod([sub("active", "plan_trial", 3)], undefined), "no plan, or no trial plan set up");
  return terms;
});

await test("plans.no-free", () => {
  // There is no Free plan (decided 15 December 2026): "free" is only an account with no plan. It makes no videos, no
  // AI-directed videos and no chat changes, isn't offered anywhere plans are listed, and the site's words say so.
  const none = PLANS.free;
  assert(none.videos === 0 && none.directedEdits === 0 && none.chatChanges === 0 && none.revisionsPerVideo === 0, `no plan should make nothing: ${JSON.stringify(none)}`);
  assert(!PLAN_ORDER.includes("free") && orderedPlans().every((p) => p.usd.monthly > 0), `plans on offer: ${PLAN_ORDER.join(", ")}`);
  // No plan holds clips like the trial does, so clips added before starting it aren't refused.
  const trialPlan = PLANS[TRIAL.plan];
  assert(none.maxClips >= trialPlan.maxClips && none.maxFootageMinutes >= trialPlan.maxFootageMinutes, "no plan should take the clips the trial will");
  assert(TRIAL_CTA === `Start for $${TRIAL.price}` && NO_PLAN_MESSAGE.includes(`$${TRIAL.price} trial`), `${TRIAL_CTA} / ${NO_PLAN_MESSAGE}`);
  const offers = FAQ.filter((f) => /\bfree (videos?|plan)\b|\bon Free\b|\bFree,/i.test(f.a) && !/^Is there a free plan\?$/.test(f.q));
  assert(!offers.length, `the FAQ still offers a free plan: ${offers.map((f) => f.q).join(" | ")}`);
  assert(FAQ.some((f) => f.q === "Is there a free plan?" && f.a.startsWith("No.")), "the FAQ should say there's no free plan");
  return `${PLAN_ORDER.join(", ")}; ${TRIAL_CTA}`;
});

await test("plans.director", () => {
  // Each plan's AI-director allowance (lib/plans.ts directedEdits), its card line, and the trial held to its video.
  const want = { free: 0, agent: 5, creator: 15, pro: 40 };
  for (const p of orderedPlans()) {
    assert(p.directedEdits === want[p.id], `${p.name}: ${p.directedEdits} directed videos, want ${want[p.id]}`);
    assert(p.directedEdits <= p.videos, `${p.name}: more directed videos than videos`);
    assert(p.features.includes(directorLine(p.directedEdits, p.period)), `${p.name}'s card doesn't say "${directorLine(p.directedEdits, p.period)}": ${p.features.join(" | ")}`);
  }
  assert(directorLine(15, "month") === "AI director on 15 videos a month" && directorLine(2, "lifetime") === "AI director on 2 videos", directorLine(15, "month"));
  assert(directedLimit(PLANS.creator, true) === 1 && directedLimit(PLANS.creator, false) === 15, "the trial gets the director on its 1 video");
  // What a plan's first edits can cost in Claude at full use (the director ~$0.50 each, measured 2026-12-12; the
  // planners alone ~$0.05) stays under what the plan earns a month, billed yearly.
  const most = orderedPlans()
    .filter((p) => p.usd.yearlyPerMonth > 0)
    .map((p) => ({ p, usd: p.directedEdits * 0.5 + (p.videos - p.directedEdits) * 0.05 }));
  for (const { p, usd } of most) assert(usd < p.usd.yearlyPerMonth, `${p.name}: up to $${usd.toFixed(2)} of Claude a month on $${p.usd.yearlyPerMonth}`);
  // The chat's note when the allowance is used: when it's back, and the next plan with more (from the app, one with the editor).
  const jan1 = new Date("2027-01-01T00:00:00Z");
  const note = (plan: (typeof PLANS)[keyof typeof PLANS], off = 1, total = 1, trial = false, resets: Date | null = jan1) => directorUsedNote({ plan, trial, limit: directedLimit(plan, trial), resets }, off, total);
  const notes = {
    creator: note(PLANS.creator),
    pro: note(PLANS.pro),
    agent: note(PLANS.agent),
    takes: note(PLANS.creator, 2, 3),
    all: note(PLANS.creator, 3, 3),
    trial: note(PLANS.creator, 1, 1, true, new Date("2026-12-16T00:00:00Z")),
  };
  assert(notes.creator === "This video was made without the AI director: your 15 AI-directed videos this month are used. They're back on Jan 1, or Pro has 40 a month.", notes.creator);
  assert(notes.pro === "This video was made without the AI director: your 40 AI-directed videos this month are used. They're back on Jan 1.", notes.pro);
  assert(notes.agent.endsWith("They're back on Jan 1, or Creator has 15 a month."), notes.agent);
  assert(notes.takes.startsWith("2 of these 3 videos were made without the AI director") && notes.all.startsWith("These videos were made"), `${notes.takes} / ${notes.all}`);
  assert(notes.trial === "This video was made without the AI director: your trial's AI-directed video is used. Creator starts on Dec 16 with 15 a month.", notes.trial);
  return `${orderedPlans().map((p) => `${p.name} ${p.directedEdits}`).join(", ")}; at full use ${most.map(({ p, usd }) => `${p.name} $${usd.toFixed(2)} of $${p.usd.yearlyPerMonth}`).join(", ")}`;
});

await test("plans.chat", async () => {
  // Each plan's AI chat changes (lib/plans.ts chatChanges), its card line, the trial held to its video's free changes,
  // what a plan can cost at full use, the note when they're used, and where agents and the pricing pages say so.
  const want = { free: 0, agent: 60, creator: 60, pro: 200 };
  for (const p of orderedPlans()) {
    assert(p.chatChanges === want[p.id], `${p.name}: ${p.chatChanges} AI chat changes, want ${want[p.id]}`);
    assert(p.features.includes(chatLine(p.chatChanges, p.period)), `${p.name}'s card doesn't say "${chatLine(p.chatChanges, p.period)}": ${p.features.join(" | ")}`);
  }
  assert(chatLimit(PLANS.creator, true) === TRIAL.videos * PLANS.creator.revisionsPerVideo && chatLimit(PLANS.creator, false) === 60, `the trial gets its video's free changes: ${chatLimit(PLANS.creator, true)}`);
  assert(chatLine(60, "month") === "60 AI chat changes a month" && chatLine(6, "lifetime") === "6 AI chat changes", chatLine(60, "month"));
  // At full use (every video, every AI-directed edit ~$0.50, the rest ~$0.05, and every AI chat change ~$0.07, measured
  // 2026-12-12/13), a plan costs less in Claude than it earns a month. (Billed yearly, Creator and Pro can cost more at
  // full use: docs/COSTS.md.)
  const most = orderedPlans()
    .filter((p) => p.usd.monthly > 0)
    .map((p) => ({ p, usd: p.directedEdits * 0.5 + (p.videos - p.directedEdits) * 0.05 + p.chatChanges * 0.07 }));
  for (const { p, usd } of most) assert(usd < p.usd.monthly, `${p.name}: up to $${usd.toFixed(2)} of Claude a month on $${p.usd.monthly}`);
  // The answer when they're used: when they're back, the next plan with more (from the app, one with the editor), and
  // what still works for whoever asked.
  const jan1 = new Date("2027-01-01T00:00:00Z");
  const note = (plan: (typeof PLANS)[keyof typeof PLANS], o: { last?: boolean; via?: "app" | "agent" } = {}, trial = false, resets: Date | null = jan1) => chatUsedNote({ plan, trial, limit: chatLimit(plan, trial), resets }, o);
  const still = " Quick fixes, the Style tab and timeline edits still work.";
  const notes = {
    creator: note(PLANS.creator),
    pro: note(PLANS.pro),
    agent: note(PLANS.agent, { via: "agent" }),
    trial: note(PLANS.creator, {}, true, new Date("2026-12-16T00:00:00Z")),
    last: note(PLANS.creator, { last: true }),
  };
  assert(notes.creator === `You've used your 60 AI chat changes this month. They're back on Jan 1, or Pro has 200 a month.${still}`, notes.creator);
  assert(notes.pro === `You've used your 200 AI chat changes this month. They're back on Jan 1.${still}`, notes.pro);
  assert(notes.agent === "You've used your 60 AI chat changes this month. They're back on Jan 1, or Pro has 200 a month. Exact edits (kivoedit_edit_timeline) and settings (kivoedit_restyle) still work.", notes.agent);
  assert(notes.trial === `You've used your trial's 5 AI chat changes. Creator starts on Dec 16 with 60 a month.${still}`, notes.trial);
  assert(notes.last === `That was the last of your 60 AI chat changes this month. They're back on Jan 1, or Pro has 200 a month.${still}`, notes.last);
  // The agent skill and the FAQ give each plan's number.
  const skill = await readFile(path.join(process.cwd(), "lib/skills/SKILL.md"), "utf8");
  assert(skill.includes("{{CHAT_CHANGES}}"), "the agent skill doesn't mention the AI chat changes");
  const faq = FAQ.find((f) => f.q === "How many changes can I ask for in the chat?");
  assert(faq && orderedPlans().every((p) => faq.a.includes(p.period === "month" ? `${p.name} ${p.chatChanges} a month` : `${p.name} includes ${p.chatChanges}`)), `the FAQ: ${faq?.a}`);
  return `${orderedPlans().map((p) => `${p.name} ${p.chatChanges}`).join(", ")}; at full use ${most.map(({ p, usd }) => `${p.name} $${usd.toFixed(2)} of $${p.usd.monthly}`).join(", ")}`;
});

await test("style.settings", async () => {
  // The editor's Style tab and kivoedit_restyle send settings (lib/actions.ts SettingsInput): a grade by name turns
  // grading on, "auto" goes back to the style's own (null survives the job's JSON), "none" turns grading off, effects
  // switch on and off, and nothing else in the options changes.
  const film = settingsPatch(SettingsInput.parse({ grade: "film", fx: { letterbox: true } }));
  assert(JSON.stringify(film) === JSON.stringify({ colorGrade: true, fx: { letterbox: true, grade: "film" } }), `film: ${JSON.stringify(film)}`);
  const auto = JSON.parse(JSON.stringify(settingsPatch(SettingsInput.parse({ grade: "auto" }))));
  assert(auto.colorGrade === true && auto.fx?.grade === null, `auto: ${JSON.stringify(auto)}`);
  const none = settingsPatch(SettingsInput.parse({ grade: "none", fx: { flash: false } }));
  assert(none.colorGrade === false && none.fx?.grade === undefined && none.fx?.flash === false, `none: ${JSON.stringify(none)}`);
  for (const bad of [{ fx: { sparkles: true } }, { grade: "sepia" }, {}, { fx: {} }]) assert(!SettingsInput.safeParse(bad).success, `accepted ${JSON.stringify(bad)}`);
  const base = EditOptionsSchema.parse({ vibe: "cinematic", length: 30, animation: "medium", captions: { enabled: true, style: "bold" }, music: "auto", fx: { letterbox: true, grade: "teal" } });
  const graded = EditOptionsSchema.parse(applyPatch(base, film));
  const back = EditOptionsSchema.parse(applyPatch(graded, auto));
  const off = EditOptionsSchema.parse(applyPatch(graded, none));
  assert(graded.fx.grade === "film" && graded.fx.letterbox && graded.colorGrade, `graded: ${JSON.stringify(graded.fx)}`);
  assert(back.fx.grade === undefined && back.fx.letterbox && back.colorGrade, `back: ${JSON.stringify(back.fx)}`);
  assert(off.colorGrade === false && off.fx.grade === "film" && !off.fx.flash && off.vibe === "cinematic" && off.captions.style === "bold", `off: ${JSON.stringify({ colorGrade: off.colorGrade, fx: off.fx })}`);
  const labels = [film, auto, none].map((p) => settingsLabel(p));
  assert(labels.join(" | ") === "Film grade · cinema bars | The style's own grade | No colour grade · no beat flashes", `labels: ${labels.join(" | ")}`);
  return labels.join(" | ");
});

await test("edit.history", async () => {
  // Undo and redo in the timeline editor (components/app/edit/history.ts): a burst of the same change is one step, a
  // pause starts the next, undo and redo walk the steps both ways, a new change clears redo, 100 steps at most.
  let h: History<string> = emptyHistory();
  let cur = "A";
  const change = (to: string, label: string, at: number) => {
    h = record(h, cur, label, at);
    cur = to;
  };
  // Dragging a trim handle: three moves within a second are one step; another trim after a pause is a second.
  change("B1", "Trimmed shot 2", 0);
  change("B2", "Trimmed shot 2", 400);
  change("B3", "Trimmed shot 2", 900);
  change("C", "Trimmed shot 2", 2500);
  change("D", "Moved shot 3", 2600);
  assert(h.past.map((p) => p.state).join(",") === "A,B3,C", `steps: ${h.past.map((p) => `${p.state}(${p.label})`).join(", ")}`);
  const steps: string[] = [];
  for (const dir of ["undo", "undo", "undo", "undo", "redo", "redo"] as const) {
    const r = dir === "undo" ? undo(h, cur) : redo(h, cur);
    if (!r) {
      steps.push(`${dir}:none`);
      continue;
    }
    h = r.history;
    cur = r.state;
    steps.push(`${dir}:${cur}(${r.label})`);
  }
  const want = "undo:C(Moved shot 3) undo:B3(Trimmed shot 2) undo:A(Trimmed shot 2) undo:none redo:B3(Trimmed shot 2) redo:C(Trimmed shot 2)";
  assert(steps.join(" ") === want, `walked: ${steps.join(" ")}`);
  // A new change after undoing clears what could be redone.
  change("E", "Deleted shot 1", 9000);
  assert(redo(h, cur) === null && h.past.at(-1)?.state === "C", `after a new change: future ${h.future.length}, last step ${h.past.at(-1)?.state}`);
  // Unnamed changes never group, and the history keeps the last 100 steps.
  let big: History<number> = emptyHistory();
  for (let i = 0; i < 150; i++) big = record(big, i, "", 0);
  assert(big.past.length === HISTORY_LIMIT && big.past[0]!.state === 50, `kept ${big.past.length}, oldest ${big.past[0]?.state}`);
  return `${steps.join(" → ")}; a new change clears redo; ${HISTORY_LIMIT} steps kept`;
});

await test("edit.part", async () => {
  // A change to part of the edit (engine/part.ts): the part's shots and text are replaced, every other shot stays
  // exactly as it was, text after the part moves with its footage, and "remove it" leaves the text to follow.
  const sh = (assetId: string, a: number, b: number) => ShotSchema.parse({ assetId, in: a, out: b });
  const prev = {
    shots: [sh("a1", 0, 2), sh("a1", 5, 7), sh("a1", 9, 12), sh("a1", 15, 17), sh("a1", 20, 23)],
    graphics: [
      { type: "hook", start: 0, end: 1.8, text: "Watch this" },
      { type: "callout", start: 4.2, end: 5.5, text: "Old label" },
      { type: "number", start: 9.5, end: 11, text: "reps", value: "10" },
      { type: "progress", start: 0, end: 12, text: "" },
    ] as Graphic[],
  };
  const part = { from: 2, to: 3 };
  const span = partSpan(prev.shots.map(shotDuration), part);
  assert(span.start === 2 && span.end === 7, `span ${span.start}–${span.end}`);
  const fresh = sh("a2", 10, 14);
  const out = replacePart(prev, part, [fresh], [{ type: "emphasis", start: 0.5, end: 1.5, text: "Wow" }]);
  const shots = out.shots!;
  const kept = [shots[0], ...shots.slice(2)].map((s) => JSON.stringify(s)).join("|") === [prev.shots[0], ...prev.shots.slice(3)].map((s) => JSON.stringify(s)).join("|");
  assert(shots.length === 4 && kept && shots[1] === fresh, `shots: ${shots.map((s) => `${s.assetId}@${s.in}-${s.out}`).join(", ")}`);
  const g = (type: string) => out.graphics!.find((x) => x.type === type);
  assert(g("hook")?.start === 0 && g("hook")?.end === 1.8, `hook ${JSON.stringify(g("hook"))}`);
  assert(!out.graphics!.some((x) => x.text === "Old label"), "the part's old text is replaced");
  assert(g("emphasis")?.start === 2.5 && g("emphasis")?.end === 3.5, `placed ${JSON.stringify(g("emphasis"))}`);
  // The part went from 5 s to 4 s, so shot 5 now starts at 8 s: its number moves with its footage.
  assert(g("number")?.start === 8.5 && g("number")?.end === 10, `number ${JSON.stringify(g("number"))}`);
  assert(g("progress")?.start === 0 && g("progress")?.end === 11, `progress ${JSON.stringify(g("progress"))}`);
  // Remove it: the shots go, and the text is left to follow its footage when the edit is derived.
  const gone = replacePart(prev, part, [], null);
  assert(gone.graphics === undefined && gone.shots!.map((s) => s.in).join(",") === "0,15,20", `removed: ${gone.shots!.map((s) => s.in).join(",")}`);
  const labels = [partLabel({ from: 3, to: 3 }), partRequest({ from: 2, to: 4 }, "make it calmer")];
  assert(labels.join(" | ") === "shot 3 | Shots 2–4: make it calmer", labels.join(" | "));
  assert(!PartSchema.safeParse({ from: 4, to: 2 }).success && PartSchema.safeParse({ from: 2, to: 2 }).success, "a part ends on or after its first shot");
  return `shots 2–3 replaced, 3 kept exactly; text after it moved 1 s with its footage; ${labels.join(" | ")}`;
});

await test("upload.meter", async () => {
  // The composer's upload line (lib/upload-meter.ts): speed over the last few seconds, held back until it settles, and
  // a time left that never promises too soon.
  const MB = 1024 ** 2;
  // 2 MB/s for 10 s, sampled 4 times a second, then the connection stalls for 8 s.
  let samples: Sample[] = [];
  const at = (ms: number) => ({ at: ms, bytes: Math.min(ms, 10_000) * ((2 * MB) / 1000) });
  const early = speedOf(keepSamples([at(0), at(250), at(500)], 500));
  for (let ms = 0; ms <= 10_000; ms += 250) samples = keepSamples([...samples, at(ms)], ms);
  const steady = speedOf(samples)!;
  for (let ms = 10_250; ms <= 18_000; ms += 250) samples = keepSamples([...samples, at(ms)], ms);
  const stalled = speedOf(samples);
  assert(early === null, `speed shown after 0.5 s: ${early}`);
  assert(Math.abs(steady - 2 * MB) < 1, `steady speed ${steady}`);
  assert(stalled === 0, `stalled speed ${stalled}`);
  assert(samples.length <= 26, `kept ${samples.length} samples`);
  const shown = [fmtBytes(640 * 1024), fmtBytes(4.24 * MB), fmtBytes(38.6 * MB), fmtBytes(1.31 * 1024 * MB), fmtSpeed(steady), fmtSpeed(350 * 1024)];
  assert(shown.join(" ") === "640 KB 4.2 MB 39 MB 1.3 GB 2.0 MB/s 350 KB/s", `formats: ${shown.join(" ")}`);
  const left = [timeLeft(10 * MB, steady), timeLeft(41 * MB, steady), timeLeft(500 * MB, steady), timeLeft(9000 * MB, steady), timeLeft(MB, null), timeLeft(MB, 0)];
  const want = ["a few seconds left", "about 25 s left", "about 5 min left", "about 1 h 15 min left", null, null];
  assert(JSON.stringify(left) === JSON.stringify(want), `time left: ${JSON.stringify(left)}`);
  return `${fmtSpeed(steady)} steady, 0 when stalled; ${left.slice(0, 4).join(", ")}`;
});

await test("e2e.edit", async () => {
  const beep = "sine=frequency=220:beep_factor=4:sample_rate=48000";
  const sources = [await clip("src-a", "testsrc2=size=1280x720:rate=30", beep), await clip("src-b", "mandelbrot=size=1280x720:rate=30", beep), await clip("src-c", "smptehdbars=size=1280x720:rate=30", beep)];
  // What the status screen gets as it runs: the steps, the progress and the facts its time depends on.
  const steps: JobStep[] = [];
  const pcts: number[] = [];
  const facts: JobFacts = {};
  const r = await runEdit({
    files: sources,
    jobDir: path.join(dir, "job"),
    options: { vibe: "hype", length: 8, animation: "medium", captions: { enabled: false, style: "bold" }, music: "auto", resolution: "720p" },
    onStep: (s) => mergeStep(steps, s),
    onProgress: (p) => pcts.push(p.pct),
    onFacts: (f) => Object.assign(facts, f),
  });
  edl = r.edl;
  assert(existsSync(r.output), "no output file");
  assert(r.edl.shots.length >= 2, `expected several shots, got ${r.edl.shots.length}`);
  assert(r.edl.qc, "the quality report is missing from the edit");
  const qc = r.edl.qc!;
  assert(qc.status !== "fail", `quality check failed: ${qc.checks.filter((c) => c.status === "fail").map((c) => `${c.id} (${c.detail})`).join(", ")}`);
  assert(qc.measured.width === 720 && qc.measured.height === 1280, `expected 720×1280, got ${qc.measured.width}×${qc.measured.height}`);
  const warns = qc.checks.filter((c) => c.status === "warn").map((c) => c.id);
  const unended = steps.filter((s) => s.e === undefined || s.failed);
  assert(!unended.length, `steps that didn't end cleanly: ${unended.map((s) => s.k).join(", ")}`);
  for (const k of ["ingest", "plan", "render", "render.shots", "render.final", "qc"]) assert(steps.some((s) => s.k === k), `no "${k}" step among ${steps.map((s) => s.k).join(", ")}`);
  const fin = steps.find((s) => s.k === "render.final")!;
  assert(fin.total && fin.done !== undefined && fin.done >= fin.total * 0.9, `FFmpeg's progress reached ${fin.done} of ${fin.total} s in the final pass`);
  assert(pcts.every((p, i) => i === 0 || p >= pcts[i - 1]! - 1e-9) && pcts.at(-1) === 1, `the progress went ${pcts.map((p) => p.toFixed(2)).join(" ")}`);
  assert(Math.abs((facts.inputSeconds ?? 0) - 15) < 0.5, `footage reported as ${facts.inputSeconds} s, not 15`);
  assert(facts.outputSeconds !== undefined && Math.abs(facts.outputSeconds - r.edl.duration) < 0.01 && facts.profile?.shots === r.edl.shots.length, `planned video reported as ${JSON.stringify(facts)}`);
  // The final pass grows the timeline strip as the shots go by: the last one it wrote must show every shot, like the
  // strip made from the finished file (which differs only by the H.264 encode).
  assert(r.stills?.strip, "the final pass made no timeline strip");
  const ref = path.join(dir, "strip-ref.jpg");
  await ffmpeg(["-v", "error", "-i", r.output, "-an", "-vf", `fps=10,${stripFilter(stripPlan(r.edl)!)}`, "-frames:v", "1", "-q:v", "5", "-update", "1", ref]);
  const cmp = await ffmpeg(["-i", r.stills!.strip!.file, "-i", ref, "-lavfi", "[0][1]psnr", "-f", "null", "-"]);
  const psnr = /average:(inf|[\d.]+)/.exec(cmp.stderr)?.[1];
  assert(psnr && (psnr === "inf" || Number(psnr) > 25), `the strip from the final pass doesn't match the file (PSNR ${psnr})`);
  return `${r.edl.shots.length} shots, ${r.edl.duration.toFixed(1)} s, ${r.edl.music ? "library music" : "no music"}, ${qc.measured.lufs?.toFixed(1)} LUFS, QC ${qc.status}${warns.length ? ` (${warns.join(", ")})` : ""}; ${steps.length} steps, ${pcts.length} progress reports, strip ${psnr === "inf" ? "identical" : `${Number(psnr).toFixed(1)} dB`}`;
});

await test("fx.velocity", async () => {
  // A velocity shot of 2 s on screen uses VELOCITY_GAIN x 2 s of footage; the ramp expression must map exactly that.
  const shot = ShotSchema.parse({ assetId: "a", in: 0, out: 2 * VELOCITY_GAIN, velocity: true });
  assert(Math.abs(shotDuration(shot) - 2) < 1e-9, `a velocity shot lasts ${shotDuration(shot)} s, not 2 s`);
  const out = path.join(dir, "velocity.mp4");
  // -t before -i: it limits the footage read in, the way a shot's render reads only its own stretch of the clip.
  await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-t", (2 * VELOCITY_GAIN).toFixed(3), "-i", "testsrc2=size=320x240:rate=60", "-vf", `${velocityPts(2)},fps=30`, "-an", out]);
  const p = await probe(out);
  assert(Math.abs(p.duration - 2) < 0.12, `the ramp made ${p.duration.toFixed(2)} s from ${(2 * VELOCITY_GAIN).toFixed(2)} s of footage, not 2 s`);
  return `${(2 * VELOCITY_GAIN).toFixed(2)} s of footage → ${p.duration.toFixed(2)} s on screen (fast, then slow motion)`;
});
await test("fx.render", async () => {
  // An edit with every template effect on: velocity ramps, beat shakes and flashes, cinema bars, a template grade. One
  // source is full range (yuvj420p, as phones and stock sites deliver): the export must still be standard range.
  const beep = "sine=frequency=220:beep_factor=4:sample_rate=48000";
  const sources = [await clip("fx-a", "testsrc2=size=1280x720:rate=60", beep), await clip("fx-b", "mandelbrot=size=1280x720:rate=60", beep, undefined, 5, "yuvj420p")];
  const r = await runEdit({
    files: sources,
    jobDir: path.join(dir, "job-fx"),
    options: { vibe: "hype", length: 8, animation: "max", captions: { enabled: false, style: "bold" }, music: "auto", musicMood: "car", resolution: "720p", fx: { velocity: true, flash: true, shake: true, letterbox: true, grade: "teal" } },
  });
  assert(existsSync(r.output), "no output file");
  const ramped = r.edl.shots.filter((s) => s.velocity).length;
  assert(ramped >= 1, "no shot got a velocity ramp");
  assert(r.edl.fx?.shake && r.edl.fx.flash && r.edl.fx.letterbox, "the beat effects and bars didn't reach the edit");
  assert(r.edl.music?.trackId === "em-drift", `the car feel should pick the drift track, got ${r.edl.music?.trackId}`);
  assert(r.edl.qc?.status !== "fail", `quality check failed: ${r.edl.qc?.checks.filter((c) => c.status === "fail").map((c) => c.id).join(", ")}`);
  const [pix, range] = execFileSync(config.ffprobe, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=pix_fmt,color_range", "-of", "csv=p=0", r.output], { encoding: "utf8" }).trim().split(",");
  assert(pix === "yuv420p" && range !== "pc", `the export should be standard-range yuv420p from a full-range source, got ${pix} (${range})`);
  return `${r.edl.shots.length} shots (${ramped} ramped), ${r.edl.duration.toFixed(1)} s, drift track, shakes, flashes, bars, teal grade, ${pix} ${range} from a full-range source; QC ${r.edl.qc?.status}`;
});

/* ------------------------------ Cut-out effects: Character intro, Beat outline, Clone trail ------------------------------ */
await test("intro.place", () => {
  // 130 bpm from 0: the freeze lands on the first beat from 0.4 s and holds whole beats, with footage left to play on.
  const bi = 60 / 130;
  const beats = Array.from({ length: 12 }, (_, k) => Math.round(k * bi * 1000) / 1000);
  const p = placeIntro(3.2, beats);
  assert(p, "no intro placed on a 3.2 s opening shot with music");
  assert(p!.at >= 0.4 && beats.some((b) => Math.abs(b - p!.at) < 0.002), `the freeze should land on a beat from 0.4 s, got ${p!.at}`);
  const k = p!.hold / bi;
  assert(Math.round(k) >= 2 && Math.abs(k - Math.round(k)) < 0.01, `the hold should be whole beats, got ${p!.hold} s (${k.toFixed(2)} beats)`);
  assert(p!.at + p!.hold <= 3.2 - 0.39, "the hold leaves no footage to play on");
  const quiet = placeIntro(3.2);
  assert(quiet?.at === 0.5 && quiet.hold === 1.6, `without music: at 0.5 s for 1.6 s, got ${JSON.stringify(quiet)}`);
  assert(placeIntro(1.2) === null, "a 1.2 s shot has no room for an intro");
  const shots = [ShotSchema.parse({ assetId: "a", in: 0, out: 3.2, intro: p }), ShotSchema.parse({ assetId: "a", in: 4, out: 6 })];
  const w = introWindow({ shots });
  assert(w && Math.abs(w.start - p!.at) < 1e-6 && Math.abs(w.end - p!.at - p!.hold) < 1e-6, "the intro's window should be its hold on the timeline");
  // The title: above a subject low in the frame, below one high up, never over its middle.
  const low = introTitleY({ x0: 0.2, y0: 0.45, x1: 0.8, y1: 1 }, 0.2);
  const high = introTitleY({ x0: 0.2, y0: 0, x1: 0.8, y1: 0.55 }, 0.2);
  assert(low + 0.1 <= 0.45, `the title should sit above a low subject, got its centre at ${low.toFixed(2)}`);
  assert(high - 0.1 >= 0.55, `the title should sit below a high subject, got its centre at ${high.toFixed(2)}`);
  return `freeze at ${p!.at} s for ${Math.round(k)} beats; title above or below the subject`;
});
await test("fx.intro", async () => {
  // A Character intro on generated footage: nobody to cut out, so the freeze holds without a cut-out, and the edit
  // still renders, lands the freeze on a beat with a hit, and passes QC. The clips are long enough for the opening
  // shot to grow into footage no other shot uses (with too little footage the edit simply plays without an intro).
  const beep = "sine=frequency=220:beep_factor=4:sample_rate=48000";
  const sources = [await clip("intro-a", "testsrc2=size=1280x720:rate=30", beep, undefined, 12), await clip("intro-b", "mandelbrot=size=1280x720:rate=30", beep, undefined, 12)];
  const r = await runEdit({
    files: sources,
    jobDir: path.join(dir, "job-intro"),
    options: { vibe: "hype", length: 8, animation: "max", captions: { enabled: false, style: "bold" }, music: "auto", musicMood: "car", resolution: "720p", fx: { intro: true, flash: true } },
  });
  const intro = r.edl.shots[0]?.intro;
  assert(intro, "the opening shot got no intro");
  assert(r.edl.beats?.some((b) => Math.abs(b - intro!.at) < 0.01), `the freeze (${intro!.at} s) isn't on a beat`);
  assert(r.edl.sfxLog?.some((e) => e.kind === "impact" && Math.abs(e.t - intro!.at) < 0.05), "no hit as it freezes");
  assert(r.edl.qc?.status !== "fail", `quality check failed: ${r.edl.qc?.checks.filter((c) => c.status === "fail").map((c) => c.id).join(", ")}`);
  return `freeze at ${intro!.at} s for ${intro!.hold} s on the beat, with a hit; QC ${r.edl.qc?.status}`;
});
await test("cutout.shape", () => {
  // A disc with a small hole and a big gap in it: what the shot judge measures, and what filling keeps open.
  const w = 224;
  const h = 384;
  const a = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const inDisc = Math.hypot(x - 112, y - 200) < 90;
      const hole = Math.hypot(x - 112, y - 150) < 6;
      const gap = Math.hypot(x - 112, y - 240) < 30;
      a[y * w + x] = inDisc && !hole && !gap ? 255 : 0;
    }
  }
  const s = shapeOf(a, w, h);
  assert(Math.abs(s.height - 180 / h) < 0.02, `height ${s.height.toFixed(3)}, expected ${(180 / h).toFixed(3)}`);
  assert(s.holes > 0.1 && s.ragged > 3 && s.ragged < 9, `unexpected shape: holes ${s.holes.toFixed(2)}, ragged ${s.ragged.toFixed(1)}`);
  const filled = fillHoles(a, w, h);
  assert(filled[150 * w + 112] === 255, "the small hole should be filled in");
  assert(filled[240 * w + 112] === 0, "the big gap should stay open");
  const f = shapeOf(filled, w, h);
  assert(f.holes < s.holes && f.holes > 0.1, `holes went from ${s.holes.toFixed(3)} to ${f.holes.toFixed(3)}`);
  return `area ${s.area.toFixed(3)}, holes ${s.holes.toFixed(3)} → ${f.holes.toFixed(3)} filled, ragged ${s.ragged.toFixed(1)}`;
});
await test("cutout.steady", () => {
  // A person (a disc) over 30 matte frames: a two-frame bite, a hand there for one frame, a steady move, a cut to
  // another shot and a frame left empty on purpose. The repair must put back the bite and touch nothing else.
  const w = 64;
  const h = 64;
  const disc = (cx: number, cy: number, r: number, out?: (x: number, y: number) => boolean) => {
    const a = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (Math.hypot(x - cx, y - cy) < r && !out?.(x, y)) a[y * w + x] = 255;
    return a;
  };
  const frames: Uint8Array[] = [];
  for (let i = 0; i < 30; i++) {
    if (i === 4 || i === 5) frames.push(disc(32, 32, 16, (x, y) => x < 28 && y < 28));
    else if (i === 7) {
      const a = disc(32, 32, 16);
      for (let y = 6; y < 14; y++) for (let x = 52; x < 60; x++) a[y * w + x] = 255;
      frames.push(a);
    } else if (i < 10) frames.push(disc(32, 32, 16));
    else if (i < 20) frames.push(disc(32 + (i - 10) * 2, 32, 16));
    else if (i === 25) frames.push(new Uint8Array(w * h));
    else frames.push(disc(12, 32, 10));
  }
  const grey = new Uint8Array(w * h * 3).fill(128);
  const st = new SteadyMatte(w * h, 3);
  const out: Uint8Array[] = [];
  frames.forEach((a, i) => out.push(...st.push(a, i === 25 ? null : grey, i === 20)));
  out.push(...st.flush());
  assert(out.length === 30, `${out.length} frames came out of 30`);
  const at = (i: number, x: number, y: number) => out[i]![y * w + x]!;
  assert(at(4, 24, 24) === 255 && at(5, 24, 24) === 255 && frames[4]![24 * w + 24] === 0, "the bite in frames 4 and 5 wasn't put back");
  assert(at(7, 56, 10) === 255, "the hand that was there for one frame was taken out");
  for (let i = 10; i < 20; i++) assert(out[i]!.every((v, p) => v === frames[i]![p]), `frame ${i} of the steady move was changed`);
  assert([20, 21, 22].every((i) => at(i, 32, 32) === 0), "the person from the shot before the cut was put into the next shot");
  assert(out[25]!.every((v) => v === 0), "the frame left empty on purpose was filled");
  return `a 2-frame bite put back (${st.mended} frames mended); a one-frame hand, a steady move, a cut and an empty frame left as they were`;
});
await test("cutfx.plan", () => {
  // 140 bpm, an intro holding 0.429-2.143 s, then six 2 s shots.
  const bi = 60 / 140;
  const beats = Array.from({ length: 40 }, (_, k) => Math.round(k * bi * 1000) / 1000);
  const shots = [ShotSchema.parse({ assetId: "a", in: 0, out: 3.2, intro: { at: 0.429, hold: 1.714 } }), ...[1, 2, 3, 4, 5, 6].map((i) => ShotSchema.parse({ assetId: "a", in: i * 3, out: i * 3 + 2 }))];
  const plan = { shots, duration: 15.2, beats };
  const flashes = outlineBeats(plan);
  assert(flashes.length > 20 && !flashes.some((b) => b > 0.33 && b < 2.09), "the outline must not flash during the intro's hold");
  const grid = evenGrid(beats);
  assert(grid && Math.abs(grid.bi - bi) < 0.001, "library beats should read as an even grid");
  assert(evenGrid([0, 0.5, 1.2, 1.6, 2.4]) === null, "uneven cuts aren't a grid");
  const trail = cloneWindows(plan);
  assert(trail.length >= 1 && Math.abs(trail[0]![0] - 2.143) < 0.01, `the trail should start on the drop (the end of the hold), got ${trail[0]?.[0]}`);
  const bounds = [0, 3.2, 5.2, 7.2, 9.2, 11.2, 13.2, 15.2];
  assert(trail.every(([a, b]) => bounds.some((s, i) => i + 1 < bounds.length && a >= s - 1e-6 && b <= bounds[i + 1]! + 1e-6)), "a trail window crosses a cut");
  // Judging: a clean person passes; legs alone and a ragged, holed half-person fail.
  const pieces = shotPieces(plan);
  assert(pieces.length === 8 && Math.abs(pieces[1]![0] - 2.143) < 0.002, `the intro's hold should split the first shot: ${JSON.stringify(pieces)}`);
  const frames = pieces.flatMap(([a, b], i) =>
    [a + 0.05, (a + b) / 2, b - 0.05].map((t) => ({ t, ...(i === 2 ? { area: 0.12, height: 0.48, holes: 0.05, ragged: 6.5 } : i === 3 ? { area: 0.29, height: 0.88, holes: 0.27, ragged: 8.2 } : { area: 0.45, height: 0.95, holes: 0.08, ragged: 5 }) })),
  );
  const v = judgeShots(frames, pieces);
  assert(v.clean === pieces.length - 2, `expected ${pieces.length - 2} clean pieces, got ${v.clean}`);
  assert(!v.ranges.some(([a, b]) => a < pieces[2]![1] && b > pieces[2]![0]), "legs alone should not be outlined");
  return `${flashes.length} flashes (none in the hold), trail ${trail.length}x from the drop, ${v.clean}/${pieces.length} pieces clean`;
});
await test("cutfx.render", async () => {
  // A white disc gliding right on black and its matte, through the real graph: the outline flashes on the beat and
  // is off outside the clean range; the trail shows behind the disc only inside its window.
  const W = 540;
  const H = 960;
  const D = 3;
  const video = path.join(dir, "cutfx-disc.mp4");
  const matte = path.join(dir, "cutfx-disc.mkv");
  await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=black:s=${W}x${H}:r=30:d=${D},format=yuv420p,geq=lum='255*lte(hypot(X-(100+150*T)\,Y-480)\,80)':cb=128:cr=128`, "-c:v", "libx264", "-preset", "ultrafast", "-crf", "10", video]);
  await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=black:s=224x384:r=15:d=${D},format=gray,geq=lum='255*lte(hypot(X*${(W / 224).toFixed(4)}-(100+150*T)\,Y*${(H / 384).toFixed(4)}-480)\,80)'`, "-c:v", "ffv1", matte]);
  const fx: PreparedCutFx = { matte, ranges: [[0, 2.2]], outline: [0.5, 1.5], grid: null, clones: [[1, 2]], clean: 1, judged: 1, timings: {}, matteReused: 0 };
  const cf = cutFxGraph({ video: "[0:v]", matte: "[1:v]", width: W, height: H, fps: 30, duration: D, neon: "#3CF2FF", fx });
  const out = path.join(dir, "cutfx-out.mp4");
  await ffmpeg(["-v", "error", "-y", "-i", video, "-i", matte, "-filter_complex", [...cf.graph, `${cf.out}format=yuv420p[v]`].join(";"), "-map", "[v]", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "10", out]);
  const frameAt = async (t: number) => {
    const f = path.join(dir, `cutfx-${t}.rgb`);
    await ffmpeg(["-v", "error", "-y", "-ss", t.toFixed(3), "-i", out, "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "rgb24", f]);
    return readFileSync(f);
  };
  // The share of a thin band just outside the disc (where the ring sits) that shows the neon's colour.
  const ring = (px: Buffer, t: number) => {
    const cx = 100 + 150 * t;
    let tinted = 0;
    let all = 0;
    for (let y = 390; y < 570; y++) {
      for (let x = Math.max(0, Math.floor(cx - 90)); x < Math.min(W, cx + 90); x++) {
        const r = Math.hypot(x - cx, y - 480);
        if (r < 80 || r > 86) continue;
        all++;
        const i = (y * W + x) * 3;
        if (px[i + 1]! - px[i]! > 40 && px[i + 2]! - px[i]! > 40) tinted++;
      }
    }
    return tinted / Math.max(1, all);
  };
  const lum = (px: Buffer, x: number, y: number) => (px[(y * W + x) * 3]! + px[(y * W + x) * 3 + 1]! + px[(y * W + x) * 3 + 2]!) / 3;
  const [before, onBeat, between, inWindow, outside] = await Promise.all([0.3, 0.55, 0.8, 1.7, 2.6].map(frameAt));
  const [rb, ro, rx] = [ring(before!, 0.3), ring(onBeat!, 0.55), ring(outside!, 2.6)];
  assert(ro > 0.3, `the outline should flash on the beat (${(ro * 100).toFixed(0)}% of the ring)`);
  assert(rb < 0.03, `the outline should be faint before the beat (${(rb * 100).toFixed(0)}% of the ring)`);
  assert(rx === 0, `no outline outside the clean range (${(rx * 100).toFixed(0)}% of the ring)`);
  // 22 px behind the disc's trailing edge: the copies cover it inside the window, nothing does outside it.
  const trailIn = lum(inWindow!, 355 - 80 - 22, 480);
  const trailOut = lum(between!, 220 - 80 - 22, 480);
  assert(trailIn > 40, `no trail behind the disc inside the window (brightness ${trailIn.toFixed(0)})`);
  assert(trailOut < 20, `a trail outside the window (brightness ${trailOut.toFixed(0)})`);
  return `outline on ${(ro * 100).toFixed(0)}% of the ring on the beat, ${(rb * 100).toFixed(0)}% before, none outside; trail ${trailIn.toFixed(0)} in its window, ${trailOut.toFixed(0)} outside`;
});

/* ------------------------------ Edit like this video: reading a reference's style ------------------------------ */
/** A reference video from FFmpeg's generators: the shots joined end to end, then one filter over the whole video. */
async function referenceVideo(name: string, shots: string[], whole = ""): Promise<string> {
  const file = path.join(dir, `${name}.mp4`);
  const graph = `${shots.map((s, i) => `${s},setsar=1,format=yuv420p[s${i}]`).join(";")};${shots.map((_, i) => `[s${i}]`).join("")}concat=n=${shots.length}:v=1:a=0${whole ? `,${whole}` : ""}[v]`;
  await ffmpeg(["-v", "error", "-y", "-filter_complex", graph, "-map", "[v]", "-c:v", "libx264", "-preset", "ultrafast", "-pix_fmt", "yuv420p", "-r", "30", file]);
  return file;
}
await test("reference.measure", async () => {
  // Six 0.8 s shots with a white flash on three of the cuts, in black and white, with cinema bars top and bottom.
  const S = "s=360x560:r=30";
  const flash = `color=white:${S}:d=0.1`;
  const shots = [`testsrc2=${S}:d=0.8`, flash, `mandelbrot=${S},trim=duration=0.8`, `smptehdbars=${S}:d=0.8`, flash, `cellauto=${S},trim=duration=0.8`, `testsrc=${S}:d=0.8`, flash, `life=${S}:mold=10,trim=duration=0.8`];
  const m = await measureReference(await referenceVideo("ref-cuts", shots, "hue=s=0,pad=360:640:0:40:black"), path.join(dir, "ref-cuts"));
  const expected = [0.8, 1.7, 2.5, 3.4, 4.2];
  assert(m.cuts.length === expected.length && m.cuts.every((c, i) => Math.abs(c - expected[i]!) <= 0.1), `cuts at ${m.cuts.join(", ")} s, expected ${expected.join(", ")}`);
  assert(m.flashes.length === 3, `${m.flashes.length} white flashes, expected 3`);
  assert(m.letterbox, "the cinema bars were missed");
  assert(m.colour.saturation < 4, `black and white read as saturation ${m.colour.saturation}`);
  assert(m.pace > 0.7 && m.pace < 1, `a shot every ${m.pace} s, expected about 0.8`);
  const s = styleFrom(m, null, "measured");
  assert(s.fx.flash && s.fx.letterbox && s.fx.grade === "mono" && !s.fx.velocity && !s.fx.shake, `the style's effects came out as ${JSON.stringify(s.fx)}`);
  assert(s.aspect === "9:16" && s.vibe === "hype" && !s.talking && s.musicMood === "energetic", `the style came out ${s.aspect}, ${s.vibe}, talking ${s.talking}, music ${s.musicMood}`);
  return `${m.cuts.length} cuts, ${m.flashes.length} flashes, cinema bars, black and white → “${describeStyle(s)}”`;
});
await test("reference.motion", async () => {
  // KivoEdit's own effects must read back: velocity ramps (velocityPts) and the beat shake (engine/motion.ts's exact
  // jolt at 120 bpm). The same footage without them must read as neither: steady movement isn't a ramp or a shake.
  const S = "s=360x640:r=60";
  const moving = [`smptehdbars=${S},scroll=horizontal=0.004`, `testsrc=${S},scroll=horizontal=0.004`, `smptehdbars=${S},negate,scroll=horizontal=-0.004`, `testsrc=${S},vflip,scroll=horizontal=-0.004`, `smptehdbars=${S},hflip,scroll=vertical=0.004`, `testsrc=${S},negate,scroll=vertical=0.004`];
  const ramped = await measureReference(await referenceVideo("ref-ramps", moving.map((s) => `${s},trim=duration=${VELOCITY_GAIN.toFixed(3)},setpts=PTS-STARTPTS,${velocityPts(1)},fps=30`)), path.join(dir, "ref-ramps"));
  const steady = await measureReference(await referenceVideo("ref-steady", moving.map((s) => `${s},trim=duration=1,setpts=PTS-STARTPTS,fps=30`)), path.join(dir, "ref-steady"));
  const T = "s=392x692:r=30";
  const still = [`smptehdbars=${T}:d=2`, `testsrc=${T}:d=2`, `smptehdbars=${T}:d=2,negate`];
  const decay = "exp(-14*mod(t\\,0.5))";
  const shaken = await measureReference(await referenceVideo("ref-shake", still, `crop=360:640:x='16+12*sin(t*71)*${decay}':y='26+19*cos(t*59)*${decay}'`), path.join(dir, "ref-shake"));
  const calm = await measureReference(await referenceVideo("ref-still", still, "crop=360:640:16:26"), path.join(dir, "ref-still"));
  const fx = (m: ReferenceMeasure) => styleFrom(m, null, "measured").fx;
  assert(ramped.ramps >= 0.5 && fx(ramped).velocity, `KivoEdit's velocity ramps read as a ramp share of ${ramped.ramps}`);
  assert(steady.ramps < 0.34 && !fx(steady).velocity, `steady movement read as speed ramps (${steady.ramps})`);
  assert(shaken.jolts >= 18 && fx(shaken).shake, `KivoEdit's beat shake read as ${shaken.jolts} jolts a minute`);
  assert(calm.jolts < 6 && steady.jolts < 6 && !fx(calm).shake && !fx(steady).shake, `still or steady footage read as shaking (${calm.jolts} and ${steady.jolts} a minute)`);
  return `ramps ${ramped.ramps} (steady ${steady.ramps}), shakes ${shaken.jolts}/min (still ${calm.jolts})`;
});
await test("reference.style", () => {
  const base = EditOptionsSchema.parse({ vibe: "hype", length: 30, animation: "medium", captions: { enabled: true, style: "bold" }, music: "auto", autoLength: true, captionsAuto: true });
  const measure: ReferenceMeasure = {
    duration: 12.4,
    width: 1920,
    height: 1080,
    sampled: 12.4,
    cuts: [0.9, 1.8, 2.7, 3.6, 4.5, 5.4, 6.3, 7.2, 8.1, 9],
    flashes: [1.8, 5.4, 9],
    pace: 0.9,
    jolts: 55,
    ramps: 0.4,
    letterbox: false,
    colour: { brightness: 90, saturation: 20, warmth: 2, magenta: 1, contrast: 160, shadows: 0, highlights: 3 },
    speechLike: false,
    sound: true,
  };
  // A montage cut to music: the measured effects come across, the frames add the look and the text.
  const montage: ReferenceView = { summary: "", kind: "montage", vibe: "hype", captions: false, title: true, textOverlays: "many", emojis: false, look: "punch" };
  const s = styleFrom(measure, montage, "vision");
  assert(s.fx.velocity && s.fx.flash && s.fx.shake && s.fx.grade === "punch" && !s.fx.letterbox, `effects ${JSON.stringify(s.fx)}`);
  assert(s.musicMood === "energetic" && s.captions === null && s.graphics === "rich" && s.aspect === "16:9", `music ${s.musicMood}, captions ${JSON.stringify(s.captions)}, graphics ${s.graphics}, ${s.aspect}`);
  const o = EditOptionsSchema.parse(applyReference(base, s, "car-edit.mp4"));
  assert(o.pace === 0.9 && o.length === 12 && !o.autoLength && o.aspect === "16:9" && o.animation === "max" && o.fx?.velocity && o.graphics === "rich", `applied: pace ${o.pace}, ${o.length} s, ${o.aspect}, ${o.animation}, graphics ${o.graphics}`);
  assert(o.reference?.name === "car-edit.mp4" && o.reference.vibe === "hype" && o.brief?.startsWith("Edit it like the user's reference video:"), "the reference's name, style or brief is missing");
  // What the user chose themselves stays.
  const locked = applyReference(base, s, "car-edit.mp4", { length: true, aspect: true, captions: true, animation: true, graphics: true });
  assert(locked.length === 30 && locked.aspect === "9:16" && locked.animation === "medium" && locked.graphics === "subtle", `locked settings changed: ${locked.length} s, ${locked.aspect}, ${locked.animation}, ${locked.graphics}`);
  // Shorts stay 20-60 s, and "keep my cut" keeps the user's timing.
  assert(applyReference({ ...base, shorts: true }, s, "x").length === 20, "a Short was made shorter than 20 s");
  const kept = applyReference({ ...base, keepCut: true }, s, "x");
  assert(kept.pace === undefined && kept.length === 30 && kept.animation === "medium", "“keep my cut” lost the user's timing");
  // A talking head (the frames show one and the transcript agrees): no ramps or shakes on a face, captions as it shows them.
  const talk = styleFrom({ ...measure, pace: 2.4, wordsPerMinute: 150 }, { ...montage, kind: "talking", vibe: "talking", captions: true, captionStyle: "bold", captionPosition: "top" }, "vision");
  assert(talk.talking && !talk.fx.velocity && !talk.fx.shake && talk.captions?.style === "bold" && talk.captions.position === "top", `talking head read as ${JSON.stringify(talk)}`);
  const captioned = applyReference(base, talk, "podcast.mp4");
  assert(captioned.captions.position === "top" && !captioned.captionsAuto, "the talking head's captions didn't carry over");
  // Frames that look like a talking head, with no speech in the sound, are a voiceover-free montage.
  assert(!styleFrom({ ...measure, pace: 2.4 }, { ...montage, kind: "talking" }, "vision").talking, "a silent clip read as a talking head");
  // Measured only: talking over fast cuts is a narrated montage, not a talking head.
  assert(!styleFrom({ ...measure, speechLike: true }, null, "measured").talking, "a narrated montage read as a talking head");
  assert(styleFrom({ ...measure, speechLike: true, pace: 2.6, wordsPerMinute: 150 }, null, "measured").talking, "a slow-cut video full of speech didn't read as talking");
  return `“${describeStyle(s)}”; locks, Shorts, keep-my-cut and talking heads respected`;
});
await test("reference.pace", () => {
  const p = presetFor({ vibe: "hype", fx: NO_FX, pace: 2 });
  assert(p.shotSeconds[0] === 1.5 && p.shotSeconds[1] === 2.7, `a 2 s pace gave shots of ${p.shotSeconds.join("-")} s`);
  const beats = shotBeatsFor(p, 0.5);
  assert(beats.join() === "4,3,4,5", `a 2 s pace at 120 bpm gave ${beats.join()} beats`);
  const fast = shotBeatsFor(presetFor({ vibe: "hype", fx: { ...NO_FX, velocity: true }, pace: 0.3 }), 0.5);
  assert(fast.every((b) => b >= 2), `velocity shots must last two beats or more, got ${fast.join()}`);
  assert(shotBeatsFor(VIBE_PRESETS.hype, 0.5) === VIBE_PRESETS.hype.shotBeats, "without a reference the style's own rhythm must stay");
  // A new style asked for in the chat drops the reference's rhythm and transitions; other changes keep them.
  const o = EditOptionsSchema.parse({ vibe: "hype", length: 30, animation: "medium", captions: { enabled: true, style: "bold" }, music: "auto", pace: 0.9, transitions: ["cut", "flash"] });
  const calmer = applyPatch(o, { vibe: "aesthetic" });
  assert(calmer.pace === undefined && calmer.transitions === undefined, "a new style kept the reference's pace");
  assert(applyPatch(o, { length: 20 }).pace === 0.9, "a length change dropped the reference's pace");
  return `2 s pace → ${p.shotSeconds.join("-")} s shots, ${beats.join("/")} beats at 120 bpm; velocity ≥ 2 beats; a new style resets it`;
});

/* ------------------------------ Pure functions: captions, graphics, music, chat edits ------------------------------ */
await test("captions.ass", () => {
  assert(edl, "needs the end-to-end edit");
  const said = "this is how every caption style renders word by word on the beat".split(" ");
  const step = edl!.duration / (said.length + 1);
  const words: TimelineWord[] = said.map((text, i) => ({ text, start: i * step, end: i * step + step * 0.9, assetId: edl!.shots[0]!.assetId, src: i * step }));
  for (const style of CAPTION_STYLE_IDS) {
    for (const position of ["bottom", "middle", "top"] as const) {
      const ass = buildAss({ ...edl!, graphics: [], captions: { enabled: true, style, position } }, words);
      const lines = ass.split("\n").filter((l) => l.startsWith("Dialogue:")).length;
      assert(lines >= 3, `${style}/${position}: only ${lines} caption events`);
    }
  }
  return `${CAPTION_STYLE_IDS.length} styles × 3 positions render`;
});
// engine/fonts.ts carries each bundled font's line height (it has no file access, so the browser preview can use it).
await test("captions.fonts", () => {
  const lineHeight = (file: string) => {
    const b = readFileSync(file);
    const tables = new Map<string, number>();
    for (let i = 0, n = b.readUInt16BE(4); i < n; i++) tables.set(b.toString("ascii", 12 + i * 16, 16 + i * 16), b.readUInt32BE(20 + i * 16));
    const head = tables.get("head")!;
    const hhea = tables.get("hhea")!;
    return (b.readInt16BE(hhea + 4) - b.readInt16BE(hhea + 6)) / b.readUInt16BE(head + 18);
  };
  for (const [family, file] of Object.entries(BUNDLED_FONTS)) {
    const f = path.join(config.fontsDir, file);
    assert(existsSync(f), `${family}: ${file} is missing from ${config.fontsDir}`);
    const measured = lineHeight(f);
    assert(Math.abs(measured - (LINE_HEIGHTS[family] ?? 0)) < 0.001, `${family}: line height ${measured}, engine/fonts.ts says ${LINE_HEIGHTS[family]}`);
  }
  return `${Object.keys(BUNDLED_FONTS).length} fonts bundled, line heights match`;
});
await test("captions.fontsdir", async () => {
  // The captions pass names the bundled fonts folder inside the filter graph. With the work folder on another drive the
  // path is absolute (a drive's colon on Windows), and a folder's name may hold a space, comma, apostrophe, brackets or a
  // semicolon: escaped, the graph still parses and libass loads the fonts from that very folder, absolute or relative.
  const name = "fonts dir, it's [odd]; ok";
  const odd = path.join(dir, name);
  await mkdir(odd, { recursive: true });
  writeFileSync(path.join(odd, "Anton-Regular.ttf"), readFileSync(path.join(config.fontsDir, BUNDLED_FONTS.Anton!)));
  writeFileSync(
    path.join(dir, "fontsdir.ass"),
    [
      "[Script Info]",
      "ScriptType: v4.00+",
      "PlayResX: 320",
      "PlayResY: 180",
      "",
      "[V4+ Styles]",
      "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
      "Style: Default,Anton,40,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,1,0,5,10,10,10,1",
      "",
      "[Events]",
      "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
      "Dialogue: 0,0:00:00.00,0:00:01.00,Default,,0,0,0,,Hello",
    ].join("\n"),
  );
  for (const p of [odd, path.relative(dir, odd)]) {
    const { stderr } = await ffmpeg(["-v", "verbose", "-f", "lavfi", "-i", "color=c=black:s=320x180:d=0.2", "-vf", `ass=fontsdir.ass:fontsdir=${graphValue(p.replace(/\\/g, "/"))}`, "-f", "null", "-"], { cwd: dir });
    const loaded = stderr.split(/\r?\n/).find((l) => l.includes("Loading font file") && l.includes("Anton-Regular.ttf"));
    assert(loaded?.includes(name), `libass didn't load the font from ${p}`);
  }
  return `the fonts folder, absolute${process.platform === "win32" ? " (with its drive's colon)" : ""} and relative, survives the graph with a space, comma, apostrophe, brackets and a semicolon in its name`;
});
await test("graphics.cap", () => {
  // A 72 s talking video with a point every 3 s: the cap grows with the length and is spread over the whole video,
  // and a designed look (a beat on every key phrase) keeps every one.
  const D = 72;
  const many: Graphic[] = [
    { type: "hook", start: 0, end: 2, text: "The big idea" },
    ...Array.from({ length: 22 }, (_, k): Graphic => ({ type: "callout", start: 3 + k * 3, end: 4.6 + k * 3, text: `Point ${k + 1}` })),
    { type: "cta", start: 70, end: 72, text: "Follow for more" },
  ];
  const rich = sanitizeGraphics(many, D, "rich", true);
  assert(rich.length === 8, `rich kept ${rich.length} of ${many.length}, expected 8 (one every 9 s)`);
  assert(rich.some((g) => g.type === "hook") && rich.some((g) => g.type === "cta"), "the hook or the call to action was dropped");
  const late = rich.filter((g) => g.type === "callout" && g.start > D / 2).length;
  assert(late >= 2, `${late} points in the second half: the cap kept the first ones instead of spreading them`);
  const subtle = sanitizeGraphics(many, D, "subtle", true);
  assert(subtle.length === 4, `subtle kept ${subtle.length}, expected 4`);
  const short = sanitizeGraphics(many.filter((g) => g.end <= 15), 15, "rich", true);
  assert(short.length === 5, `a 15 s video kept ${short.length} of 5`);
  const look = sanitizeGraphics(many, D, "rich", true, true);
  assert(look.length === many.length, `a designed look kept ${look.length} of ${many.length}`);
  return `72 s: rich ${rich.length} (${late} in the second half), subtle ${subtle.length}, a designed look all ${look.length}`;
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
await test("graphics.html", async () => {
  assert(edl, "needs the end-to-end edit");
  // Where and when: every type and title style gets a spec with its rows inside the frame and its moving moments
  // inside its time; a held graphic is captured once.
  const half = { ...edl!, width: 540, height: 960, talking: true, fx: undefined, shots: edl!.shots.map((s) => ({ ...s, intro: undefined })) } as EDL;
  const all: Graphic[] = [
    { type: "callout", start: 0.5, end: 2.5, text: "Day 1 in Tokyo" },
    { type: "number", start: 3, end: 5, text: "steps a day", value: "10,000" },
    { type: "list", start: 5.5, end: 8.5, text: "Morning routine", items: ["Water first", "Ten minutes of light", "A short walk"] },
    { type: "emphasis", start: 9, end: 10.2, text: "Wait" },
    { type: "cta", start: 10.5, end: 13, text: "Follow for part 2" },
    { type: "progress", start: 0, end: 13, text: "" },
  ];
  const hooks = (["box", "poster", "cinema", "marker", "comic"] as const).map((hookStyle) => graphicSpecs({ ...half, hookStyle }, [{ type: "hook", start: 0, end: 1.6, text: "3 things I wish I knew before" }])[0]!);
  const specs = [...hooks, ...graphicSpecs(half, all)];
  assert(specs.length === 10, `expected 10 graphics drawn in Chrome (the progress bar stays in libass), got ${specs.length}`);
  for (const sp of specs) {
    const len = sp.end - sp.start;
    assert(sp.band.y >= 0 && sp.band.h > 0 && sp.band.y + sp.band.h <= 960, `${sp.kind}: rows ${sp.band.y}+${sp.band.h} are outside the frame`);
    assert(sp.motion.every(([a, b]) => a >= 0 && b <= len + 1e-6 && b > a), `${sp.kind}: a moving stretch is outside its time`);
    const frames = Math.round(len * 30);
    const changing = changingFrames(sp.motion, 30, frames);
    assert(changing[0] === 0 && (sp.kind === "cinema" || changing.length < frames), `${sp.kind}: ${changing.length} of ${frames} frames would be captured`);
  }
  // The intro title lands where the Character intro's subject leaves room.
  const intro = graphicSpecs({ ...half, shots: [{ ...half.shots[0]!, intro: { at: 0.5, hold: 1.4 } }, ...half.shots.slice(1)] } as EDL, [{ type: "hook", start: 0.6, end: 1.9, text: "Meet the new beast" }], { x0: 0.3, y0: 0.45, x1: 0.7, y1: 1 } as never);
  assert(intro[0]?.kind === "intro" && intro[0].y < 960 * 0.45, `the intro title should sit above the subject: ${intro[0]?.kind} at ${intro[0]?.y}`);
  // Text the user typed only ever goes into the page as text: the page builds its elements with the DOM, never HTML.
  assert(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(graphicsPage(() => "")), "the graphics page must not parse text as HTML");
  // Drawn: every graphic at half size, in one pass.
  const jobs: LayerJob[] = specs.map((spec, i) => ({ content: { comp: "graphic", spec }, width: 540, height: 960, fps: 10, duration: spec.end - spec.start, band: true, out: path.join(dir, `gfx-${i}-${spec.kind}.mov`) }));
  const stats = await renderLayers(jobs);
  jobs.forEach((j, i) => {
    assert(existsSync(j.out) && statSync(j.out).size > 2000, `Chrome didn't draw the ${specs[i]!.kind} graphic`);
    assert(stats[i]!.captured > 0 && stats[i]!.captured <= stats[i]!.frames, `${specs[i]!.kind}: nothing captured`);
  });
  const captured = stats.reduce((t, x) => t + x.captured, 0);
  const frames = stats.reduce((t, x) => t + x.frames, 0);
  return `${specs.length} graphics (5 title styles, callout, number, list, emphasis, call to action) drawn in ${((stats[0]?.ms ?? 0) / 1000).toFixed(1)}s, ${captured} of ${frames} frames captured`;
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
  const big = parseInstruction("Bigger captions", options);
  assert(big?.patch.captions?.size === 1.25, `“Bigger captions” should grow them, got ${big?.patch.captions?.size}`);
  const top = parseInstruction("Captions at the top", options);
  assert(top?.patch.captions?.position === "top", "“Captions at the top” should move them up");
  const quiet = parseInstruction("no emojis and no sound effects", options);
  assert(quiet?.patch.emojis === false && quiet?.patch.sfx === false, "“no emojis and no sound effects” should switch both off");
  const es = parseInstruction("captions in Spanish", options);
  assert(es?.patch.captions?.language === "es", "“captions in Spanish” should translate them");
  assert(parseInstruction("add a clone trail", options)?.patch.fx?.clones === true, "“add a clone trail” should switch the trail on");
  assert(parseInstruction("remove the beat outline", options)?.patch.fx?.outline === false, "“remove the beat outline” should switch it off");
  assert(parseInstruction("add a character intro", options)?.patch.fx?.intro === true, "“add a character intro” should switch it on");
  // Requests about something else that share a word stay with the AI editor.
  assert(!parseInstruction("captions with an outline", options)?.patch.fx, "“captions with an outline” is about the captions, not the beat outline");
  assert(!parseInstruction("add an intro", options)?.patch.fx, "“add an intro” may mean a title card, not a character intro");
  return "plain-word requests are understood without AI (length, format, caption size, place and language, switches, cut-out effects)";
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
/* ------------------------------ AI providers (offline: stand-in APIs, nothing leaves this machine) ------------------------------ */
/** Run fn with these env vars set, then put them back. */
function withEnvSync<T>(vars: Record<string, string>, fn: () => T): T {
  const before = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  Object.assign(process.env, vars);
  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(before)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}
async function withEnv<T>(vars: Record<string, string>, fn: () => Promise<T> | T): Promise<T> {
  const before = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  Object.assign(process.env, vars);
  try {
    return await fn();
  } finally {
    for (const [k, v] of Object.entries(before)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}
/** The AI settings at their defaults (a developer's .env may change them). */
const AI_DEFAULTS = Object.fromEntries(
  ["CLAUDE_PLANNER_MODEL", "CLAUDE_VISION_MODEL", "CLAUDE_PRO_MODEL", "CLAUDE_EDITOR_MODEL", "AI_DIRECTOR", "AI_EDITOR", "GROQ_PLANNER_MODEL", "GROQ_FALLBACK_MODEL", "VISION_MODEL", ...["HAIKU", "SONNET", "OPUS", "FABLE"].flatMap((f) => [`CLAUDE_${f}_INPUT_PRICE`, `CLAUDE_${f}_OUTPUT_PRICE`])].map((k) => [k, ""]),
);
/** A value deep in parsed JSON; undefined when the path isn't there. */
const at = (o: unknown, ...keys: string[]): unknown => keys.reduce<unknown>((v, k) => (v && typeof v === "object" ? (v as Record<string, unknown>)[k] : undefined), o);
/** Stands in for the Claude and Groq APIs: every request is recorded and answered here, none is sent. */
function fakeAiApis() {
  const real = globalThis.fetch;
  const calls: Array<{ api: "claude" | "groq"; body: Record<string, unknown>; headers: Headers }> = [];
  let reply: (api: "claude" | "groq", body: Record<string, unknown>) => { status?: number; json: unknown } = () => ({ status: 500, json: {} });
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : String(input);
    const api = url.startsWith("https://api.anthropic.com/") ? "claude" : url.startsWith("https://api.groq.com/") ? "groq" : null;
    if (!api) return real(input, init);
    const body = (typeof init?.body === "string" ? JSON.parse(init.body) : {}) as Record<string, unknown>;
    calls.push({ api, body, headers: new Headers(init?.headers) });
    const r = reply(api, body);
    return new Response(JSON.stringify(r.json), { status: r.status ?? 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  return {
    calls,
    answer(fn: typeof reply) {
      reply = fn;
      calls.length = 0;
    },
    restore: () => void (globalThis.fetch = real),
  };
}
const claudeReply = (text: string, more: Record<string, unknown> = {}) => ({
  id: "msg_offline",
  type: "message",
  role: "assistant",
  model: "claude-haiku-5-5",
  content: text ? [{ type: "text", text }] : [],
  stop_reason: "end_turn",
  stop_details: null,
  usage: { input_tokens: 1200, output_tokens: 80 },
  ...more,
});
const groqReply = (text: string) => ({ choices: [{ message: { content: text } }], usage: { prompt_tokens: 900, completion_tokens: 60 } });

await test("ai.claude", () =>
  withEnv({ ...AI_DEFAULTS, ANTHROPIC_API_KEY: "" }, async () => {
    assert(claudeModelFor("plan") === null && !aiReady() && !visionReady(), "with no AI key nothing should be picked (the rules edit)");
    return withEnv({ ANTHROPIC_API_KEY: "sk-ant-offline-models" }, async () => {
      // Unless set, Opus 5.5 plans and directs on every plan, Sonnet 5.5 makes the AI editor's chat changes, and Haiku 5.5
      // views the clips.
      const tasks = ["plan", "chat", "quick"] as const;
      assert(tasks.every((t) => claudeModelFor(t, "standard") === "claude-opus-5-5" && claudeModelFor(t, "pro") === "claude-opus-5-5") && config.claudeVisionModel === "claude-haiku-5-5", "Opus should plan and direct by default, and Haiku view the clips");
      assert(claudeModelFor("edit", "standard") === "claude-sonnet-5-5" && claudeModelFor("edit", "pro") === "claude-sonnet-5-5", "Sonnet should make the AI editor's chat changes by default, on every plan");
      assert(config.aiDirector && config.aiEditor, "the director and the AI editor should be on by default");
      await withEnv({ AI_DIRECTOR: "off", AI_EDITOR: "off" }, () => assert(!config.aiDirector && !config.aiEditor, "AI_DIRECTOR=off and AI_EDITOR=off should turn them off"));
      // Set apart: the planner model on Agent, Creator and the trial (and the quick jobs), the Pro model on Pro and for the
      // one-shot chat planner's changes.
      await withEnv({ CLAUDE_PLANNER_MODEL: "claude-haiku-5-5", CLAUDE_PRO_MODEL: "claude-sonnet-5-5" }, async () => {
        assert(claudeModelFor("plan", "standard") === "claude-haiku-5-5" && claudeModelFor("quick", "pro") === "claude-haiku-5-5", "the planner model should plan on Agent, Creator and the trial and do the quick jobs");
        assert(claudeModelFor("plan", "pro") === "claude-sonnet-5-5" && claudeModelFor("chat", "standard") === "claude-sonnet-5-5", "the Pro model should plan on Pro and make the one-shot chat changes");
        assert((await withAiTier("pro", async () => claudeModelFor("plan"))) === "claude-sonnet-5-5" && claudeModelFor("plan") === "claude-haiku-5-5", "a Pro job should plan with the Pro model; outside a job the tier is standard");
        await withEnv({ CLAUDE_PRO_MODEL: "off" }, () => assert(claudeModelFor("chat", "pro") === "claude-haiku-5-5", "CLAUDE_PRO_MODEL=off should leave chat changes to the planner model"));
        // The AI editor's chat changes use CLAUDE_EDITOR_MODEL on every plan; off = they follow planning. The director
        // stays on the planning model.
        await withEnv({ CLAUDE_EDITOR_MODEL: "off" }, () =>
          assert(claudeModelFor("edit", "standard") === "claude-haiku-5-5" && claudeModelFor("edit", "pro") === "claude-sonnet-5-5", "CLAUDE_EDITOR_MODEL=off should leave the AI editor on the model that plans"),
        );
        await withEnv({ CLAUDE_EDITOR_MODEL: "claude-opus-5-5" }, () =>
          assert(claudeModelFor("edit", "standard") === "claude-opus-5-5" && claudeModelFor("edit", "pro") === "claude-opus-5-5" && claudeModelFor("plan", "standard") === "claude-haiku-5-5", "CLAUDE_EDITOR_MODEL should make the chat changes on every plan, and only them"),
        );
      });
      await withEnv({ CLAUDE_PLANNER_MODEL: "off" }, () => assert(claudeModelFor("plan", "standard") === null && aiReady(), "CLAUDE_PLANNER_MODEL=off should leave planning to Groq"));
      // Structured outputs: closed objects, none of the bounds the API rejects, a field named like a keyword kept.
      const s = strictSchema({
        $schema: "https://json-schema.org/draft/2020-12/schema",
        type: "object",
        properties: {
          speed: { type: "number", minimum: 0.5, maximum: 2 },
          shots: { type: "array", minItems: 3, maxItems: 9, items: { type: "object", properties: { minimum: { type: "string" } }, required: ["minimum"] } },
          mood: { type: "string", enum: [] },
        },
        required: ["shots"],
      });
      assert(s && !("$schema" in s) && s.additionalProperties === false, "the plan schema should be closed, without $schema");
      assert(at(s, "properties", "speed", "minimum") === undefined && at(s, "properties", "speed", "maximum") === undefined, "number bounds should be left out");
      assert(at(s, "properties", "shots", "minItems") === undefined && at(s, "properties", "shots", "maxItems") === undefined, "array bounds above 1 should be left out");
      assert(at(s, "properties", "shots", "items", "additionalProperties") === false && at(s, "properties", "shots", "items", "properties", "minimum") !== undefined, "nested objects close, and a field called minimum stays");
      assert(at(s, "properties", "mood", "enum") === undefined, "an empty enum should be left out");
      const wide = strictSchema({ type: "object", properties: Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`f${i}`, { type: "string" }])) });
      assert(wide === null, "more than 24 optional fields can't be compiled, so the JSON should be asked for in words");
      // Prices per million tokens: Haiku $0.10/$0.50 (five times past a 100K prompt), Sonnet $2/$10.
      const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
      assert(near(claudeCost("claude-haiku-5-5", 100_000, 1e6), 0.51), `Haiku 100K in + 1M out should cost $0.51, not $${claudeCost("claude-haiku-5-5", 100_000, 1e6)}`);
      assert(near(claudeCost("claude-haiku-5-5", 200_000, 1000), ((200_000 * 0.1 + 1000 * 0.5) * 5) / 1e6), "a Haiku prompt over 100K tokens bills at five times the rate");
      assert(near(claudeCost("claude-sonnet-5-5", 1e6, 1e6), 12), "Sonnet 1M in + 1M out should cost $12");
      await withEnv({ CLAUDE_SONNET_INPUT_PRICE: "3" }, () => assert(near(claudeCost("claude-sonnet-5-5", 1e6, 0), 3), "CLAUDE_SONNET_INPUT_PRICE should override the price"));
      const sum = addUsages({ ...newUsage(), claudeUsd: 0.01, groqInputTokens: 1000, ai: ["view a1 claude-haiku-5-5"] }, { ...newUsage(), claudeUsd: 0.02, ai: ["plan claude-haiku-5-5"] });
      assert(near(sum.claudeUsd, 0.03) && sum.groqInputTokens === 1000 && sum.ai.length === 2 && estimateCost(sum) >= 0.03, "the analysis and the render's usage should add up, Claude included in the job's cost");
      assert(jsonOnly('```json\n{"a":1}\n```') === '{"a":1}', "a fenced answer should come out as bare JSON");
      return "Haiku views and plans, Sonnet plans on Pro and makes chat changes; plan schemas fit structured outputs; each call is priced";
    });
  }),
);

await test("ai.fallback", () =>
  // Haiku planning and Sonnet on Pro, set apart, to see each request's shape; then Opus, the default.
  withEnv({ ...AI_DEFAULTS, CLAUDE_PLANNER_MODEL: "claude-haiku-5-5", CLAUDE_PRO_MODEL: "claude-sonnet-5-5", ANTHROPIC_API_KEY: "sk-ant-offline-fallback", GROQ_API_KEY: "gsk-offline" }, async () => {
    const schema = { type: "object", properties: { title: { type: "string", maxLength: 40 } }, required: ["title"] };
    const fake = fakeAiApis();
    const warn = console.warn;
    console.warn = () => undefined;
    try {
      // 1. Claude declines: Groq answers, and both calls are counted.
      fake.answer((api) => (api === "claude" ? { json: claudeReply("", { stop_reason: "refusal", stop_details: { type: "refusal", category: "cyber" } }) } : { json: groqReply('{"title":"From Groq"}') }));
      const usage = newUsage();
      const first = await generate({ task: "plan", contents: "Plan it.", config: { responseMimeType: "application/json", responseJsonSchema: schema, temperature: 0.7 }, thinking: ThinkingLevel.MEDIUM, timeoutMs: 10_000, usage });
      assert(first.model === "openai/gpt-oss-120b" && JSON.parse(first.res.text).title === "From Groq", `Groq should answer after Claude declines (got ${first.model})`);
      assert(fake.calls.length === 2 && fake.calls[0]?.api === "claude" && fake.calls[1]?.api === "groq", `expected Claude then Groq, got ${fake.calls.map((x) => x.api).join(", ")}`);
      const c = fake.calls[0]!;
      assert(c.body.model === "claude-haiku-5-5" && at(c.body, "thinking", "type") === "adaptive" && at(c.body, "output_config", "effort") === "medium", "Haiku should plan standard edits, thinking adaptively at the request's effort");
      assert(at(c.body, "output_config", "format", "schema", "additionalProperties") === false && at(c.body, "output_config", "format", "schema", "properties", "title", "maxLength") === undefined, "the schema should be enforced, in the form structured outputs take");
      assert(!("temperature" in c.body) && !("fallbacks" in c.body), "Haiku takes no sampling settings and has no server-side fallback");
      assert(usage.claudeInputTokens === 1200 && usage.groqInputTokens === 900 && usage.ai.join() === "plan openai/gpt-oss-120b", "a declined call is still counted; the step names the model that answered");
      // 2. A schema the API won't compile: asked again with the schema in words.
      fake.answer((_api, body) =>
        at(body, "output_config", "format")
          ? { status: 400, json: { type: "error", error: { type: "invalid_request_error", message: "output_config.format.schema: Schema is too complex for compilation" } } }
          : { json: claudeReply('Here it is: {"title":"In words"}') },
      );
      const second = await generate({ task: "plan", contents: "Plan it.", config: { responseMimeType: "application/json", responseJsonSchema: schema }, thinking: ThinkingLevel.LOW, timeoutMs: 10_000 });
      assert(second.model === "claude-haiku-5-5" && JSON.parse(second.res.text).title === "In words", "Claude should answer the second time, as bare JSON");
      assert(fake.calls.length === 2 && String(at(fake.calls[1]!.body, "messages", "0", "content", "0", "text")).includes("matches this JSON schema"), "the resent request should carry the schema in the prompt");
      // 3. Pro: Sonnet plans, with the server-side fallback on.
      fake.answer(() => ({ json: claudeReply('{"title":"Pro"}', { model: "claude-sonnet-5-5" }) }));
      await withAiTier("pro", () => generate({ task: "plan", contents: "Plan it.", config: { responseJsonSchema: schema }, thinking: ThinkingLevel.MEDIUM, timeoutMs: 10_000 }));
      const pro = fake.calls[0];
      assert(pro?.body.model === "claude-sonnet-5-5" && pro.body.fallbacks === "default" && /server-side-fallback-2026-07-01/.test(pro.headers.get("anthropic-beta") ?? ""), "Sonnet should plan Pro edits with the server-side fallback on");
      // Opus 5.5, the default, has it too.
      await withEnv({ CLAUDE_PLANNER_MODEL: "" }, async () => {
        fake.answer(() => ({ json: claudeReply('{"title":"Opus"}', { model: "claude-opus-5-5" }) }));
        await generate({ task: "plan", contents: "Plan it.", config: { responseJsonSchema: schema }, thinking: ThinkingLevel.MEDIUM, timeoutMs: 10_000 });
        const opus = fake.calls[0];
        assert(opus?.body.model === "claude-opus-5-5" && opus.body.fallbacks === "default" && at(opus.body, "thinking", "type") === "adaptive", "Opus, the default, should plan with the server-side fallback on");
      });
      // 4. Viewing: the contact sheets go to Claude as images, ahead of the question.
      const sheet = path.join(dir, "ai-sheet.jpg");
      writeFileSync(sheet, Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
      fake.answer(() => ({ json: claudeReply('{"summary":"ok"}') }));
      const seen = newUsage();
      await askVision([sheet], "Describe the frames.", seen);
      const content = at(fake.calls[0]?.body, "messages", "0", "content");
      assert(Array.isArray(content) && at(content[0], "type") === "image" && at(content[0], "source", "media_type") === "image/jpeg" && at(content.at(-1), "type") === "text", "the sheets should go as image blocks ahead of the text");
      assert(at(fake.calls[0]?.body, "output_config", "effort") === "low" && seen.ai.join() === "view claude-haiku-5-5", "viewing should be a quick look by Haiku");
      // 5. Claude can't view: Groq's vision model does.
      fake.answer((api) => (api === "claude" ? { status: 529, json: { type: "error", error: { type: "overloaded_error", message: "Overloaded" } } } : { json: groqReply('{"summary":"from groq"}') }));
      const backup = newUsage();
      const reply = await askVision([sheet], "Describe the frames.", backup);
      assert(reply.includes("from groq") && backup.ai.join() === "view qwen/qwen3.8-27b", `Groq vision should take over when Claude is overloaded (got ${backup.ai.join()})`);
    } finally {
      fake.restore();
      console.warn = warn;
    }
    return "Claude declines → Groq answers (both counted); a schema it can't compile is asked for in words; Sonnet and Opus (the default) plan with the server fallback; sheets go as images, Groq views when Claude can't";
  }),
);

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
await test("cutout.memo", async () => {
  // A trim moves every later shot by an odd number of frames. The next version still finds the untouched shot's
  // pictures in the memo (frames are taken at the same places in each shot), and its matte is a fresh run's. Each frame
  // is known by its own time, so the untouched shot's are known 0.1 s earlier (the look's head samples move with it).
  if (!matteAvailable()) throw new Error("assets/models/modnet.onnx is missing");
  const W = 540;
  const H = 960;
  const shot = async (name: string, src: string, frames: number) => {
    const f = path.join(dir, `memo-${name}.mp4`);
    await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-i", `${src}=size=${W}x${H}:rate=30`, "-frames:v", String(frames), "-c:v", "libx264", "-preset", "ultrafast", "-crf", "17", "-g", "30", "-pix_fmt", "yuv420p", f]);
    return f;
  };
  const join = async (name: string, parts: string[]) => {
    const list = path.join(dir, `memo-${name}.txt`);
    writeFileSync(list, parts.map((p) => `file '${p.replace(/\\/g, "/")}'`).join("\n"));
    const f = path.join(dir, `memo-${name}.mp4`);
    await ffmpeg(["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", f]);
    return f;
  };
  const [one, oneTrimmed, two] = await Promise.all([shot("one", "testsrc2", 30), shot("one-trim", "testsrc2", 27), shot("two", "testsrc", 30)]);
  const a = await join("a", [one, two]);
  const b = await join("b", [oneTrimmed, two]);
  const size = { ...matteSize(W, H), clean: false };
  const run = async (video: string, seconds: number, cut: number, from: string[], tag: string) => {
    const tmp = await mkdtemp(path.join(dir, `memo-${tag}-`));
    const memo = await MatteMemo.open(from, { ...size, tmp });
    const keep: MatteFrames = new Map();
    try {
      const m = await personMatte(video, path.join(dir, `memo-${tag}.mkv`), { width: W, height: H, duration: seconds, fps: 15, srcFps: 30, cuts: [cut], memo, keep });
      await memo.save(path.join(tmp, "saved"), m.pictures ?? []);
      return { m, hits: memo.hits, saved: path.join(tmp, "saved"), keep };
    } finally {
      memo.close();
    }
  };
  const va = await run(a, 2, 1, [], "a");
  const vb = await run(b, 1.9, 0.9, [va.saved], "b");
  const fresh = await run(b, 1.9, 0.9, [], "fresh");
  const gray = async (f: string) => {
    await ffmpeg(["-v", "error", "-y", "-i", f, "-f", "rawvideo", "-pix_fmt", "gray", `${f}.gray`]);
    return readFileSync(`${f}.gray`);
  };
  const [xb, xf] = await Promise.all([gray(vb.m.file), gray(fresh.m.file)]);
  assert(xb.length > 0 && xb.length === xf.length, `matte sizes differ: ${xb.length} and ${xf.length} bytes`);
  let off = 0;
  for (let i = 0; i < xb.length; i++) if (Math.abs(xb[i]! - xf[i]!) > 1) off++;
  const frames = vb.m.pictures?.length ?? 0;
  // Shot two starts on frame 27 of version B: matte frames 14 on are its pictures.
  const later = frames - 14;
  assert(fresh.hits === 0, "a fresh memo found pictures");
  assert(vb.hits >= later, `only ${vb.hits} of ${frames} frames found in the memo after the trim (the untouched shot alone has ${later})`);
  assert(off <= xb.length * 0.001, `the matte made from the memo differs from a fresh run in ${off} pixels`);
  // Shot two from 1 s in version A, from 0.9 s in B (its very last frame, past the end of its grid, may differ).
  const moved = new Set([...va.keep.keys()].filter((ms) => ms >= 1000).map((ms) => ms - 100));
  const after = [...vb.keep.keys()].filter((ms) => ms >= 900);
  const astray = after.filter((ms) => !moved.has(ms));
  assert(after.length >= later - 1 && astray.length <= 1, `the untouched shot's frames aren't known 0.1 s earlier after the trim (${astray.length} of ${after.length} aren't: ${astray.slice(0, 4).join(", ")} ms)`);
  // A whole 8-second chunk picks 120 frames: FFmpeg must take the selection and give back exactly those frames.
  const picks = Array.from({ length: 120 }, (_, k) => 2 * k + (k % 3 === 0 ? 1 : 0));
  const tiny = path.join(dir, "memo-select.gray");
  await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=size=32x32:rate=30:duration=8", "-vf", `${frameSelect(picks)},format=gray`, "-fps_mode", "passthrough", "-f", "rawvideo", tiny]);
  assert(readFileSync(tiny).length === 120 * 32 * 32, `the 120-frame selection gave ${readFileSync(tiny).length / 1024} frames`);
  // The look's head probe: each shot's first frame, then one every 2 s of it. A 0.4 s trim of the first shot moves the
  // other shots' frames 12 frames earlier, every one of them (they're where those shots' beats move to).
  const before = probeFrames(10, 30, [3, 6.5], 2);
  const trimmed = probeFrames(9.6, 30, [2.6, 6.1], 2);
  assert(before.join() === "0,60,90,150,195,255", `the probe's frames: ${before.join(", ")}`);
  assert(trimmed.join() === [0, 60, ...before.slice(2).map((f) => f - 12)].join(), `after the trim the probe's frames are ${trimmed.join(", ")}`);
  return `after a 3-frame trim, ${vb.hits} of ${frames} frames came from the memo (the untouched shot: all ${later}), and the matte matches a fresh run; the head probe's frames moved with their shots`;
});
await test("render.long-graph", async () => {
  // A filter graph too long for a command line goes to FFmpeg in a file (Windows refuses a command line over 32,767
  // characters, Linux an argument over 128 KiB): a 39 s Headline edit's graph was 30,570 characters and its render
  // failed with "spawn ENAMETOOLONG". Short commands stay as they are.
  await mkdir(dir, { recursive: true });
  const out = path.join(dir, "long-graph.png");
  await rm(out, { force: true });
  const short = ["-v", "error", "-filter_complex", "color=c=red:s=64x64:d=0.1[v]", "-map", "[v]", "-frames:v", "1", out];
  assert((await graphFromFile(short, dir)) === null, "a short command was changed");
  // Valid however long: FFmpeg skips the white space between a filter and the next.
  const graph = `color=c=red:s=64x64:d=0.1${" ".repeat(LONGEST_COMMAND)},format=rgb24[v]`;
  const args = ["-v", "error", "-filter_complex", graph, "-map", "[v]", "-frames:v", "1", out];
  const moved = await graphFromFile(args, dir);
  assert(moved !== null, "the long graph stayed on the command line");
  const at = moved!.args.indexOf("-/filter_complex");
  assert(at >= 0 && !moved!.args.includes(graph), `not read from a file: ${moved!.args.slice(0, 4).join(" ")}`);
  const file = moved!.args[at + 1]!;
  assert(readFileSync(file, "utf8") === graph, "the graph file doesn't hold the graph");
  await moved!.cleanup();
  assert(!existsSync(file), "the graph file was left behind");
  await ffmpeg(args);
  assert(existsSync(out) && statSync(out).size > 0, "FFmpeg didn't render from the long graph");
  return `a ${graph.length.toLocaleString("en-US")}-character graph rendered from a file (over ${LONGEST_COMMAND.toLocaleString("en-US")} goes to a file); short commands unchanged`;
});
await test("render.picture", async () => {
  // The picture below the captions is kept in spare time (engine/render.ts, engine/spare-time.ts). The queue: the newest
  // task first, a task under the same key replaced, a task stopped for a job back in line, everything run on a drain.
  const ran: string[] = [];
  const task = (key: string, ms = 0) => ({
    key,
    what: key,
    run: (signal: AbortSignal) =>
      new Promise<void>((res, rej) => {
        const t = setTimeout(() => (ran.push(key), res()), ms);
        signal.addEventListener("abort", () => (clearTimeout(t), rej(new Error("stopped"))), { once: true });
      }),
  });
  laterInSpareTime(task("a"));
  laterInSpareTime(task("a"));
  laterInSpareTime(task("b", 400));
  spareWork();
  await new Promise((r) => setTimeout(r, 50));
  await stopSpareWork();
  assert(ran.length === 0, `a stopped task finished: ${ran.join(", ")}`);
  await drainSpareWork();
  assert(ran.join(",") === "b,a", `ran ${ran.join(",")}, expected b (the newest, stopped and first in line again) then a (once)`);
  // The picture's pass joins the shots' sound on its own; the full pass joins it alongside the picture. Shots as
  // renderShot makes them (spare frames at the end, sound padded past them) must give the very same samples either way.
  const frames = [27, 31, 22];
  const shots = await Promise.all(
    frames.map(async (f, i) => {
      const file = path.join(dir, `picture-shot-${i}.mp4`);
      const len = (f + SHOT_SLACK_FRAMES) / 30;
      await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-i", `testsrc2=size=160x284:rate=30:duration=${len.toFixed(4)}`, "-f", "lavfi", "-i", `sine=frequency=${300 + 150 * i}:sample_rate=48000:duration=${(len * 0.8).toFixed(4)}`, "-af", `apad=whole_dur=${len.toFixed(4)}`, "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-ar", "48000", "-ac", "2", "-t", len.toFixed(4), file]);
      return file;
    }),
  );
  const joint = [...joinShots(frames, 30), "[cv0]nullsink"];
  const alone = joinShotsSound(frames, 30);
  const pcm = async (graph: string[], tag: string) => {
    const f = path.join(dir, `picture-sound-${tag}.raw`);
    await ffmpeg(["-v", "error", "-y", ...shots.flatMap((x) => ["-i", x]), "-filter_complex", graph.join(";"), "-map", "[ca]", "-f", "s16le", "-acodec", "pcm_s16le", f]);
    return readFileSync(f);
  };
  const [a, b] = await Promise.all([pcm(joint, "joint"), pcm(alone, "alone")]);
  const want = Math.round((frames.reduce((x, y) => x + y, 0) / 30) * 48000) * 4;
  assert(a.length === want && b.length === want, `sound lengths ${a.length} and ${b.length} bytes, expected ${want}`);
  assert(a.equals(b), "the shots' sound joined on its own differs from the sound joined alongside the picture");
  // Every joined frame is paired with its own frame of the cut-out, after the cuts too: the stand-in cut-out is a grey
  // ramp (frame k at level 3k+8), which alphamerge puts in each picture frame's alpha. Joined frame times are in
  // microseconds, and without the frame clock a frame after a cut can land a microsecond early and take the frame before.
  const total = frames.reduce((x, y) => x + y, 0);
  const paired = path.join(dir, "picture-paired.gray");
  await ffmpeg([
    "-v", "error", "-y", ...shots.flatMap((x) => ["-i", x]),
    "-filter_complex",
    [
      ...joinShots(frames, 30),
      "[ca]anullsink",
      "[cv0]scale=32:32,format=yuva420p[pic]",
      `color=c=black:s=32x32:r=30:d=${(total / 30).toFixed(4)},format=gray,geq=lum='mod(3*N+8,256)'[m]`,
      "[pic][m]alphamerge,alphaextract,crop=8:8:12:12,scale=1:1:flags=area,format=gray[out]",
    ].join(";"),
    "-map", "[out]", "-frames:v", String(total), "-f", "rawvideo", "-pix_fmt", "gray", paired,
  ]);
  const levels = [...readFileSync(paired)];
  const off = levels.flatMap((v, k) => (Math.abs(v - ((3 * k + 8) % 256)) > 1 ? [`${k}:${Math.round((v - 8) / 3)}`] : []));
  assert(levels.length === total && !off.length, `${levels.length} of ${total} frames; paired with another frame of the cut-out (frame:cut-out frame): ${off.slice(0, 8).join(" ")}`);
  return `spare-time queue ok; the shots' sound joins sample for sample the same without the picture (${(want / 4 / 48000).toFixed(3)} s); all ${total} frames paired with their own cut-out frame`;
});

await test("looks.layers", () => {
  // A 20-second talk: the planner's beats plus the gaps filled from the transcript; then the giant words Headline falls
  // back on with no transcript (from the graphics alone), their sections, cut-out and sounds.
  const said = "Most people never build a morning routine because they think it takes hours. It doesn't. Ten minutes of light, water and a short walk changes your whole day. Second, sleep early so the morning is easy. Do this and your energy doubles.".split(" ");
  const words = said.map((text, i) => ({ text, start: 0.3 + i * 0.47, end: 0.3 + i * 0.47 + 0.4 }));
  const base = {
    ...(edl as EDL),
    width: 1080,
    height: 1920,
    duration: 20,
    words: words.map((w) => ({ ...w, assetId: "a1", src: w.start })),
    graphics: [
      { type: "hook", start: 0, end: 2.4, text: "3 things I wish I knew" },
      { type: "callout", start: 3, end: 5, text: "Morning light" },
      { type: "emphasis", start: 6, end: 6.8, text: "power" },
      { type: "number", start: 8, end: 9.5, text: "minutes a day", value: "10" },
      { type: "callout", start: 11, end: 13, text: "2 · Sleep early" },
      { type: "list", start: 14, end: 18, text: "Do this", items: ["Light", "Water", "Walk"] },
    ] as Graphic[],
  };
  // Giant words skip filler ("everything", "things") and keep the word that carries the phrase.
  assert(keyWord("Morning light changes everything") === "MORNING", `keyWord picked ${keyWord("Morning light changes everything")}`);
  assert(keyWord("focus") === "FOCUS", `keyWord picked ${keyWord("focus")}`);
  const filled = fillBeats([{ type: "hook", start: 0, end: 2.4, text: "x" }], words, 20, 2.6).filter((g) => g.type === "callout");
  assert(filled.length >= 4, `only ${filled.length} beats filled a 17-second gap`);
  assert(filled.every((g) => words.some((w) => Math.abs(w.start - 0.06 - g.start) < 0.02)), "a filled beat doesn't land on a spoken word");
  const beats = designBeats({ ...base, words: [] }, "headline");
  assert(beats.length >= 5 && beats.every((b) => b.kind === "big" && b.z === "behind"), `Headline with no transcript should put giant words behind the person: ${beats.map((b) => b.text).join(", ")}`);
  assert(beats.some((b) => b.text === "10") && beats.some((b) => b.text === "POWER"), `Headline with no transcript should show the number and the emphasis word: ${beats.map((b) => b.text).join(", ")}`);
  assert(beats.every((b, i) => i === 0 || b.start >= beats[i - 1]!.end), "two giant words overlap");
  const scenes = designScenes(words, base.duration);
  assert(scenes.length >= 2 && scenes.every((s) => s.end - s.start <= 9.6), `the fill should change at least every ~9 s: ${scenes.map((s) => s.start.toFixed(1)).join(", ")}`);
  const ranges = matteRanges(beats);
  assert(beats.every((b) => ranges.some(([a, e]) => b.start >= a && b.end <= e)), "the cut-out must cover every giant word");
  const sfx = designSfx(beats, scenes, "headline");
  assert(beats.every((b) => sfx.some((e) => e.kind === "whoosh" && Math.abs(e.t - b.start) < 0.01)), "every giant word should come in with a whoosh");
  return `${beats.length} giant words in 20 s, ${scenes.length} fills, cut-out on ${ranges.reduce((t, [a, e]) => t + e - a, 0).toFixed(1)} s, ${sfx.length} sounds`;
});
await test("looks.html", async () => {
  // Draws a moment of Headline in Chrome (its giant word from a graphic): proves Chrome is found, and the page, its
  // fonts and its CSS load.
  const tiny = { ...(edl as EDL), width: 540, height: 960, duration: 2, words: [], graphics: [{ type: "callout", start: 0, end: 1.5, text: "Morning light" }] as Graphic[] };
  const out = path.join(dir, "headline-behind.mov");
  // The giant word alone, as the render draws each beat on its own (Headline's echo drifts the whole time it's up).
  const plan = designData(tiny, "headline", null);
  const word = { ...plan, beats: plan.beats.filter((b) => b.kind === "big") };
  assert(word.beats.length === 1, `expected one giant word, got ${plan.beats.map((b) => `${b.kind} ${b.text}`).join(", ")}`);
  const [stats] = await renderLayers([{ content: { comp: "design", look: "headline", data: word }, width: 540, height: 960, fps: 10, duration: 1.5, out, band: true }]);
  assert(existsSync(out) && statSync(out).size > 3000, "Chrome didn't draw the giant word");
  assert(stats!.captured > 0 && stats!.captured < stats!.frames, `expected the held frames to be reused: ${stats!.captured} of ${stats!.frames} captured`);
  const [codec, w, h] = execFileSync(config.ffprobe, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=codec_name,width,height", "-of", "csv=p=0", out], { encoding: "utf8" }).trim().split(",");
  assert(codec === "png" && Number(h) < 960, `expected a PNG layer of only the rows it uses, got ${codec} ${w}x${h}`);
  return `drew ${stats!.captured} of ${stats!.frames} frames of a giant word (${w}x${h}, rows from y ${stats!.y})`;
});

/** A look's layers stacked by the final pass's graph over grey (no one cut out), as grey frames. */
async function stackGray(layers: LookLayer[], name: string, W: number, H: number, fps: number, D: number): Promise<Buffer> {
  const { graph, out } = lookGraph({ video: "[0:v]", matte: "[1:v]", layers: layers.map((l, i) => ({ ...l, label: `[${i + 2}:v]` })), width: W, height: H, fps, duration: D });
  const raw = path.join(dir, `${name}.gray`);
  await ffmpeg([
    "-v", "error", "-y",
    "-f", "lavfi", "-i", `color=c=0x8a8a8a:s=${W}x${H}:r=${fps}:d=${D}`,
    "-f", "lavfi", "-i", `color=c=black:s=${Math.round(W / 4)}x${Math.round(H / 4)}:r=${fps}:d=${D}`,
    ...layers.flatMap((l) => layerInputArgs(l, dir)),
    "-filter_complex", `${graph.join(";")};${out}format=gray[v]`, "-map", "[v]", "-frames:v", String(Math.round(D * fps)), "-f", "rawvideo", raw,
  ], { cwd: dir });
  return readFileSync(raw);
}

/** How far apart frame f of two stacks is: the share of pixels more than 3 levels apart, and the largest gap. */
function grayApart(a: Buffer, b: Buffer, size: number, f: number): { off: number; most: number } {
  const x = a.subarray(f * size, (f + 1) * size), y = b.subarray(f * size, (f + 1) * size);
  let off = 0, most = 0;
  for (let i = 0; i < x.length; i++) {
    const d = Math.abs(x[i]! - y[i]!);
    if (d > 3) off++;
    if (d > most) most = d;
  }
  return { off: off / x.length, most };
}

await test("looks.shade", async () => {
  // The shade under the words is drawn once, at a quarter of the size, and left out of the words' drawings (where it
  // made every frame big and slow to capture). Stacked by the final pass's graph, it has to look as it did when every
  // word drew its own: the same picture within a level or two, the shade there while the word is up and gone after.
  const W = 540, H = 960, fps = 10, D = 2;
  const tiny = { ...(edl as EDL), width: W, height: H, duration: D, words: [], graphics: [{ type: "callout", start: 0, end: 1.2, text: "Morning light" }] as Graphic[] };
  const plan = designData(tiny, "headline", null);
  const { drawings, beats, shade } = lookDrawings(plan, "headline", { width: W, height: H, fps });
  const shadeJob = drawings.find((d) => d.name === shade)?.job;
  assert(shade && shadeJob && shadeJob.width === W / 4 && shadeJob.height === H / 4, `expected the shade drawn at a quarter of the size, got ${shadeJob?.width}x${shadeJob?.height}`);
  const beatJobs = drawings.filter((d) => d.name.startsWith("look-beat-"));
  assert(beatJobs.length === beats.length && beatJobs.every((d) => d.job.content.comp === "design" && d.job.content.data.shade === false), "the words' drawings should leave the shade out");
  const drawn = [...beatJobs, drawings.find((d) => d.name === shade)!].map((d) => ({ ...d.job, out: path.join(dir, `shade-${d.name}.mov`) }));
  // The way it was: the word drawing its own shade.
  const old = beatJobs.map((d) => ({ ...d.job, content: { ...d.job.content, data: { ...(d.job.content as { data: typeof plan }).data, shade: true } }, out: path.join(dir, `shade-old-${d.name}.mov`) }));
  const stats = await renderLayers([...drawn, ...old]);
  const beatLayer = (i: number, file: string): LookLayer => ({ kind: "beat", z: "behind", file, y: stats[i]!.y, start: beats[i % beats.length]!.beat.start, end: Math.min(D, beats[i % beats.length]!.beat.start + beats[i % beats.length]!.len) });
  const now: LookLayer[] = [{ kind: "shade", z: "behind", file: drawn[drawn.length - 1]!.out, y: 0, start: 0, end: D }, ...beatJobs.map((_, i) => beatLayer(i, drawn[i]!.out))];
  const was: LookLayer[] = old.map((j, i) => beatLayer(drawn.length + i, j.out));
  const [a, b] = [await stackGray(now, "shade-now", W, H, fps, D), await stackGray(was, "shade-was", W, H, fps, D)];
  assert(a.length === D * fps * W * H && b.length === a.length, `expected ${D * fps} frames, got ${a.length / (W * H)} and ${b.length / (W * H)}`);
  const frame = (px: Buffer, f: number) => px.subarray(f * W * H, (f + 1) * W * H);
  const hx = Math.round(plan.head.x * W), hy = Math.round(Math.min(0.95, plan.head.y + 0.12) * H);
  const under = (px: Buffer, f: number) => frame(px, f)[hy * W + hx]!;
  const grey = 0x8a;
  for (const f of [2, 4, 8, 13, 19]) {
    const g = grayApart(a, b, W * H, f);
    assert(g.off < 0.004, `frame ${f}: ${(g.off * 100).toFixed(2)}% of the picture differs by more than 3 levels from a word drawing its own shade (at most ${g.most})`);
  }
  const held = grey - under(a, 8);
  assert(held > 12, `the shade should darken the picture under the head while the word is up: ${under(a, 8)} against ${grey}`);
  assert(Math.abs(under(a, 19) - grey) <= 1, `the shade should be gone once the word is: ${under(a, 19)} against ${grey}`);
  const sizes = (jobs: Array<{ out: string }>) => jobs.reduce((s, j) => s + statSync(j.out).size, 0);
  const smaller = sizes(old) / sizes(drawn.slice(0, -1));
  return `the shade drawn at ${shadeJob!.width}x${shadeJob!.height} (${stats[drawn.length - 1]!.captured} of ${stats[drawn.length - 1]!.frames} frames captured), ${held} levels deep under the head while the word is up, within 3 levels of the old way; the word's drawing ${smaller.toFixed(1)}x smaller without it`;
});

await test("looks.thin", async () => {
  // Headline draws each phrase's giant word and its thin line apart: the line changes with every word said, the giant
  // word only as it comes and goes, so its big frames are captured far fewer times. Stacked, the two must look as they
  // did drawn together.
  const W = 540, H = 960, fps = 10, D = 4.6;
  const said = (text: string, from: number) => text.split(" ").map((w, i) => ({ text: w, start: from + i * 0.3, end: from + i * 0.3 + 0.24, assetId: "a1", src: from + i * 0.3 }));
  const talk = { ...lookTalk(W, H), words: [...said("Most people quit way too early.", 0.2), ...said("So keep posting every single day.", 2.5)], duration: D, graphics: [] as Graphic[] };
  const plan = designData(talk, "headline", null);
  // The first word's echo (a smaller outline, low in front) is a drawing of its own, left out here.
  const { drawings, beats: all } = lookDrawings(plan, "headline", { width: W, height: H, fps });
  const beats = all.filter((b) => b.beat.kind !== "echo");
  const jobOf = new Map(drawings.map((d) => [d.name, d.job]));
  const only = (name: string) => { const j = jobOf.get(name)!; return j.content.comp === "design" ? j.content.data.only : undefined; };
  assert(plan.beats.filter((b) => b.kind === "big").length === 2 && beats.length === 4 && beats.map((b) => only(b.name)).join(",") === "big,thin,big,thin", `each phrase drawn as its giant word, then its thin line: ${beats.map((b) => only(b.name)).join(",")}`);
  const apart = beats.map((b) => ({ ...jobOf.get(b.name)!, out: path.join(dir, `thin-${b.name}.mov`) }));
  const together = beats.filter((b) => only(b.name) === "big").map((b) => {
    const j = jobOf.get(b.name)!;
    const data: DesignData = { ...(j.content as { data: DesignData }).data, only: undefined };
    return { ...j, content: { comp: "design" as const, look: "headline", data }, out: path.join(dir, `thin-both-${b.name}.mov`) };
  });
  const stats = await renderLayers([...apart, ...together]);
  const layer = (b: (typeof beats)[number], file: string, y: number): LookLayer => ({ kind: "beat", z: "behind", file, y, start: b.beat.start, end: Math.min(D, b.beat.start + b.len) });
  const a = await stackGray(beats.map((b, i) => layer(b, apart[i]!.out, stats[i]!.y)), "thin-apart", W, H, fps, D);
  const bigs = beats.filter((b) => only(b.name) === "big");
  const b = await stackGray(bigs.map((x, i) => layer(x, together[i]!.out, stats[apart.length + i]!.y)), "thin-together", W, H, fps, D);
  for (let f = 0; f < D * fps; f += 3) {
    const g = grayApart(a, b, W * H, f);
    assert(g.off < 0.002, `frame ${f}: ${(g.off * 100).toFixed(2)}% of the picture differs by more than 3 levels from the two drawn together (at most ${g.most})`);
  }
  const captured = (k: "big" | "thin") => beats.reduce((s, x, i) => s + (only(x.name) === k ? stats[i]!.captured : 0), 0);
  const both = stats.slice(apart.length).reduce((s, x) => s + x.captured, 0);
  const rows = (k: "big" | "thin") => Math.max(...beats.map((x, i) => (only(x.name) === k ? Number(execFileSync(config.ffprobe, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=height", "-of", "csv=p=0", apart[i]!.out], { encoding: "utf8" }).trim()) : 0)));
  assert(captured("big") < both * 0.7, `the giant words alone should be captured far fewer times than with their lines: ${captured("big")} against ${both}`);
  assert(rows("thin") < H * 0.2, `a thin line alone should be a short strip, got ${rows("thin")} rows`);
  return `stacked like the two drawn together; giant words captured ${captured("big")} times (${both} with their lines), thin lines ${captured("thin")} times in strips of ${rows("thin")} rows`;
});

await test("looks.stack", async () => {
  // The look's layers stacked by FFmpeg as the final pass does: a section's still glow (one picture, held) and its loop
  // (repeated) over the footage, each only in its section and faded at its edges, the person (no one, here) on top.
  const W = 108, H = 192, fps = 10;
  const glow = path.join(dir, "stack-glow.png");
  const loop = path.join(dir, "stack-loop.mov");
  await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=red@0.5:s=${W}x96,format=rgba`, "-frames:v", "1", glow]);
  await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=black@0:s=${W}x40:r=${fps}:d=0.4,format=rgba,drawbox=x=0:y=0:w=10:h=10:color=white:t=fill:replace=1`, "-c:v", "png", loop]);
  const shown = { z: "behind" as const, start: 0.5, end: 1.5, fadeIn: 0.2, fadeOut: 0.2 };
  const layers: LookLayer[] = [
    { kind: "glow", file: glow, y: 48, ...shown },
    { kind: "loop", file: loop, y: 150, ...shown },
  ];
  const { graph, out } = lookGraph({ video: "[0:v]", matte: "[1:v]", layers: layers.map((l, i) => ({ ...l, label: `[${i + 2}:v]` })), always: true, width: W, height: H, fps, duration: 2 });
  const raw = path.join(dir, "stack.rgb");
  await ffmpeg([
    "-v", "error", "-y",
    "-f", "lavfi", "-i", `color=c=gray:s=${W}x${H}:r=${fps}:d=2`,
    "-f", "lavfi", "-i", `color=c=black:s=27x48:r=${fps}:d=2`,
    ...layers.flatMap((l) => layerInputArgs(l, dir)),
    "-filter_complex", `${graph.join(";")};${out}format=rgb24[v]`, "-map", "[v]", "-frames:v", "20", "-f", "rawvideo", raw,
  ], { cwd: dir });
  const px = readFileSync(raw);
  const at = (frame: number, x: number, y: number) => Array.from(px.subarray((frame * W * H + y * W + x) * 3, (frame * W * H + y * W + x) * 3 + 3));
  const red = (f: number) => at(f, 54, 90)[0]! - at(f, 54, 90)[1]!; // how much redder than grey, in the glow's rows
  const white = (f: number) => at(f, 4, 154)[1]!; // the loop's square
  assert(px.length === 20 * W * H * 3, `expected 20 frames, got ${px.length / (W * H * 3)}`);
  assert(red(2) < 12 && red(18) < 12, `the glow shows outside its section: ${red(2)}, ${red(18)}`);
  assert(red(10) > 90, `the glow is missing in its section: ${at(10, 54, 90).join(",")}`);
  assert(red(6) > 12 && red(6) < red(10) - 20, `the glow should be fading in at 0.6 s: ${red(6)} against ${red(10)}`);
  assert(white(2) < 150 && white(10) > 220 && white(18) < 150, `the loop's square: ${white(2)}, ${white(10)}, ${white(18)}`);
  return `glow ${red(2)} -> ${red(6)} -> ${red(10)} -> ${red(18)} (red over grey), loop ${white(2)} -> ${white(10)} -> ${white(18)}`;
});

await test("looks.timing", async () => {
  // A set look's frame timing at 30 fps, stacked as the final pass does: the person (the left half; the footage is a
  // new shade every frame) keeps every frame of the footage over the held sets, none twice and none skipped, and a
  // loop that runs to the end is still there on the last frame.
  const W = 64, H = 96, fps = 30, D = 1;
  const set = path.join(dir, "timing-set.png");
  const ring = path.join(dir, "timing-loop.mov");
  await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=blue:s=${W}x${H},format=rgba`, "-frames:v", "1", set]);
  await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=black@0:s=${W}x16:r=12:d=0.5,format=rgba,drawbox=x=44:y=2:w=12:h=12:color=white:t=fill:replace=1`, "-c:v", "png", ring]);
  const layers: LookLayer[] = [
    { kind: "set", z: "bg", file: set, y: 0, start: 0, end: D },
    { kind: "set", z: "bg", file: set, y: 0, start: 0.4, end: D, fadeIn: 0.2 },
    { kind: "loop", z: "behind", file: ring, y: 80, start: 0.43, end: D, fadeIn: 0.1 },
  ];
  const { graph, out } = lookGraph({ video: "[0:v]", matte: "[1:v]", layers: layers.map((l, i) => ({ ...l, label: `[${i + 2}:v]` })), always: true, width: W, height: H, fps, duration: D });
  const raw = path.join(dir, "timing.rgb");
  await ffmpeg([
    "-v", "error", "-y",
    "-f", "lavfi", "-i", `color=c=black:s=${W}x${H}:r=${fps}:d=${D},format=yuv420p,geq=lum='16+N*7':cb=128:cr=128`,
    "-f", "lavfi", "-i", `color=c=black:s=16x24:r=${fps}:d=${D},format=gray,geq=lum='if(lt(X,8),255,0)'`,
    ...layers.flatMap((l) => layerInputArgs(l, dir)),
    "-filter_complex", `${graph.join(";")};${out}format=rgb24[v]`, "-map", "[v]", "-f", "rawvideo", raw,
  ], { cwd: dir });
  const px = readFileSync(raw);
  const frames = px.length / (W * H * 3);
  const at = (frame: number, x: number, y: number) => Array.from(px.subarray((frame * W * H + y * W + x) * 3, (frame * W * H + y * W + x) * 3 + 3));
  assert(frames === D * fps, `expected ${D * fps} frames (the edit's), got ${frames}`);
  const shade = Array.from({ length: frames }, (_, f) => at(f, 4, 48)[1]!);
  const steps = shade.slice(1).map((v, i) => v - shade[i]!);
  assert(steps.every((s) => s >= 5 && s <= 12), `the person should move on one frame of footage per frame: shades ${shade.join(",")}`);
  const square = (f: number) => at(f, 49, 87)[1]!;
  assert(square(11) < 60 && square(frames - 1) > 200, `the loop running to the end: ${square(11)} before it starts, ${square(frames - 1)} on the last frame`);
  return `${frames} frames, the person one frame of footage per frame (shades ${shade[0]} to ${shade[frames - 1]}); the loop on the last frame (${square(frames - 1)})`;
});

await test("looks.lock", async () => {
  // Headline's phrases come from what's said: a pause or a clause's end closes one, none runs past 3 s, and the giant
  // word is the one the planner marked, else a number, else the strongest word late in the phrase.
  const said = (text: string, from: number) => text.split(" ").map((w, i) => ({ text: w, start: from + i * 0.32, end: from + i * 0.32 + 0.26, assetId: "a1", src: from + i * 0.32 }));
  const words = [...said("So, here's the thing.", 0.2), ...said("Most people quit way too early", 1.9), ...said("I made $10,000 last month by", 4.2), ...said("posting every single day for ninety days straight", 6.12)];
  const phrases = headlinePhrases(words).map((p) => p.map((w) => w.text).join(" "));
  // A long run breaks before the 7-word limit where it doesn't leave a word leaning on the next ("…month by | posting").
  const want = ["So, here's the thing.", "Most people quit way too early", "I made $10,000 last month by posting", "every single day for ninety days straight"];
  assert(phrases.join(" | ") === want.join(" | "), `phrases: ${phrases.join(" | ")}`);
  const talk = { ...lookTalk(1080, 1920), words, duration: 9, graphics: [{ type: "emphasis", start: 6.5, end: 8, text: "ninety" }] as Graphic[] };
  const beats = designBeats(talk, "headline");
  const shown = beats.map((b) => `${(b.items ?? []).map((i) => (i.key ? `[${i.text}]` : i.text)).join(" ")} / ${b.text}`);
  // The giant word finishes its thin line: words after it that can stand alone (a strong word, long enough to read)
  // become the next phrase; a short tail stays, the whole phrase in the thin line with the giant word marked.
  assert(beats.length === 5 && beats.every((b) => b.kind === "big" && b.z === "behind"), `one giant word a phrase: ${shown.join(", ")}`);
  assert(shown[2] === "I made / $10,000" && shown[3] === "last month by / POSTING", `the number, then the words after it on their own: ${shown.join(", ")}`);
  assert(shown[4] === "every single day for [ninety] days straight / NINETY", `the planner's word, its short tail kept: ${shown.join(", ")}`);
  assert(beats.every((b, i) => i === 0 || b.start >= beats[i - 1]!.end), "two giant words overlap");
  // Every word said is on screen once (so Headline needs no captions), and the captions step leaves them off.
  const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}$']/gu, "");
  const onScreen = beats.flatMap((b) => (b.items?.some((i) => i.key) ? b.items.map((i) => i.text) : [...(b.items ?? []).map((i) => i.text), b.text]));
  assert(onScreen.map(norm).join(" ") === words.map((w) => norm(w.text)).join(" "), `every word once: ${onScreen.join(" ")}`);
  // When the words up to the giant word go by too fast to stand alone, the break moves on a word, to the comma.
  const quick = ([["You", 0.2, 0.25], ["will", 0.25, 0.42], ["not", 0.42, 0.62], ["miss", 0.62, 0.84], ["it,", 0.84, 1.2], ["and", 1.2, 1.6], ["in", 1.6, 1.78], ["one", 1.78, 1.94], ["year", 1.94, 2.16]] as const).map(([text, start, end]) => ({ text, start, end, assetId: "a1", src: start }));
  const moved = designBeats({ ...talk, words: quick, duration: 3, graphics: [{ type: "emphasis", start: 0.6, end: 0.9, text: "miss" }] as Graphic[] }, "headline");
  const movedShown = moved.map((b) => `${(b.items ?? []).map((i) => (i.key ? `[${i.text}]` : i.text)).join(" ")} / ${b.text}`).join(", ");
  assert(movedShown === "You will not [miss] it / MISS, and in one / YEAR", `the break moved on to the comma: ${movedShown}`);
  const capped = { ...talk, design: "headline" as const, captions: { ...talk.captions, enabled: true } };
  assert(lookSays(capped) && !lookSays({ ...capped, design: undefined }) && !lookSays({ ...capped, captions: { ...capped.captions, language: "es" } }), "Headline should replace the captions (but not a translation)");

  // Then the camera locked to the head, on a 3 s shot cut halfway (to a framing 8 px to the right), the head drifting
  // 10 px across. The cut-out is the same picture at 15 frames a second and half the size, its edges soft, as a real
  // one is.
  const W = 96, H = 160, fps = 30, secs = 3;
  const left = "if(lt(t,1.5),30,38)+10*t/3";
  const square = (bg: string, fmt: string, top: number) =>
    `color=c=${bg}:s=${W}x${H}:r=${fps}:d=${secs}[bg];color=c=white:s=16x16:r=${fps}:d=${secs}[sq];[bg][sq]overlay=x='${left}':y=${top},format=${fmt}`;
  const shoot = async (top: number, name: string) => {
    const person = square("gray", "yuv420p", top);
    const cutout = `${square("black", "gray", top)},fps=15,scale=48:80:flags=area`;
    const matteRaw = path.join(dir, `${name}-matte.gray`);
    await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-i", cutout, "-f", "rawvideo", "-pix_fmt", "gray", matteRaw]);
    const mb = readFileSync(matteRaw);
    const heads = Array.from({ length: mb.length / (48 * 80) }, (_, k) => lockPoint(mb.subarray(k * 48 * 80, (k + 1) * 48 * 80), 48, 80));
    assert(heads.length === 15 * secs && heads.every(Boolean), `the head in every frame of the cut-out (${heads.filter(Boolean).length} of ${heads.length})`);
    // Where it usually is: across, a spot this test picks; up and down, where it was found.
    const head = { ...heads[0]!, x: 32 / 68 };
    const lock = headLock(heads, { fps: 15, width: W, height: H, zoom: 1.4, head, cuts: [1.5] });
    const { graph, out } = lookGraph({ video: "[0:v]", matte: "[1:v]", layers: [], lock, width: W, height: H, fps, duration: secs });
    const raw = path.join(dir, `${name}.rgb`);
    await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-i", person, "-f", "lavfi", "-i", cutout, "-filter_complex", `${graph.join(";")};${out}format=rgb24[v]`, "-map", "[v]", "-f", "rawvideo", raw], { cwd: dir });
    const px = readFileSync(raw);
    const frames = px.length / (W * H * 3);
    assert(frames === fps * secs, `expected ${fps * secs} frames, got ${frames}`);
    // The white square on screen each frame: its centre across, and its top.
    const spots = Array.from({ length: frames }, (_, f) => {
      let sx = 0, n = 0, top = H;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (px[(f * W * H + y * W + x) * 3]! > 200) (sx += x), n++, (top = Math.min(top, y));
      return { x: n ? sx / n : NaN, top };
    });
    // The person is drawn with the cut-out as its alpha, so what a look draws behind it shows around it (a solid
    // person would cover every word behind it).
    const alphaRaw = path.join(dir, `${name}-alpha.gray`);
    const parts = `${graph.filter((l) => !l.includes("[lk_comp]")).join(";")};[lk_person]alphaextract[a];[lk_bg]nullsink`;
    await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-i", person, "-f", "lavfi", "-i", cutout, "-filter_complex", parts, "-map", "[a]", "-frames:v", "1", "-f", "rawvideo", "-pix_fmt", "gray", alphaRaw], { cwd: dir });
    const al = readFileSync(alphaRaw);
    const inside = al[Math.round(spots[0]!.top + 10) * W + Math.round(spots[0]!.x)]!;
    const around = Math.max(al[2 * W + 2]!, al[(H - 3) * W + W - 3]!, al[(H >> 1) * W + 2]!);
    assert(inside > 200 && around < 30, `the person should carry the cut-out as its alpha (${inside} on the head, ${around} around it)`);
    return { lock, head, px, spots, shown: lockedHead(head, 1.4, W, H) };
  };
  const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;

  const held = await shoot(40, "lock");
  assert(held.lock.w === 68 && held.lock.h === 114 && held.lock.pad === 0, `the crop is ${held.lock.w}x${held.lock.h} on ${held.lock.pad} rows of fill`);
  // Held still, near where it's meant to be (most of the way: the camera takes up 90% of a drift). The crop moves in whole
  // pixels, and so does the square drawn here: a step of 1.4 px each at this zoom (1.1 px of a 1080-wide edit at
  // Headline's).
  const xs = held.spots.map((p) => p.x);
  const swing = Math.max(...xs) - Math.min(...xs);
  const target = held.head.x * W;
  assert(xs.every(Number.isFinite) && swing <= 6 && Math.abs(mean(xs) - target) <= 2.5, `the head should stay at x ${target.toFixed(1)}: ${xs.map((x) => x.toFixed(1)).join(" ")}`);
  const tops = held.spots.map((p) => p.top);
  assert(Math.abs(mean(tops) - held.shown.top! * H) <= 3, `the head's top should be where the words expect it (${(held.shown.top! * H).toFixed(1)}), not ${mean(tops).toFixed(1)}`);
  // The crop jumps on the cut's first frame and glides everywhere else.
  const X = ffExpr(held.lock.x);
  const steps = Array.from({ length: fps * secs - 1 }, (_, f) => X({ t: (f + 1) / fps }) - X({ t: f / fps }));
  const onCut = steps[fps * 1.5 - 1]!;
  const elsewhere = Math.max(...steps.filter((_, f) => f !== fps * 1.5 - 1).map(Math.abs));
  assert(onCut > 5 && elsewhere < 1, `the crop should jump on the cut (${onCut.toFixed(1)} px) and glide elsewhere (at most ${elsewhere.toFixed(2)} px a frame)`);

  // A head shot near the top of the frame (a selfie held high) is held lower, on fill above the picture, so a giant
  // word has room above it: the head's top where the words expect it, the fill the colour of the picture's top.
  const high = await shoot(6, "lock-high");
  assert(high.lock.pad > 0 && high.shown.top! >= 0.155, `a head near the top should be held lower (${high.lock.pad} rows of fill, its top at ${high.shown.top!.toFixed(3)})`);
  const highTops = high.spots.map((p) => p.top);
  assert(Math.abs(mean(highTops) - high.shown.top! * H) <= 3, `the raised head's top should be where the words expect it (${(high.shown.top! * H).toFixed(1)}), not ${mean(highTops).toFixed(1)}`);
  const row0 = Array.from({ length: W }, (_, x) => high.px[x * 3]!);
  assert(row0.every((v) => Math.abs(v - 128) < 14), `the fill above the picture should match its top (grey), got ${Math.min(...row0)}..${Math.max(...row0)}`);
  assert(softLimit(50, 100) === 50 && softLimit(-80, 100) > 0 && softLimit(-80, 100) < 4 && softLimit(180, 100) < 100 && softLimit(180, 100) > 96, "the crop should ease into the picture's edges, never past them");
  return `${beats.length} giant words (${beats.map((b) => b.text).join(" ")}), every word on screen once; through a drift and a cut the head held within ${swing.toFixed(1)} px, the crop jumping on the cut; a head near the top held ${Math.round((high.shown.top! - (high.head.top ?? 0)) * H)} px lower on ${high.lock.pad} rows of fill`;
});

/*
 * One test per style: what it makes of a 20-second talk with captions, for a medium shot and for a tight close-up
 * (pure); its format card and the chat phrase that asks for it; then its first beat and its background or loop drawn
 * in Chrome at half size, as prepareLook draws them.
 */
const LOOK_KINDS: Record<Design, BeatKind[]> = {
  headline: ["big", "echo"],
  chrome: ["big", "say", "chip", "steps"],
  poster: ["big", "say", "chip", "number", "list"],
  notebook: ["title", "say", "chip", "big", "number", "list"],
  gilded: ["big", "say", "chip", "list"],
  velvet: ["phone", "big", "say", "chip", "orb"],
  pulse: ["big", "say", "chip", "number", "stack"],
  glass: ["big", "say", "card", "number", "stack"],
  // No one on screen: its own check (archiveCheck), from a voiceover about a city.
  archive: ["big", "number", "world", "map", "timeline", "pie", "height"],
};
function lookTalk(width: number, height: number): EDL {
  const said = "Most people never build a morning routine because they think it takes hours. It doesn't. Ten minutes of light, water and a short walk changes your whole day. Second, sleep early so the morning is easy. Do this and your energy doubles.".split(" ");
  const words = said.map((text, i) => ({ text, start: 0.3 + i * 0.47, end: 0.3 + i * 0.47 + 0.4, assetId: "a1", src: 0.3 + i * 0.47 }));
  return {
    ...(edl as EDL),
    width,
    height,
    fps: 30,
    duration: 20,
    words,
    captions: { ...(edl as EDL | null)?.captions, enabled: true, style: "bold", position: "bottom" },
    graphics: [
      { type: "hook", start: 0, end: 2.4, text: "3 things I wish I knew" },
      { type: "callout", start: 3, end: 5, text: "Morning light" },
      { type: "emphasis", start: 6, end: 6.8, text: "power" },
      { type: "number", start: 8, end: 9.5, text: "minutes a day", value: "10" },
      { type: "callout", start: 11, end: 13, text: "2 · Sleep early" },
      { type: "list", start: 14, end: 18, text: "Do this", items: ["Light", "Water", "Walk"] },
    ] as Graphic[],
  } as EDL;
}
const MEDIUM_SHOT = { x: 0.5, y: 0.3, w: 0.26, top: 0.21 };
const CLOSE_UP = { x: 0.52, y: 0.18, w: 0.52, top: 0.094 };
async function lookCheck(look: keyof typeof LOOK_KINDS): Promise<string> {
  const info = DESIGN_INFO[look];
  const talk = lookTalk(1080, 1920);
  const plan = designData(talk, look, MEDIUM_SHOT);
  const kinds = new Set(plan.beats.map((b) => b.kind));
  assert(LOOK_KINDS[look].every((k) => kinds.has(k)), `${look} should make ${LOOK_KINDS[look].join(", ")}; it made ${[...kinds].join(", ")}`);
  for (const b of plan.beats) assert(b.start >= 0 && b.end > b.start && b.end <= talk.duration + 1e-6, `"${b.text}" runs ${b.start}-${b.end}`);
  // Captions a look draws itself (Chrome's "say") are a layer of their own, under the graphics: they never overlap each
  // other, and make no sound.
  const overlapping = (bs: Beat[]) => bs.some((b, i) => i > 0 && b.start < bs[i - 1]!.end - 1e-6);
  const front = (bs: Beat[]) => bs.filter((b) => b.z === "front" && b.kind !== "say");
  assert(!overlapping(front(plan.beats)) && !overlapping(plan.beats.filter((b) => b.kind === "say")), "two beats in front of the person overlap");
  assert(plan.scenes.length >= 2 && plan.scenes.every((sc, i) => i === 0 || sc.variant !== plan.scenes[i - 1]!.variant), `the colours should change each section: ${plan.scenes.map((sc) => `${sc.start.toFixed(1)}s=${sc.variant}`).join(", ")}`);
  assert(look === "notebook" || (plan.captions && plan.captions.top >= 0.5), "the page should know where the captions are, to keep beats clear of them");
  const sfx = designSfx(plan.beats, plan.scenes, look);
  const heard = (t: number) => sfx.some((e) => e.t >= t - 0.05 && e.t <= t + 0.75);
  const sounded = plan.beats.filter((b) => b.kind !== "say");
  assert(sounded.every((b) => heard(b.kind === "list" ? (b.items?.[0]?.at ?? b.start) : b.start)), `a beat lands without a sound: ${sounded.filter((b) => !heard(b.start)).map((b) => b.text).join(", ")}`);
  if (info.word) {
    // Headline's echo (a smaller outline of a section's first word, low) is the one thing in front.
    assert(info.matte === "moments" && plan.beats.every((b) => (b.kind === "big" && b.z === "behind") || b.kind === "echo"), "a word look puts giant words behind the person, cut out only then");
    const ranges = matteRanges(plan.beats);
    assert(plan.beats.every((b) => ranges.some(([a, e]) => b.start >= a && b.end <= e)), "the cut-out must cover every giant word");
  } else if (look === "chrome" || look === "gilded") {
    // Chrome (and Gilded) cut the person out only for their words, the one thing behind them.
    const ranges = matteRanges(plan.beats);
    const behind = plan.beats.filter((b) => b.z === "behind");
    assert(info.matte === "moments" && behind.length > 0 && behind.every((b) => b.kind === "big" && ranges.some(([a, e]) => b.start >= a && b.end <= e)), "the cut-out must cover every chrome word");
  } else if (look === "notebook") {
    // Notebook cuts nobody out: the footage goes in a card on the page.
    assert(info.cards && !plan.beats.some((b) => b.z === "behind") && !matteRanges(plan.beats).length, "Notebook puts the footage in a card and cuts nobody out");
  } else assert(info.matte === "always", "a scene look needs the person cut out the whole time");
  // A tight close-up leaves no room above the head: headings move in front, onto the chest.
  const tight = designData(talk, look, CLOSE_UP);
  assert(!overlapping(front(tight.beats)), "two beats in front of the person overlap on a close-up");
  // Chrome's words stay behind the head however close the shot (it covers their lower part), like the word looks'; so
  // do Gilded's, Velvet's, Pulse's and Glass's.
  if (look === "chrome" || look === "gilded" || look === "velvet" || look === "pulse" || look === "glass") assert(tight.beats.filter((b) => b.kind === "big").every((b) => b.z === "behind"), `${info.label}'s words should stay behind the head on a close-up`);
  else if (!info.word && look !== "notebook") {
    assert(!tight.beats.some((b) => (b.kind === "heading" || b.kind === "big") && b.z === "behind"), "a close-up has no room above the head for a heading or a giant word");
    // Someone who leans in halfway through: what's up then comes in front, laid out around the closer head; the
    // section's loop is drawn around where the head is then.
    const lean = Array.from({ length: 41 }, (_, i) => ({ t: i / 2, head: i < 24 ? MEDIUM_SHOT : CLOSE_UP }));
    const leaned = designData(talk, look, MEDIUM_SHOT, lean);
    const late = leaned.beats.filter((b) => b.start >= 12.4);
    assert(late.length > 0 && late.every((b) => b.z === "front" && b.head && b.head.top! <= CLOSE_UP.top + 1e-9), `beats up after leaning in should come in front, around the closer head: ${late.map((b) => `${b.kind}/${b.z}@${b.start.toFixed(1)} top ${b.head?.top}`).join(", ")}`);
    assert(!overlapping(front(leaned.beats)), "two beats in front of the person overlap after leaning in");
    const lastScene = leaned.scenes[leaned.scenes.length - 1]!;
    assert(lastScene.start < 12 || lastScene.head?.w === CLOSE_UP.w, "a section after leaning in should draw its loop around the closer head");
  }
  // Its card and the words that ask for it in the chat.
  const card = FORMATS.find((f) => f.design === look);
  assert(card && card.captions === info.caption && card.clip === `look-${look}` && card.category && card.vibe === "talking" && card.musicMood, `the ${look} card is missing or doesn't match the look`);
  const ask = `make it the ${info.label} look`;
  assert(lookRequest(ask) === look, `"${ask}" wasn't understood`);
  const base = EditOptionsSchema.parse({ vibe: "talking", length: 30, animation: "medium", captions: { enabled: true, style: "bold" }, music: "auto", graphics: "subtle" });
  const tweak = quickTweaks(ask, base).patch;
  assert(tweak.design === look && tweak.captions?.style === info.caption, `the chat should switch to ${look} with ${info.caption} captions`);
  // Drawn in Chrome at half size: the first beat, and the set, or one second of the loop and its still glow.
  const half = designData(lookTalk(540, 960), look, MEDIUM_SHOT);
  const { drawings, beats: parts, loops, glows } = lookDrawings(half, look, { width: 540, height: 960, fps: 10 });
  // Chrome, Notebook, Gilded, Velvet, Pulse and Glass draw one beat of each kind they make (words, captions, chips,
  // charts...); the other looks their first.
  const firsts = look === "chrome" || look === "notebook" || look === "gilded" || look === "velvet" || look === "pulse" || look === "glass" ? parts.filter((p, i) => parts.findIndex((q) => q.beat.kind === p.beat.kind) === i) : parts.slice(0, 1);
  const beatsDrawn = firsts.flatMap((p) => drawings.find((d) => d.name === p.name) ?? []);
  // Gilded and Velvet also draw their full-screen backdrop (a still) and Gilded its dusk (the shade, a second of it).
  const extra = look === "gilded" || look === "velvet" ? ["look-backdrop-", "look-shade-"] : [];
  const scene = ["look-set-", "look-loop-", "look-glow-", ...extra].flatMap((k) => drawings.find((d) => d.name.startsWith(k)) ?? []);
  assert(beatsDrawn.length && (info.word || look === "chrome" || look === "gilded" || look === "pulse" || scene.length), "nothing to draw");
  assert(glows.length === (info.glow ? loops.length : 0), `${glows.length} glows for ${loops.length} loops`);
  const picked: LayerJob[] = [...beatsDrawn, ...scene].map((d, i) => ({ ...d.job, ...(d.ext === "mov" && (d.name.startsWith("look-loop-") || d.name.startsWith("look-shade-")) ? { fps: 6, duration: 1 } : {}), out: path.join(dir, `look-${look}-${i}-${d.name.slice(5, 9)}.${d.ext}`) }));
  const stats = await renderLayers(picked);
  picked.forEach((j, i) => {
    assert(existsSync(j.out) && statSync(j.out).size > (j.still ? 20_000 : 3000), `Chrome didn't draw the ${path.basename(j.out)}`);
    assert(stats[i]!.captured > 0 && stats[i]!.y >= 0 && stats[i]!.y < 960, `${path.basename(j.out)}: nothing captured`);
  });
  const kindsLine = [...kinds].map((k) => `${plan.beats.filter((b) => b.kind === k).length} ${k}`).join(", ");
  return `${kindsLine}; ${plan.scenes.length} sections, ${sfx.length} sounds; drew ${stats.reduce((t, x) => t + x.captured, 0)} frames`;
}
await test("looks.headline", () => lookCheck("headline"));
// Headline's giant word is never a contraction ("you'll", "don't"), however Whisper writes the apostrophe; a figure with
// its scale word goes giant as one token ("$2 million" → "$2M"), the scale word out of the thin line, never cut apart.
await test("looks.headline-words", () => {
  const beatsOf = (text: string, pauseBefore = -1, marks: Array<Partial<Graphic>> = []) => {
    const said = text.split(" ");
    let t = 0.4;
    const words = said.map((x, i) => {
      if (i === pauseBefore) t += 0.5;
      const w = { text: x, start: t, end: t + 0.36, assetId: "a1", src: t };
      t += 0.42;
      return w;
    });
    const graphics = marks.map((g) => ({ type: "number", start: 0, end: t, text: "", ...g }) as Graphic);
    const talk = { ...lookTalk(1080, 1920), duration: t + 1, words, graphics } as EDL;
    return designBeats(talk, "headline").filter((b) => b.kind === "big");
  };
  const giant = (text: string) => beatsOf(text).map((b) => b.text);
  const out: string[] = [];
  for (const apostrophe of ["'", "’"]) {
    const picks = giant("Do it for one week and you'll feel 10 times sharper.".replace("'", apostrophe));
    assert(picks.includes("WEEK") && (picks.includes("SHARPER") || picks.includes("10")) && !picks.some((w) => /YOU.LL/.test(w)), `giant words: ${picks.join(", ")}`);
    out.push(picks.join(" "));
  }
  const more = giant("I don’t think you'd believe how much they've changed and I can't stop");
  assert(!more.some((w) => /['’]/.test(w)), `a contraction went giant: ${more.join(", ")}`);
  const figures: Array<[string, string, number?]> = [
    ["Last month we did $2 million in revenue.", "$2M"],
    ["Last month we did $2 million in revenue.", "$2M", 5],
    ["We hit 2.5 billion views on the channel this year", "2.5B"],
    ["We sold 10 thousand copies in a week", "10K"],
    ["Our revenue grew to 3 million", "3M"],
  ];
  for (const [said, want, pause] of figures) {
    const bs = beatsOf(said, pause);
    const b = bs.find((x) => x.text === want);
    const thin = (b?.items ?? []).map((i) => i.text.toLowerCase());
    assert(b && !thin.some((w) => /^(million|billion|thousand)$/.test(w)) && !bs.some((x) => /^(\$?\d[\d.]*|MILLION|BILLION|THOUSAND)$/.test(x.text)), `"${said}"${pause ? " (a pause in it)" : ""}: ${bs.map((x) => `${x.text} [${(x.items ?? []).map((i) => i.text).join(" ")}]`).join(" | ")}`);
  }
  // A number the edit marks goes giant, however it's written: "2.5" and "$1,000" as said (a longer word wins unmarked),
  // "$2M" for "$2 million".
  const marked: Array<[string, string, string]> = [
    ["2.5 hours of unbelievable transformation", "2.5", "2.5"],
    ["$1,000 bought an unbelievable transformation", "$1,000", "$1,000"],
    ["Last month we did $2 million in revenue across every channel", "$2M", "$2M"],
    ["We sold 10 thousand copies before the launch even started", "10K", "10K"],
  ];
  for (const [said, value, want] of marked) {
    const picks = beatsOf(said, -1, [{ value }]).map((b) => b.text);
    assert(picks.includes(want), `"${said}" marked ${value}: ${picks.join(", ")}`);
  }
  assert(!giant(marked[0]![0]).includes("2.5") && !giant(marked[1]![0]).includes("$1,000"), "the marks should be what makes those numbers giant");
  // Every word said is on screen, in a thin line or giant, while its beat is up: phrases that run straight into the
  // next keep their last words (a word said late comes in at once).
  const line = "Most people waste the first hour of every day and then wonder why they feel tired.";
  const tight = (() => {
    const said = line.split(" ");
    const words = said.map((x, i) => ({ text: x, start: 0.4 + i * 0.3, end: 0.68 + i * 0.3, assetId: "a1", src: 0.4 + i * 0.3 }));
    return designBeats({ ...lookTalk(1080, 1920), duration: 1.4 + said.length * 0.3, words, graphics: [] } as EDL, "headline").filter((b) => b.kind === "big");
  })();
  const onScreen = (w: string) => tight.some((b) => b.text === w.toUpperCase() || (b.items ?? []).some((i) => i.text.toLowerCase() === w.toLowerCase() && i.at < b.end));
  const lost = line.replace(/[.,]/g, "").split(" ").filter((w) => !onScreen(w));
  assert(!lost.length, `words said but never on screen: ${lost.join(", ")} (${tight.map((b) => `${b.text} [${(b.items ?? []).map((i) => i.text).join(" ")}]`).join(" | ")})`);
  return `${out[0]}; ${more.join(" ")}; ${figures.map((f) => f[1]).join(" ")}; marked ${marked.map((m) => m[2]).join(" ")}; all ${line.split(" ").length} words on screen`;
});
// The editing skills: each file has its front matter, and a style's examples belong to a look that has a style skill.
// Every card's brief goes to the server with Create (components/app/Composer.tsx) and with an agent's look
// (app/api/mcp/route.ts): one over the limit made Create fail for Notebook, Pulse, Glass and Archive.
await test("formats.briefs", () => {
  const longest = FORMATS.reduce((a, f) => ((f.brief?.length ?? 0) > (a.brief?.length ?? 0) ? f : a));
  for (const f of FORMATS) {
    if (!f.brief) continue;
    assert(GenerateInput.shape.brief.safeParse(f.brief).success, `${f.id}: the brief (${f.brief.length} characters) is over what Create takes`);
    assert(EditOptionsSchema.shape.brief.safeParse(f.brief).success, `${f.id}: the brief (${f.brief.length} characters) is over what an edit keeps`);
  }
  return `${FORMATS.filter((f) => f.brief).length} briefs fit; longest ${longest.id} at ${longest.brief?.length} of ${BRIEF_MAX}`;
});

await test("skills.files", () => {
  const skills = allSkills();
  const looks = new Set<string>(DESIGNS);
  assert(skills.filter((s) => s.kind === "style").length === looks.size, "one style skill per template");
  for (const s of skills) {
    assert(s.description.length > 20 && s.body.length > 200, `${s.name}: a description and a body`);
    if (s.kind === "style") {
      assert(s.looks.length === 1 && looks.has(s.looks[0]!), `${s.name}: one valid look`);
      assert(s.body.includes("## Reference contract") && s.body.includes("## Worked examples"), `${s.name}: reference and worked edits`);
    }
  }
  for (const look of looks) assert(skills.filter((s) => s.kind === "style" && s.looks.includes(look)).length === 1, `${look}: exactly one skill`);
  const kinds = (k: string) => skills.filter((s) => s.kind === k).map((s) => s.name).join(" ");
  return `core: ${kinds("core")}; style: ${kinds("style")}; general: ${kinds("general")}`;
});

/** Worked edits now live in their template's one skill file. Keep the renderer examples' old section names. */
function skillBodyForCheck(name: string): string {
  const worked = name.endsWith("-examples");
  const body = findSkill(worked ? name.slice(0, -"-examples".length) : name)?.body ?? "";
  const [main, examples] = body.split("\n## Worked examples\n", 2);
  return worked ? (examples ?? "") : (main ?? "");
}

// Headline's example edits (in its style skill and its examples skill) say which giant word the look draws on each
// phrase of the edited take. The look must draw exactly those, with the marks the example adds, so Claude never learns
// from an example that isn't true.
await test("skills.headline-examples", () => {
  type Line = [number, number, string];
  const em = (text: string, start: number, end: number) => ({ type: "emphasis", text, start, end }) as Graphic;
  const EXAMPLES: Array<{ skill: string; section: string; lines: Line[]; marks: Graphic[] }> = [
    {
      skill: "headline", section: "## 5. Example edit",
      lines: [[0, 2.9, "Most people waste the first hour of every day."], [3.1, 4, "Here's the fix."], [4.2, 5.1, "Three things."], [5.3, 6.9, "Water, light, no phone."], [7.1, 10.3, "Do it for one week and you'll feel ten times sharper."]],
      marks: [em("hour", 1.5, 2.9), em("fix", 3.1, 4)],
    },
    {
      skill: "headline-examples", section: "## 1.",
      lines: [[0, 1.9, "Three mistakes that kill your gains."], [2.05, 3.4, "One: you skip sleep."], [3.55, 6.6, "Two: you eat half the protein your body actually needs."], [6.75, 8.85, "Three: you change your program every single week."], [9, 12.3, "Fix those and you'll grow more in a month than in a whole year."], [12.45, 13.55, "Follow for part two."]],
      marks: [em("week", 6.75, 8.85), em("year", 10.3, 12.3), em("follow", 12.45, 13.55)],
    },
    {
      skill: "headline-examples", section: "## 2.",
      lines: [[0, 2.3, "Two years ago I was sleeping in my car."], [2.45, 4.3, "I had $11 in my bank account."], [4.45, 6.5, "Every investor I pitched said no."], [6.65, 8.3, "47 of them said no."], [8.45, 10.9, "So I stopped pitching and started selling."], [11.05, 12.9, "We made our first sale that week."], [13.05, 15.5, "Last month we did $2 million in revenue."], [15.65, 16.8, "Find one customer."], [16.95, 18.1, "Then find ten more."]],
      marks: [em("no", 4.45, 6.5), em("sale", 11.05, 12.9)],
    },
    {
      skill: "headline-examples", section: "## 3.",
      lines: [[0, 1.2, "Skills pay first."], [1.35, 3.3, "I'd pick one skill people actually pay for."], [3.45, 5.1, "Like editing. Or sales. Or writing."], [5.25, 9, "And I'd get really good at it, embarrassingly good, before I even think about investing."], [9.15, 12, "Because your first money comes from skills, not from stocks."], [12.15, 13.4, "Everything else can wait."]],
      marks: [em("skills", 0, 1.2), em("pay", 1.35, 3.3)],
    },
    {
      skill: "headline-examples", section: "## 4.",
      lines: [[0, 2.1, "I built 200 templates for faceless pages."], [2.25, 5.4, "Each one is a full edit: captions, music, transitions, all done."], [5.55, 7.1, "You just drop your clips in."], [7.25, 9.4, "It used to take me 3 hours per video."], [9.55, 11, "Now it takes 10 minutes."], [11.15, 13.3, "The whole pack is $29 this week."], [13.45, 16, "Comment PACK and I'll send you the link."]],
      marks: [em("done", 3.9, 5.4), em("PACK", 13.45, 16)],
    },
    {
      skill: "headline-examples", section: "## 5.",
      lines: [[0, 1.9, "You don't need 10,000 steps a day."], [2.05, 5.4, "That number came from a 1960s ad for a pedometer."], [5.55, 6.4, "Not science."], [6.55, 9.6, "A big study found the benefits level off around 7,000."], [9.75, 11.7, "So walk 7,000 and stop stressing."], [11.85, 14.2, "Seven thousand steps, a walk after dinner, done."]],
      marks: [{ type: "number", value: "10,000", text: "steps a day", start: 0, end: 1 } as Graphic, em("steps", 1, 1.9), em("science", 5.55, 6.4), em("done", 11.85, 14.2)],
    },
  ];
  // The giant-word column of an example's table: rows that start with a time span.
  const tableOf = (skill: string, heading: string) => {
    const body = skillBodyForCheck(skill);
    const part = body.split(/\n(?=## )/).find((p) => p.startsWith(heading)) ?? "";
    return part.split("\n").flatMap((l) => /^\s*\|\s*\d+(?:\.\d+)?–\d+(?:\.\d+)?\s*\|[^|]*\|\s*([^|]+?)\s*\|/.exec(l)?.[1] ?? []);
  };
  const out: string[] = [];
  for (const ex of EXAMPLES) {
    const words = ex.lines.flatMap(([a, b, text]) => {
      const said = text.split(" ");
      const step = (b - a) / said.length;
      return said.map((w, i) => ({ text: w, start: a + i * step, end: a + (i + 1) * step - 0.04, assetId: "a1", src: a + i * step }));
    });
    const talk = { ...lookTalk(1080, 1920), duration: ex.lines.at(-1)![1] + 0.3, words, graphics: ex.marks } as EDL;
    const drawn = designBeats(talk, "headline").filter((b) => b.kind === "big").map((b) => b.text);
    const said = tableOf(ex.skill, ex.section);
    assert(said.length >= 5, `${ex.skill} ${ex.section}: no table of giant words found`);
    assert(drawn.join(" ") === said.join(" "), `${ex.skill} ${ex.section}: the look draws ${drawn.join(" ")}, the example says ${said.join(" ")}`);
    out.push(`${said.length}`);
  }
  return `${EXAMPLES.length} examples, ${out.join("+")} giant words as the look draws them`;
});

// Chrome's example edits (one in its style skill, five in chrome-examples) say what each graphic they add draws, and
// where the look adds a chrome word of its own. The look must draw exactly that, in that order; and its captions follow
// the caption switch.
await test("skills.chrome-examples", () => {
  type Example = { lines: Array<[number, number, string]>; graphics: Graphic[]; captions?: boolean };
  const g = (type: Graphic["type"], text: string, start: number, end: number, more: Partial<Graphic> = {}) => ({ type, text, start, end, ...more }) as Graphic;
  const examples: Array<[string, string, Example]> = [
    ["chrome", "## 5.", {
      lines: [
        [0, 2.2, "You're losing money every single month."], [2.35, 4, "Not on rent. On subscriptions."], [4.15, 6.8, "The average person pays for twelve of them."],
        [6.95, 8.9, "And forgets about half."], [9.05, 12.5, "Most people never check their statements."], [12.65, 18, "Here's what I do. First, list them. Then cancel two. Then set a reminder."],
        [18.15, 21.5, "Last year that saved me four hundred dollars."], [21.65, 24.5, "That's a flight. For free."], [24.65, 29, "Follow for one money fix a day."],
      ],
      graphics: [
        g("hook", "Losing money every month", 0, 2.2), g("emphasis", "subscriptions", 2.6, 4), g("number", "subscriptions", 4.6, 6.8, { value: "12" }),
        g("emphasis", "Forgets about half", 6.8, 8.8, { variant: "scene" }), g("callout", "Never check statements", 9.4, 12.4, { variant: "crowd" }),
        g("list", "My system", 12.8, 18, { items: ["List them", "Cancel two", "Set a reminder"] }), g("number", "saved last year", 18.4, 21.5, { value: "$400", variant: "chart" }),
        g("emphasis", "flight", 21.8, 23.4), g("cta", "Follow for daily money fixes", 26.6, 29),
      ],
    }],
    ["chrome-examples", "## 1.", {
      lines: [
        [0, 2.3, "I fall asleep in ten minutes every night."], [2.45, 4.4, "It took me years to figure out why."], [4.55, 7, "Most people scroll in bed until their eyes hurt."],
        [7.15, 9.5, "Here's my routine. Phone out of the room."], [9.65, 11.9, "Lights down an hour before bed."], [12.05, 14.4, "Then write tomorrow's list on paper."],
        [14.55, 17, "So your brain stops replaying it at midnight."], [17.15, 19.9, "My sleep score went from sixty to eighty-five."], [20.05, 21.6, "In three weeks."],
        [21.75, 24.6, "Save this and try it tonight."],
      ],
      graphics: [
        g("hook", "10 minutes", 0, 2.3), g("callout", "Most people scroll in bed", 4.8, 7, { variant: "crowd" }),
        g("list", "My routine", 7.3, 14.4, { items: ["Phone out", "Lights down", "Write the list"] }), g("emphasis", "Your brain stops replaying", 14.6, 16.9, { variant: "scene" }),
        g("number", "sleep score", 17.3, 19.9, { value: "85", variant: "chart" }), g("emphasis", "three weeks", 20.1, 21.6), g("cta", "Save this for tonight", 22.2, 24.6),
      ],
    }],
    ["chrome-examples", "## 2.", {
      lines: [
        [0, 2.2, "My first video got twelve views."], [2.35, 4.3, "Three of them were my mom."], [4.45, 7, "I posted every day for four months."],
        [7.15, 9.3, "Still under a hundred followers."], [9.45, 10.9, "I was ready to quit."], [11.05, 13.7, "Then I changed one thing. The first second."],
        [13.85, 16.5, "I started every video with the ending."], [16.65, 19.3, "The next one did two hundred thousand views."], [19.45, 22.1, "I went from ninety followers to eleven thousand."],
        [22.25, 23.9, "In one month."], [24.05, 27.3, "Follow if you're still at twelve views."],
      ],
      graphics: [
        g("hook", "12 views", 0, 2.2), g("callout", "Three were my mom", 2.6, 4.3), g("number", "months, every day", 4.9, 7, { value: "4" }), g("emphasis", "quit", 9.9, 10.9),
        g("emphasis", "one thing", 11.7, 13.7), g("callout", "Start with the ending", 14, 16.5), g("number", "views", 16.7, 19.1, { value: "200K", variant: "scene" }),
        g("number", "followers", 19.6, 22.1, { value: "11K", variant: "chart" }), g("emphasis", "one month", 22.3, 23.9), g("cta", "Follow if you're still at 12 views", 24.9, 27.3),
      ],
    }],
    ["chrome-examples", "## 3.", {
      lines: [
        [0, 2.4, "Posting every day is killing your channel."], [2.55, 4.5, "I know, everyone says the opposite."], [4.65, 7.2, "I posted daily for a year. My views fell forty percent."],
        [7.35, 9.6, "Because every video was rushed."], [9.75, 12.3, "So I went to two videos a week."], [12.45, 15, "Each one got three days of work."],
        [15.15, 17.8, "Views tripled in two months."], [17.95, 20.6, "Quality beats quantity. Every time."], [20.75, 23.8, "Comment two and I'll send you my schedule."],
      ],
      graphics: [
        g("hook", "Posting every day", 0, 2.4), g("callout", "Everyone says the opposite", 2.7, 4.5, { variant: "crowd" }), g("number", "views", 5.9, 7.9, { value: "-40%", variant: "scene" }),
        g("emphasis", "rushed", 8.4, 9.8), g("number", "videos a week", 10, 12.3, { value: "2" }), g("number", "views", 15.3, 17.8, { value: "3x", variant: "chart" }),
        g("emphasis", "quality", 18, 19.6), g("cta", "Comment two for my schedule", 21.3, 23.8),
      ],
    }],
    ["chrome-examples", "## 4.", {
      captions: false,
      lines: [
        [0, 2.3, "I color graded a thousand videos last year."], [2.45, 4.6, "So I turned my looks into twelve presets."], [4.75, 7.2, "Drop one on your clip and you're done."],
        [7.35, 10, "Import the pack, pick a look, export."], [10.15, 12.6, "It works on your phone and your laptop."], [12.75, 15.2, "Over two thousand editors use it already."],
        [15.35, 17.9, "It's nineteen dollars. Once."], [18.05, 21.6, "Link in bio. Grab it before Friday."],
      ],
      graphics: [
        g("hook", "1,000 videos", 0, 2.3), g("number", "presets", 2.8, 4.6, { value: "12" }), g("emphasis", "One drop. Done", 4.8, 7, { variant: "scene" }),
        g("list", "How it works", 7.4, 10, { items: ["Import", "Pick a look", "Export"] }), g("callout", "Phone and laptop", 10.3, 12.6),
        g("callout", "editors use it", 12.9, 15.2, { variant: "crowd", value: "2,000" }), g("number", "once", 15.6, 17.9, { value: "$19" }), g("cta", "Link in bio", 19.1, 21.6),
      ],
    }],
    ["chrome-examples", "## 5.", {
      lines: [
        [0, 2.3, "Rent eats half your paycheck now."], [2.45, 4.9, "In 2010, it was about a third."], [5.05, 7.6, "Rents went up sixty percent since then."],
        [7.75, 10.2, "Wages went up twenty-five percent."], [10.35, 12.8, "One in three renters spends half on rent."], [12.95, 15.6, "Here's how to fight back. Negotiate at renewal."],
        [15.75, 18.2, "Ask for a longer lease."], [18.35, 20.8, "Or split it with a roommate."], [20.95, 23.3, "That alone saves most people six thousand a year."], [23.45, 26.2, "Follow for more money math."],
      ],
      graphics: [
        g("hook", "Half your paycheck", 0, 2.3), g("number", "rent since 2010", 5.2, 7.6, { value: "60%", variant: "chart" }), g("emphasis", "wages", 7.8, 9.4),
        g("number", "wages", 7.9, 10.2, { value: "25%", variant: "chart" }), g("callout", "renters", 10.5, 12.8, { variant: "crowd", value: "1 in 3" }),
        g("list", "Fight back", 13.6, 20.8, { items: ["Negotiate", "Longer lease", "Roommate"] }), g("number", "a year", 21.4, 23.3, { value: "$6,000", variant: "scene" }),
        g("cta", "Follow for money math", 23.9, 26.2, { variant: "chip" }),
      ],
    }],
  ];
  const talk = (x: Example, captions = x.captions ?? true) => {
    const words = x.lines.flatMap(([a, b, text]) => {
      const said = text.split(" ");
      const step = (b - a) / said.length;
      return said.map((w, i) => ({ text: w, start: a + i * step, end: a + (i + 1) * step - 0.04, assetId: "a1", src: a + i * step }));
    });
    const duration = Math.max(...x.lines.map((l) => l[1])) + 0.3;
    return { ...lookTalk(1080, 1920), duration, words, graphics: x.graphics, captions: { enabled: captions, style: "classic", position: "bottom" } } as EDL;
  };
  // An example's Draws column: "chrome word 10 MINUTES: …", or a kind ("chip", "scene: …"); "nothing" rows draw nothing.
  const wrong: string[] = [];
  let drawings = 0;
  for (const [skill, head, x] of examples) {
    const drawn = designBeats(talk(x), "chrome").filter((b) => b.kind !== "say").map((b) => (b.kind === "big" ? `chrome word ${b.text}` : b.kind));
    const part = skillBodyForCheck(skill).split(/\n(?=## )/).find((p) => p.startsWith(head)) ?? "";
    const said = part.split("\n").flatMap((l) => {
      const cells = l.split("|").map((c) => c.trim());
      if (cells.length < 6 || !/^\d+(?:\.\d+)?–\d+(?:\.\d+)?$/.test(cells[1]!) || cells[4]!.startsWith("nothing")) return [];
      const m = /^(chrome word [^:]+?|chip|scene|crowd|steps|chart)\s*(?=$|:)/.exec(cells[4]!);
      return [m ? m[1]! : `? ${cells[4]}`];
    });
    drawings += said.length;
    if (said.length < 6 || drawn.join(" | ") !== said.join(" | ")) wrong.push(`${skill} ${head} the look draws ${drawn.join(" | ")}; the example says ${said.join(" | ")}`);
  }
  assert(!wrong.length, wrong.join("\n"));
  const says = designBeats(talk(examples[0]![2]), "chrome").filter((b) => b.kind === "say").length;
  const off = designBeats(talk(examples[0]![2], false), "chrome").filter((b) => b.kind === "say").length;
  assert(says > 10 && off === 0, `captions on: ${says}, off: ${off}`);
  return `${examples.length} examples, ${drawings} drawings as the look draws them; ${says} captions, none with captions off`;
});

await test("looks.chrome", () => lookCheck("chrome"));
// What Chrome draws for each graphic type and variant (the director's Chrome skill says the same), and its scenes: never
// in the first 1.5 s, with nothing behind the person or in its captions under them, each on a still backdrop.
await test("looks.chrome-ways", () => {
  const g = (type: Graphic["type"], variant?: Graphic["variant"], more: Partial<Graphic> = {}): Graphic => ({ type, start: 3, end: 5, text: "Wake up at 6", ...(variant ? { variant } : {}), ...more }) as Graphic;
  const ways: Array<[string, Graphic, ChromeWay | null]> = [
    ["a hook", g("hook"), "word"],
    ["an emphasis", g("emphasis", undefined, { text: "energy" }), "word"],
    ["a callout", g("callout"), "chip"],
    ["a number (a figure isn't a trend)", g("number", undefined, { text: "into savings", value: "20%" }), "chip"],
    ["a number asked for as a chart", g("number", "chart", { text: "into savings", value: "20%" }), "chart"],
    ["a list of three", g("list", undefined, { text: "Do this", items: ["Light", "Water", "Walk"] }), "steps"],
    ["a list of one", g("list", undefined, { text: "Start small", items: ["Write one line"] }), "chip"],
    ["a cta", g("cta", undefined, { text: "Save this video" }), "scene"],
    ["a progress bar", g("progress", "scene"), null],
    ["a hook asked for as a scene", g("hook", "scene"), "scene"],
    ["a callout asked for as a crowd", g("callout", "crowd", { text: "Most people do this" }), "crowd"],
    ["an emphasis asked for as a chip", g("emphasis", "chip"), "chip"],
    ["a callout asked for as steps", g("callout", "steps", { text: "Write one sentence, do one push up, start" }), "steps"],
    ["steps with one thing in them", g("callout", "steps", { text: "Lesson learned" }), "chip"],
    ["a chart with no number", g("emphasis", "chart", { text: "pizza" }), "word"],
  ];
  const wrong = ways.filter(([, x, want]) => chromeWay(x) !== want);
  assert(!wrong.length, wrong.map(([what, x, want]) => `${what} should draw as ${want}, not ${chromeWay(x)}`).join("; "));
  for (const t of GRAPHIC_TYPES) for (const v of [undefined, ...GRAPHIC_VARIANTS]) {
    const way = chromeWay(g(t, v, { value: "20%", items: ["Light", "Water"] }));
    assert(t === "progress" ? way === null : way !== null, `${t}${v ? `/${v}` : ""} draws ${way}`);
  }

  const talk = lookTalk(1080, 1920);
  const asked: EDL = {
    ...talk,
    graphics: [
      { type: "hook", start: 0, end: 2.4, text: "3 things I wish I knew", variant: "scene" },
      { type: "number", start: 4, end: 6, text: "minutes a day", value: "10", variant: "chart" },
      { type: "callout", start: 7, end: 9.5, text: "Most people do this", variant: "crowd" },
      { type: "emphasis", start: 10.5, end: 12.5, text: "Sleep early", variant: "scene" },
      { type: "list", start: 13, end: 16, text: "Do this", items: ["Light", "Water", "Walk"] },
      { type: "cta", start: 17, end: 19.5, text: "Follow for part two" },
    ] as Graphic[],
  };
  const plan = designData(asked, "chrome", MEDIUM_SHOT);
  const scenes = plan.beats.filter((b) => b.kind === "scene");
  assert(scenes.length === 3 && scenes.every((b) => b.start >= SCENE_FROM - 1e-9), `three scenes, none before ${SCENE_FROM} s: ${scenes.map((b) => `"${b.text}" at ${b.start}`).join(", ")}`);
  assert(scenes[0]!.start === SCENE_FROM, `the hook's scene should wait until ${SCENE_FROM} s (at ${scenes[0]!.start})`);
  const kinds = new Set(plan.beats.map((b) => b.kind));
  assert(["chart", "crowd", "steps", "say", "big"].every((k) => kinds.has(k as BeatKind)), `made ${[...kinds].join(", ")}`);
  const under = plan.beats.filter((b) => (b.kind === "big" || b.kind === "say") && scenes.some((sc) => b.start < sc.end + BEAT_TAIL - 1e-6 && b.end > sc.start + 1e-6));
  assert(!under.length, `under a scene: ${under.map((b) => `${b.kind} "${b.text}" ${b.start}-${b.end}`).join(", ")}`);
  const translated = designData({ ...asked, captions: { ...asked.captions, language: "es" } }, "chrome", MEDIUM_SHOT);
  assert(!translated.beats.some((b) => b.kind === "say"), "Chrome should leave a translation's captions to the caption track");
  // Each scene's lit backdrop is a still, drawn once per colour and held by FFmpeg under the scene's words.
  const { drawings } = lookDrawings(designData({ ...asked, width: 540, height: 960 }, "chrome", MEDIUM_SHOT), "chrome", { width: 540, height: 960, fps: 10 });
  const backdrops = drawings.filter((d) => d.name.startsWith("look-backdrop-"));
  assert(backdrops.length >= 1 && backdrops.length <= 2 && backdrops.every((d) => d.ext === "png" && d.job.still), `${backdrops.length} backdrops`);
  return `${ways.length} ways right; ${scenes.length} scenes from ${scenes[0]!.start} s with nothing under them; ${backdrops.length} still backdrop${backdrops.length === 1 ? "" : "s"}`;
});
await test("looks.poster", () => lookCheck("poster"));
// What Poster draws for each graphic type and variant (the director's Poster skill says the same); its full posters:
// never in the first 1.5 s, nothing else under them, each on a poster of its own with the speaker hidden, two close
// together held as one; and its grain, vignette and bars over the finished look.
await test("looks.poster-ways", async () => {
  const g = (type: Graphic["type"], variant?: Graphic["variant"], more: Partial<Graphic> = {}): Graphic => ({ type, start: 3, end: 5, text: "Wake up at 6", ...(variant ? { variant } : {}), ...more }) as Graphic;
  const ways: Array<[string, Graphic, PosterWay | null]> = [
    ["a hook", g("hook"), "headline"],
    ["an emphasis", g("emphasis", undefined, { text: "energy" }), "headline"],
    ["a callout", g("callout"), "strip"],
    ["a number", g("number", undefined, { text: "into savings", value: "20%" }), "counter"],
    ["a number with no figure", g("number", undefined, { text: "Lots of savings" }), "strip"],
    ["a number asked for as a chart", g("number", "chart", { text: "into savings", value: "20%" }), "counter"],
    ["a list of three", g("list", undefined, { text: "Do this", items: ["Light", "Water", "Walk"] }), "cards"],
    ["a list of one", g("list", undefined, { text: "Start small", items: ["Write one line"] }), "strip"],
    ["a cta", g("cta", undefined, { text: "Save this video" }), "scene"],
    ["a progress bar", g("progress", "scene"), null],
    ["a hook asked for as a scene", g("hook", "scene"), "scene"],
    ["a crowd with a count", g("callout", "crowd", { text: "Most people do this", value: "9 in 10" }), "counter"],
    ["a crowd with no count", g("callout", "crowd", { text: "Most people do this" }), "strip"],
    ["an emphasis asked for as a chip", g("emphasis", "chip"), "strip"],
    ["a callout asked for as steps", g("callout", "steps", { text: "Write one sentence, do one push up, start" }), "cards"],
    ["steps with one thing in them", g("callout", "steps", { text: "Lesson learned" }), "strip"],
    ["a chart with no number", g("emphasis", "chart", { text: "pizza" }), "headline"],
  ];
  const wrong = ways.filter(([, x, want]) => posterWay(x) !== want);
  assert(!wrong.length, wrong.map(([what, x, want]) => `${what} should draw as ${want}, not ${posterWay(x)}`).join("; "));
  for (const t of GRAPHIC_TYPES) for (const v of [undefined, ...GRAPHIC_VARIANTS]) {
    const way = posterWay(g(t, v, { value: "20%", items: ["Light", "Water"] }));
    assert(t === "progress" ? way === null : way !== null, `${t}${v ? `/${v}` : ""} draws ${way}`);
  }

  const talk = lookTalk(1080, 1920);
  const asked: EDL = {
    ...talk,
    graphics: [
      { type: "hook", start: 0, end: 2.4, text: "3 things I wish I knew", variant: "scene" },
      { type: "number", start: 4, end: 6, text: "minutes a day", value: "10" },
      { type: "callout", start: 7, end: 9.5, text: "Most people do this" },
      { type: "emphasis", start: 10.5, end: 12.5, text: "Sleep early", variant: "scene" },
      { type: "list", start: 13, end: 16, text: "Do this", items: ["Light", "Water", "Walk"] },
      { type: "cta", start: 17, end: 19.5, text: "Follow for part two" },
    ] as Graphic[],
  };
  const plan = designData(asked, "poster", MEDIUM_SHOT);
  const scenes = plan.beats.filter((b) => b.kind === "scene");
  assert(scenes.length === 3 && scenes.every((b) => b.start >= SCENE_FROM - 1e-9), `three full posters, none before ${SCENE_FROM} s: ${scenes.map((b) => `"${b.text}" at ${b.start}`).join(", ")}`);
  assert(scenes[0]!.start === SCENE_FROM, `the hook's full poster should wait until ${SCENE_FROM} s (at ${scenes[0]!.start})`);
  const kinds = new Set(plan.beats.map((b) => b.kind));
  assert(["number", "chip", "list", "say", "big"].every((k) => kinds.has(k as BeatKind)), `made ${[...kinds].join(", ")}`);
  // Nothing under a full poster: no headline until it has gone, no captions until a moment after.
  const under = plan.beats.filter((b) => (b.kind === "big" || b.kind === "say") && scenes.some((sc) => b.start < sc.end + (b.kind === "say" ? BEAT_TAIL : 0.2) - 1e-6 && b.end > sc.start + 1e-6));
  assert(!under.length, `under a full poster: ${under.map((b) => `${b.kind} "${b.text}" ${b.start}-${b.end}`).join(", ")}`);
  const own = scenes.every((sc) => plan.scenes.some((s) => Math.abs(s.start - sc.start) < 0.02 && s.variant >= POSTER_SETS));
  assert(own, `each full poster should start a poster of its own: ${plan.scenes.map((s) => `${s.start}=${s.variant}`).join(", ")}`);
  // A headline never repeats what a graphic around it shows ("10" before the counter that shows 10).
  const shows = (b: Beat) => [b.text, b.value ?? "", ...(b.items ?? []).map((x) => x.text)].join(" ").toLowerCase().replace(/[^\p{L}\p{N} ]/gu, "").split(" ");
  const echo = plan.beats.filter((b) => b.kind === "big" && plan.beats.some((x) => x.z === "front" && x.kind !== "say" && x.kind !== "big" && Math.abs(x.start - b.start) < 3 && shows(x).includes(b.text.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ""))));
  assert(!echo.length, `a headline repeats a graphic: ${echo.map((b) => b.text).join(", ")}`);
  const translated = designData({ ...asked, captions: { ...asked.captions, language: "es" } }, "poster", MEDIUM_SHOT);
  assert(!translated.beats.some((b) => b.kind === "say"), "Poster should leave a translation's captions to the caption track");
  // Two full posters close together: the first holds until the second comes, which still starts a poster of its own,
  // and no captions show in between.
  const twice = designData({ ...asked, graphics: [{ type: "callout", start: 10, end: 12, text: "Start small", variant: "scene" }, { type: "cta", start: 12.4, end: 14.5, text: "Save this video" }] as Graphic[] }, "poster", MEDIUM_SHOT);
  const [s1, s2] = twice.beats.filter((b) => b.kind === "scene");
  assert(s1 && s2 && s2.start - s1.end < 0.1 && twice.scenes.some((s) => Math.abs(s.start - s2.start) < 0.02 && s.variant >= POSTER_SETS), `two full posters close together: ${twice.beats.filter((b) => b.kind === "scene").map((b) => `${b.start}-${b.end}`).join(", ")}; posters ${twice.scenes.map((s) => `${s.start}=${s.variant}`).join(", ")}`);
  assert(!twice.beats.some((b) => b.kind === "say" && b.start < s2!.end && b.end > s1!.start), "captions between two full posters");
  // Full posters are drawn alone: no lit backdrop under them (that's Chrome's), only the poster's own set.
  const { drawings } = lookDrawings(designData({ ...asked, width: 540, height: 960 }, "poster", MEDIUM_SHOT), "poster", { width: 540, height: 960, fps: 10 });
  assert(!drawings.some((d) => d.name.startsWith("look-backdrop-")), "Poster's full posters shouldn't have Chrome's backdrops");

  // FFmpeg: the person hidden while a full poster is up, then back; the bars over the finished look. Without them, the
  // graph is as it was for every other look.
  const W = 108, H = 192, fps = 10;
  const set = path.join(dir, "poster-set.png");
  await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=gray:s=${W}x${H}`, "-frames:v", "1", set]);
  const layers: LookLayer[] = [{ kind: "set", z: "bg", file: set, y: 0, start: 0, end: 1.5 }];
  const finish = DESIGN_INFO.poster.finish!;
  const plain = lookGraph({ video: "[0:v]", matte: "[1:v]", layers: layers.map((l, i) => ({ ...l, label: `[${i + 2}:v]` })), person: { shadow: true }, always: true, width: W, height: H, fps, duration: 1.5 });
  assert(!plain.graph.join(";").includes("enable=") && plain.out === "[lk_comp]", "a look that hides nothing and has no finish should build the graph it always did");
  const { graph, out } = lookGraph({ video: "[0:v]", matte: "[1:v]", layers: layers.map((l, i) => ({ ...l, label: `[${i + 2}:v]` })), person: { shadow: true }, always: true, hide: [[0.5, 1]], finish, width: W, height: H, fps, duration: 1.5 });
  const raw = path.join(dir, "poster-hide.rgb");
  await ffmpeg([
    "-v", "error", "-y",
    "-f", "lavfi", "-i", `color=c=red:s=${W}x${H}:r=${fps}:d=1.5`,
    "-f", "lavfi", "-i", `color=c=black:s=27x48:r=${fps}:d=1.5,drawbox=x=9:y=16:w=9:h=16:color=white:t=fill`,
    ...layers.flatMap((l) => layerInputArgs(l, dir)),
    "-filter_complex", `${graph.join(";")};${out}format=rgb24[v]`, "-map", "[v]", "-frames:v", "15", "-f", "rawvideo", raw,
  ], { cwd: dir });
  const px = readFileSync(raw);
  const at = (frame: number, x: number, y: number) => Array.from(px.subarray((frame * W * H + y * W + x) * 3, (frame * W * H + y * W + x) * 3 + 3));
  const red = (f: number) => at(f, 54, 96)[0]! - at(f, 54, 96)[1]!;
  assert(px.length === 15 * W * H * 3, `expected 15 frames, got ${px.length / (W * H * 3)}`);
  assert(red(2) > 100 && red(7) < 30 && red(12) > 100, `the person should show, hide under the full poster, then show: ${red(2)}, ${red(7)}, ${red(12)}`);
  const bar = Math.max(...at(7, 54, 3), ...at(7, 54, H - 3));
  assert(bar < 50, `the letterbox bars: ${at(7, 54, 3).join(",")} / ${at(7, 54, H - 3).join(",")}`);
  return `${ways.length} ways right; ${scenes.length} full posters from ${scenes[0]!.start} s with nothing under them; person ${red(2)} -> ${red(7)} -> ${red(12)} (red over grey), bars ${bar}`;
});
// Poster's example edits (in its style skill and its examples skill) say what the look draws on each line, headlines
// included. The look must draw exactly those, in that order, so Claude never learns from an example that isn't true.
await test("skills.poster-examples", () => {
  type Example = { lines: Array<[number, number, string]>; graphics: Graphic[]; captions?: boolean };
  const g = (type: Graphic["type"], text: string, start: number, end: number, more: Partial<Graphic> = {}) => ({ type, text, start, end, ...more }) as Graphic;
  const examples: Array<[string, string, Example]> = [
    ["poster", "## 5.", {
      lines: [
        [0, 2.3, "I read fifty-two books last year."], [2.45, 4.3, "I used to finish maybe two."], [4.45, 6.6, "The trick isn't speed reading."],
        [6.75, 8.6, "It's where you keep the book."], [8.75, 10.9, "I put one on my pillow,"], [11.05, 12.3, "one in my bag,"],
        [12.45, 14.4, "and one by the coffee machine."], [14.55, 16.4, "Ten pages each, every day."], [16.55, 19, "That's thirty pages a day without trying."],
        [19.15, 21.2, "Most people wait for free time."], [21.35, 23.2, "Free time never comes."], [23.35, 25.8, "Follow for the reading list."],
      ],
      graphics: [
        g("hook", "52 books", 0, 2.3), g("emphasis", "maybe two", 2.45, 4.3), g("emphasis", "The trick isn't speed reading", 4.45, 6.6, { variant: "scene" }),
        g("list", "Three books", 8.9, 14.4, { items: ["Pillow", "Bag", "Coffee machine"] }), g("emphasis", "every day", 14.55, 16.4),
        g("number", "pages a day", 16.7, 19, { value: "30" }), g("callout", "Waiting for free time", 19.3, 21.2), g("emphasis", "never comes", 21.35, 23.2),
        g("cta", "Follow for the reading list", 23.6, 25.8),
      ],
    }],
    ["poster-examples", "## 1.", {
      lines: [
        [0, 2.4, "Your phone photos look flat for one reason."], [2.55, 3.8, "It's the light."], [3.95, 6.1, "Most people shoot at noon."],
        [6.25, 8.9, "Shoot in the first hour after sunrise instead."], [9.05, 10.9, "Here's my setup. Turn on the grid."], [11.05, 13, "Tap to focus on the face."],
        [13.15, 15.4, "Then pull the exposure down a touch."], [15.55, 17.9, "My photos got three times more likes."], [18.05, 19.4, "In two weeks."],
        [19.55, 22, "Save this for your next trip."],
      ],
      graphics: [
        g("hook", "Flat photos", 0, 2.4), g("emphasis", "light", 2.55, 3.8), g("callout", "Most people shoot at noon", 4.1, 6.1),
        g("callout", "The first hour after sunrise", 6.3, 8.6, { variant: "scene" }),
        g("list", "My setup", 9.2, 15.4, { items: ["Grid on", "Tap to focus", "Exposure down"] }), g("number", "more likes", 15.7, 17.9, { value: "3x" }),
        g("emphasis", "two weeks", 18.05, 19.4), g("cta", "Save this for your next trip", 20, 22),
      ],
    }],
    ["poster-examples", "## 2.", {
      lines: [
        [0, 1.9, "I got fired on a Tuesday."], [2.05, 3.3, "No warning."], [3.45, 5.9, "I had three hundred dollars in the bank."],
        [6.05, 8.1, "So I did the one thing I knew."], [8.25, 9.5, "I made websites."], [9.65, 12.3, "For free. For five local shops."],
        [12.45, 14.2, "One of them told a friend."], [14.35, 16.8, "That friend paid me two thousand dollars."], [16.95, 19.8, "A year later I run a studio with six people."],
        [19.95, 22.8, "Getting fired was the best thing that happened to me."], [22.95, 24.8, "Follow for part two."],
      ],
      graphics: [
        g("hook", "Got fired", 0, 1.9), g("number", "in the bank", 3.6, 5.9, { value: "$300" }), g("emphasis", "one thing", 6.05, 8.1),
        g("callout", "Free sites for 5 shops", 9.8, 12.3), g("number", "paid me", 14.5, 16.8, { value: "$2,000", variant: "scene" }),
        g("callout", "A studio of six", 17.1, 19.8), g("emphasis", "best thing", 19.95, 22.8), g("cta", "Follow for part two", 23, 24.8),
      ],
    }],
    ["poster-examples", "## 3.", {
      lines: [
        [0, 2.5, "To-do lists are making you less productive."], [2.65, 5.1, "I wrote one every morning for five years."], [5.25, 7.4, "I finished maybe forty percent."],
        [7.55, 9.6, "Because a list has no time in it."], [9.75, 11.6, "So I switched to time blocks."], [11.75, 14, "Every task gets a slot on my calendar."],
        [14.15, 16, "Now I finish almost everything."], [16.15, 18, "Ninety percent, most weeks."], [18.15, 20, "Stop listing. Start scheduling."],
        [20.15, 22.9, "Comment block and I'll send my template."],
      ],
      graphics: [
        g("hook", "To-do lists", 0, 2.5), g("emphasis", "five years", 2.65, 5.1), g("number", "finished", 5.4, 7.4, { value: "40%" }),
        g("emphasis", "A list has no time in it", 7.55, 9.6, { variant: "scene" }), g("callout", "Every task gets a slot", 11.9, 14),
        g("number", "finished, most weeks", 14.3, 18, { value: "90%" }), g("emphasis", "Start scheduling", 18.15, 20),
        g("cta", "Comment BLOCK for my template", 20.6, 22.9),
      ],
    }],
    ["poster-examples", "## 4.", {
      captions: false,
      lines: [
        [0, 2.4, "I spent two years making this hot sauce."], [2.55, 4.9, "Seven peppers, smoked for twelve hours."], [5.05, 6.2, "Zero sugar."],
        [6.35, 7.9, "Zero preservatives."], [8.05, 10.6, "Put it on eggs, tacos, pizza, anything."], [10.75, 13.2, "Our first batch sold out in three days."],
        [13.35, 14.9, "Three thousand bottles."], [15.05, 16.6, "It's twelve dollars."], [16.75, 19.6, "Link in bio. Get it before batch two is gone."],
      ],
      graphics: [
        g("hook", "Hot sauce", 0, 2.4), g("callout", "Seven peppers, smoked 12 hours", 2.7, 4.9), g("emphasis", "zero sugar", 5.05, 6.2),
        g("list", "Put it on", 8.1, 10.6, { items: ["Eggs", "Tacos", "Pizza"] }), g("emphasis", "Sold out in 3 days", 10.75, 13, { variant: "scene" }),
        g("emphasis", "3,000 bottles", 13.35, 14.9), g("number", "", 15.1, 16.6, { value: "$12" }), g("cta", "Link in bio", 17.4, 19.6),
      ],
    }],
    ["poster-examples", "## 5.", {
      lines: [
        [0, 2.4, "Three habits that doubled my income."], [2.55, 3.8, "Number three."], [3.95, 6.5, "I read for thirty minutes before work."],
        [6.65, 7.9, "Number two."], [8.05, 11, "I say no to every meeting without an agenda."], [11.15, 12.6, "Number one."],
        [12.75, 14.6, "And this one changed everything."], [14.75, 17, "I send one cold email a day."], [17.15, 19.9, "That's three hundred sixty-five chances a year."],
        [20.05, 22.6, "Which one are you starting? Tell me below."],
      ],
      graphics: [
        g("hook", "3 habits", 0, 2.4), g("emphasis", "No. 3", 2.55, 3.8), g("callout", "Read 30 minutes before work", 4.1, 6.5),
        g("emphasis", "No. 2", 6.65, 7.9), g("callout", "No agenda, no meeting", 8.2, 11), g("emphasis", "Number one", 11.15, 12.6, { variant: "scene" }),
        g("emphasis", "everything", 12.75, 14.6), g("callout", "One cold email a day", 14.9, 17), g("number", "chances a year", 17.3, 19.9, { value: "365" }),
        g("cta", "Which one are you starting?", 20.6, 22.6),
      ],
    }],
  ];
  const talk = (x: Example, captions = x.captions ?? true) => {
    const words = x.lines.flatMap(([a, b, text]) => {
      const said = text.split(" ");
      const step = (b - a) / said.length;
      return said.map((w, i) => ({ text: w, start: a + i * step, end: a + (i + 1) * step - 0.04, assetId: "a1", src: a + i * step }));
    });
    const duration = Math.max(...x.lines.map((l) => l[1])) + 0.3;
    return { ...lookTalk(1080, 1920), duration, words, graphics: x.graphics, captions: { enabled: captions, style: "cinema", position: "bottom" } } as EDL;
  };
  // An example's Draws column: "headline 52 BOOKS: …", or a kind ("strip", "full poster: …"); "nothing" rows draw nothing.
  const NAMES: Partial<Record<BeatKind, string>> = { chip: "strip", number: "counter", list: "cards", scene: "full poster" };
  const wrong: string[] = [];
  let drawings = 0;
  for (const [skill, head, x] of examples) {
    const drawn = designBeats(talk(x), "poster").filter((b) => b.kind !== "say").map((b) => (b.kind === "big" ? `headline ${b.text}` : (NAMES[b.kind] ?? b.kind)));
    const part = skillBodyForCheck(skill).split(/\n(?=## )/).find((p) => p.startsWith(head)) ?? "";
    const said = part.split("\n").flatMap((l) => {
      const cells = l.split("|").map((c) => c.trim());
      if (cells.length < 6 || !/^\d+(?:\.\d+)?–\d+(?:\.\d+)?$/.test(cells[1]!) || cells[4]!.startsWith("nothing")) return [];
      const m = /^(headline [^:]+?|strip|counter|cards|full poster)\s*(?=$|:)/.exec(cells[4]!);
      return [m ? m[1]! : `? ${cells[4]}`];
    });
    drawings += said.length;
    if (said.length < 6 || drawn.join(" | ") !== said.join(" | ")) wrong.push(`${skill} ${head} the look draws ${drawn.join(" | ")}; the example says ${said.join(" | ")}`);
  }
  assert(!wrong.length, wrong.join("\n"));
  const says = designBeats(talk(examples[0]![2]), "poster").filter((b) => b.kind === "say").length;
  const off = designBeats(talk(examples[0]![2], false), "poster").filter((b) => b.kind === "say").length;
  assert(says > 10 && off === 0, `captions on: ${says}, off: ${off}`);
  return `${examples.length} examples, ${drawings} drawings as the look draws them; ${says} captions, none with captions off`;
});
await test("looks.notebook", () => lookCheck("notebook"));
// What Notebook draws for each graphic type and variant (its style skill says the same); its full pages and type, where
// the card goes on the page, and the card itself, cut from the footage by FFmpeg and gone while a full page is up.
await test("looks.notebook-ways", () => {
  const g = (type: Graphic["type"], variant?: Graphic["variant"], more: Partial<Graphic> = {}): Graphic => ({ type, start: 3, end: 5, text: "Wake up at 6", ...(variant ? { variant } : {}), ...more }) as Graphic;
  const ways: Array<[string, Graphic, NotebookWay | null]> = [
    ["a hook", g("hook"), "title"],
    ["an emphasis", g("emphasis", undefined, { text: "energy" }), "word"],
    ["a callout", g("callout"), "label"],
    ["a question", g("callout", undefined, { text: "What's the best advice ever?" }), "search"],
    ["a number", g("number", undefined, { text: "into savings", value: "20%" }), "counter"],
    ["a number with no value", g("number", undefined, { text: "Save first" }), "label"],
    ["a number asked for as a chart", g("number", "chart", { text: "into savings", value: "20%" }), "chart"],
    ["a list of three", g("list", undefined, { text: "Do this", items: ["Light", "Water", "Walk"] }), "stack"],
    ["a list of one", g("list", undefined, { text: "Start small", items: ["Write one line"] }), "label"],
    ["a cta", g("cta", undefined, { text: "Save this video" }), "end"],
    ["a progress bar", g("progress", "scene"), null],
    ["a hook asked for as a scene", g("hook", "scene"), "page"],
    ["a callout asked for as a crowd", g("callout", "crowd", { text: "Most people do this" }), "crowd"],
    ["an emphasis asked for as a chip", g("emphasis", "chip"), "label"],
    ["a list asked for as versus", g("list", "versus", { text: "Before my phone", items: ["Phone", "Water"] }), "versus"],
    ["a comparison in its text", g("callout", "versus", { text: "Rent vs buy" }), "versus"],
    ["versus with one thing", g("callout", "versus", { text: "Lesson learned" }), "label"],
    ["a callout asked for as a search", g("callout", "search", { text: "Best advice" }), "search"],
    ["a callout asked for as steps", g("callout", "steps", { text: "Write one sentence, do one push up, start" }), "stack"],
    ["a chart with no number", g("emphasis", "chart", { text: "pizza" }), "word"],
  ];
  const wrong = ways.filter(([, x, want]) => notebookWay(x) !== want);
  assert(!wrong.length, wrong.map(([what, x, want]) => `${what} should draw as ${want}, not ${notebookWay(x)}`).join("; "));
  for (const t of GRAPHIC_TYPES) for (const v of [undefined, ...GRAPHIC_VARIANTS]) {
    const way = notebookWay(g(t, v, { value: "20%", items: ["Light", "Water"] }));
    assert(t === "progress" ? way === null : way !== null, `${t}${v ? `/${v}` : ""} draws ${way}`);
  }

  const talk = lookTalk(1080, 1920);
  const asked: EDL = {
    ...talk,
    graphics: [
      { type: "hook", start: 0, end: 2.4, text: "3 things I wish I knew", variant: "scene" },
      { type: "callout", start: 3, end: 5.5, text: "Wake up at 6" },
      { type: "number", start: 6, end: 8.5, text: "minutes a day", value: "10", variant: "chart" },
      { type: "list", start: 9, end: 12, text: "Before my phone", items: ["Phone", "Water"], variant: "versus" },
      { type: "emphasis", start: 13, end: 15, text: "Sleep early", variant: "scene" },
      { type: "cta", start: 17, end: 19.5, text: "Follow for part two" },
    ] as Graphic[],
  };
  const plan = designData(asked, "notebook", MEDIUM_SHOT);
  // Full pages: never in the first 1.5 s, the card off the page.
  const pages = plan.beats.filter((b) => b.kind === "heading" || b.kind === "cta");
  assert(pages.length === 3 && pages.every((b) => b.start >= SCENE_FROM - 1e-9 && b.page?.layout === "page" && !b.page.card), `three full pages, none before ${SCENE_FROM} s, each without the card: ${pages.map((b) => `${b.kind} "${b.text || b.value}" at ${b.start} on ${b.page?.layout}`).join(", ")}`);
  // The type gives way to every graphic but a label, which points at the speaker in the card.
  const says = plan.beats.filter((b) => b.kind === "say");
  const areas = plan.beats.filter((b) => b.kind !== "say" && b.kind !== "chip");
  const crossed = says.filter((x) => areas.some((a) => x.start < a.end - 1e-6 && x.end > a.start + 1e-6));
  assert(says.length >= 3 && !crossed.length, `the type should give way to the graphics: ${crossed.map((x) => `"${x.text}" ${x.start}-${x.end}`).join(", ") || `only ${says.length} phrases`}`);
  const labels = plan.beats.filter((b) => b.kind === "chip");
  assert(labels.length === 1 && labels.every((b) => b.page?.card && b.page.crop), "a label needs the card on the page, and the window of the frame it shows");
  // Every card and every block of type inside the frame, the type clear of the card.
  const inFrame = (x: number, y: number, w: number, h: number) => x >= -1e-6 && y >= -1e-6 && x + w <= 1 + 1e-6 && y + h <= 1 + 1e-6;
  for (const b of plan.beats) {
    const P = b.page;
    if (!P) throw new Error(`${b.kind} "${b.text}" isn't on a page`);
    assert(inFrame(P.area.x, P.area.y, P.area.w, P.area.h), `${b.kind} "${b.text}": its room is off the frame`);
    const c = P.card;
    if (!c) continue;
    assert(Math.abs(c.a) <= 3.5 && inFrame(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h), `${b.kind} "${b.text}": the card is off the frame (${JSON.stringify(c)})`);
    const apart = P.area.x >= c.x + c.w / 2 - 0.01 || P.area.x + P.area.w <= c.x - c.w / 2 + 0.01 || P.area.y >= c.y + c.h / 2 - 0.01 || P.area.y + P.area.h <= c.y - c.h / 2 + 0.01;
    assert(apart, `${b.kind} "${b.text}": the type's room is under the card on a ${P.layout} page`);
  }
  // The card moves at every new spread, goes above or below a wide graphic, and only side by side in a square or wide
  // frame.
  const spreads = notebookSpreads(asked, plan.beats);
  const shown = spreads.filter((x) => x.layout !== "page");
  assert(shown.every((x, i) => i === 0 || x.layout !== shown[i - 1]!.layout || x.flip !== shown[i - 1]!.flip), `the card should move at every spread: ${spreads.map((x) => `${x.start}:${x.layout}${x.flip ? "~" : ""}`).join(" ")}`);
  const wide = plan.beats.filter((b) => b.kind === "versus" || b.kind === "chart");
  assert(wide.every((b) => b.page?.layout === "top" || b.page?.layout === "bottom"), "a comparison or chart takes the page's width, the card above or below it");
  // And its height: the card keeps to the page's edge on that spread. A comparison comes in just before its first card.
  assert(spreads.filter((x) => wide.some((b) => b.start >= x.start - 0.01 && b.start < x.end)).every((x) => x.tall), `a spread with a comparison or chart should be a tall one: ${spreads.map((x) => `${x.start}:${x.layout}${x.tall ? " tall" : ""}`).join(" ")}`);
  const [roomy, usual] = [layoutOf("top", false, 1080, 1920, false, undefined, true), layoutOf("top", false, 1080, 1920, false)];
  assert(roomy.area.h > usual.area.h + 0.05, `a tall graphic should get more of the page: ${roomy.area.h} vs ${usual.area.h}`);
  const builds = plan.beats.filter((b) => b.kind === "list" || b.kind === "versus");
  assert(builds.length && builds.every((b) => b.start >= (b.items?.[0]?.at ?? b.start) - 1.01), `a stack or comparison should start at most a second before its first card: ${builds.map((b) => `${b.start} for ${b.items?.[0]?.at}`).join(", ")}`);
  for (const [w, h] of [[1080, 1080], [1920, 1080]]) for (const want of ["top", "bottom", "centre", "right"] as const) {
    const got = layoutOf(want, true, w!, h!, false).layout;
    assert(got === "right" || got === "left", `a ${w}x${h} frame should put the card beside the type, not ${got}`);
  }
  const crops = notebookCrops(asked, MEDIUM_SHOT, []);
  assert(crops.length >= 1 && crops.every((c) => c.x >= 0 && c.y >= 0 && c.x + c.w <= 1080 && c.y + c.h <= 1920 && c.w % 2 === 0 && c.h % 2 === 0 && Math.abs(c.w / c.h - 0.8) < 0.01), `the card's windows should be 4:5, even and inside the frame: ${JSON.stringify(crops)}`);
  // The type follows the caption switch, and isn't built in a translated edit.
  const off = designBeats({ ...asked, captions: { ...asked.captions!, enabled: false } } as EDL, "notebook");
  const translated = designBeats({ ...asked, captions: { ...asked.captions!, language: "es" } } as EDL, "notebook");
  assert(!off.some((b) => b.kind === "say") && !translated.some((b) => b.kind === "say"), "no type with captions off, or translated");
  assert(off.filter((b) => b.kind !== "say").length === plan.beats.filter((b) => b.kind !== "say").length, "captions off keeps every graphic");

  // The card as FFmpeg makes it: blue footage shows in it on the page, and nothing of it while a full page is up.
  const [W, H, fps] = [540, 960, 30];
  const small = { ...asked, width: W, height: H } as EDL;
  const sp = designData(small, "notebook", MEDIUM_SHOT);
  const shot = notebookCards(small, sp.beats, MEDIUM_SHOT, []);
  assert(shot && shot.maxAngle > 0 && shot.maxAngle < 0.08 && shot.away.some((a) => a.out >= 0 && Number.isFinite(a.back)), `the card should tilt a little, and leave for a full page and come back: ${JSON.stringify(shot?.away)}`);
  const label = sp.beats.find((b) => b.kind === "chip" && b.page?.card)!;
  const away = shot!.away.find((a) => a.out >= 0 && Number.isFinite(a.back))!;
  const frames = [(label.start + label.end) / 2, Math.min(away.out + 0.6, (away.out + away.back) / 2)].map((t) => Math.round(t * fps));
  const card = cardGraph("[0:v]", shot!, { width: W, height: H, fps, duration: small.duration, held: `loop=loop=-1:size=1:start=0,settb=1/${fps},setpts=N,fps=${fps}` });
  const graph = [
    ...card.graph,
    `color=c=0xF3EDE2:s=${W}x${H}:r=${fps}:d=${small.duration},format=yuv420p[nb_bg]`,
    `[nb_bg][lk_card]overlay=x=${quote(card.x)}:y=${quote(card.y)}:eval=frame:format=auto:eof_action=pass${card.enable ? `:enable=${quote(card.enable)}` : ""},select=${quote(frames.map((n) => `eq(n,${n})`).join("+"))},scale=${W / 10}:${H / 10},format=gray[nb_out]`,
  ].join(";");
  const raw = execFileSync(config.ffmpeg, ["-v", "error", "-f", "lavfi", "-i", `color=c=0x2050C0:s=${W}x${H}:r=${fps}:d=${small.duration}`, "-filter_complex", graph, "-map", "[nb_out]", "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "gray", "-"], { maxBuffer: 1 << 22 });
  const size = (W / 10) * (H / 10);
  const c = label.page!.card!;
  const at = (f: number) => raw[f * size + Math.round((c.y * H) / 10) * (W / 10) + Math.round((c.x * W) / 10)]!;
  assert(raw.length === 2 * size && at(0) < 150 && at(1) > 200, `the card should show the footage (${at(0)}) and be gone during a full page (${at(1)}), ${raw.length / size} frames`);
  return `${ways.length} ways, every type and variant drawn; ${pages.length} full pages, ${says.length} phrases of type, ${spreads.length} spreads; FFmpeg's card ${at(0)} on the page, ${at(1)} off it`;
});
// Notebook's example edits (one in its style skill, five in notebook-examples) say what each graphic they add draws, and
// which word of the lines left to the type goes in the serif, with its mark. The look must draw exactly that.
await test("skills.notebook-examples", () => {
  type Example = { lines: Array<[number, number, string]>; graphics: Graphic[] };
  const g = (type: Graphic["type"], text: string, start: number, end: number, more: Partial<Graphic> = {}) => ({ type, text, start, end, ...more }) as Graphic;
  const examples: Array<[string, string, Example]> = [
    ["notebook", "## 5.", {
      lines: [
        [0, 2.3, "Three habits fixed my energy for good."], [2.45, 4.6, "I used to need three coffees a day."], [4.75, 7, "Most people blame their sleep."],
        [7.15, 9, "It's not your sleep. It's your mornings."], [9.15, 11.2, "First, light. Ten minutes outside."], [11.35, 13.3, "Second, water before coffee."],
        [13.45, 15.5, "Third, no phone for the first hour."], [15.65, 17.9, "Why does light matter so much?"], [18.05, 21, "Morning light sets your body clock for the whole day."],
        [21.15, 23.8, "My focus time went from two hours to five."], [23.95, 25.9, "Light first. Coffee second."], [26.05, 28.6, "Follow for one habit a day."],
      ],
      graphics: [
        g("hook", "Three habits fixed my energy", 0, 2.3), g("callout", "Most people blame their sleep", 4.9, 7, { variant: "crowd" }),
        g("emphasis", "It's your mornings", 7.2, 9, { variant: "scene" }), g("list", "My mornings", 9.3, 15.5, { items: ["Light", "Water", "No phone"] }),
        g("callout", "Why does light matter so much?", 15.7, 17.9), g("callout", "Light sets your body clock", 18.4, 21),
        g("number", "focus time", 21.3, 23.8, { value: "5 hours", variant: "chart" }), g("cta", "Follow for one habit a day", 26.3, 28.6),
      ],
    }],
    ["notebook-examples", "## 1.", {
      lines: [
        [0, 2.2, "You're paying six dollars for cold brew."], [2.35, 4.3, "You can make it for fifty cents."], [4.45, 5.3, "Here's how."],
        [5.45, 7.4, "Step one, grind your coffee coarse."], [7.55, 9.2, "Step two, add cold water."], [9.35, 11.2, "Four cups to every cup of coffee."],
        [11.35, 13.4, "Step three, wait twelve hours. In the fridge."], [13.55, 15.8, "Why not just pour hot coffee over ice?"], [15.95, 18.2, "Because hot coffee turns bitter as it cools."],
        [18.35, 20.9, "Cold brew stays smooth, and it keeps for a whole week."], [21.05, 23.6, "Save this for your next coffee run."],
      ],
      graphics: [
        g("hook", "Paying six dollars for cold brew", 0, 2.2), g("list", "Cold brew", 2.4, 4.3, { items: ["Café $6", "Home 50¢"], variant: "versus" }),
        g("list", "Three steps", 5, 13.4, { items: ["Grind coarse", "Add cold water", "Wait 12 hours"] }), g("callout", "Why not hot coffee over ice?", 13.6, 15.8),
        g("callout", "Hot coffee turns bitter", 16, 18.2), g("emphasis", "smooth", 18.6, 20.4), g("cta", "Save this for your next coffee run", 21.2, 23.6),
      ],
    }],
    ["notebook-examples", "## 2.", {
      lines: [
        [0, 2.4, "What would you tell a first-time founder?"], [2.55, 4.8, "Talk to customers before you write any code."], [4.95, 7.4, "My first company, I spent a year building in secret."],
        [7.55, 9, "We launched to crickets."], [9.15, 11.8, "Eighty percent of what we built never got used."], [11.95, 14, "So the second time, I did the opposite."],
        [14.15, 16.7, "Fifty customer calls before a single line of code."], [16.85, 19.2, "That company sold for twelve million."], [19.35, 21.4, "The calls are the product."],
        [21.55, 23.4, "Everything else is typing."],
      ],
      graphics: [
        g("callout", "What would you tell a first-time founder?", 0.1, 2.4), g("callout", "Dana Reyes, founder", 2.7, 4.8),
        g("emphasis", "crickets", 7.8, 9), g("number", "never got used", 9.3, 11.8, { value: "80%" }),
        g("list", "First vs second", 12.2, 16.7, { items: ["A year in secret", "50 calls first"], variant: "versus" }), g("number", "sold for", 16.9, 19.2, { value: "$12M", variant: "scene" }),
        g("emphasis", "typing", 21.8, 23.4),
      ],
    }],
    ["notebook-examples", "## 3.", {
      lines: [
        [0, 2.3, "Renting is not throwing money away."], [2.45, 4.6, "Everyone told me to buy at twenty-five."], [4.75, 7.4, "Buying here costs about 2,800 a month."],
        [7.55, 9.8, "Renting the same flat costs 1,900."], [9.95, 12.6, "I invest the 900 difference every month."], [12.75, 15.2, "In five years that grew to 68,000."],
        [15.35, 17.6, "Most friends who bought have less than that saved."], [17.75, 19.9, "So which one actually wins?"], [20.05, 22.6, "It depends on how long you stay."],
        [22.75, 25.2, "Under five years, renting usually wins."], [25.35, 27.9, "Follow for the rest of the math."],
      ],
      graphics: [
        g("hook", "Renting is not throwing money away", 0, 2.3), g("list", "A month here", 4.8, 9.8, { items: ["Buy $2,800", "Rent $1,900"], variant: "versus" }),
        g("number", "invested a month", 10.1, 12.6, { value: "$900" }), g("number", "in five years", 12.9, 15.2, { value: "$68K", variant: "chart" }),
        g("callout", "Which one actually wins?", 17.8, 19.9), g("emphasis", "It depends", 20.1, 22.6, { variant: "scene" }), g("cta", "Follow for the rest of the math", 25.5, 27.9),
      ],
    }],
    ["notebook-examples", "## 4.", {
      lines: [
        [0, 2.2, "This lamp replaced my alarm clock."], [2.35, 4.4, "It's the Lumi. Thirty dollars."], [4.55, 6.8, "Here's how it works."],
        [6.95, 9.2, "You set a time in the app."], [9.35, 11.6, "Half an hour before, it starts to glow."], [11.75, 14, "By your alarm, it's full sunlight."],
        [14.15, 16.6, "Alarm versus lamp? It's not even close."], [16.75, 19.2, "I wake up before it even beeps."], [19.35, 21.2, "It works with any phone."],
        [21.35, 23.6, "Over 10,000 people use it."], [23.75, 26.2, "Link in bio if you hate mornings."],
      ],
      graphics: [
        g("hook", "This lamp replaced my alarm clock", 0, 2.2), g("number", "the Lumi", 2.5, 4.4, { value: "$30" }),
        g("list", "How it works", 6.4, 14, { items: ["Set a time", "Starts to glow", "Full sunlight"] }), g("list", "Alarm vs lamp", 14.2, 16.6, { items: ["Alarm", "Lamp"], variant: "versus" }),
        g("callout", "Works with any phone", 19.4, 21.2), g("callout", "people use it", 21.4, 23.6, { variant: "crowd", value: "10,000" }), g("cta", "Link in bio", 23.9, 26.2),
      ],
    }],
    ["notebook-examples", "## 5.", {
      lines: [
        [0, 2.3, "You check your phone 96 times a day."], [2.45, 4.6, "That's once every ten minutes."], [4.75, 7.2, "In 2015 it was 48."],
        [7.35, 9.6, "It doubled in ten years."], [9.75, 12.2, "One in three adults say they feel addicted."], [12.35, 14.8, "The average day now has 7 hours of screen time."],
        [14.95, 17.4, "So what actually helps?"], [17.55, 20, "Grayscale mode. No phones in the bedroom. App timers."], [20.15, 22.6, "People who tried all three cut it by a third."],
        [22.75, 25.2, "Follow for one tech habit a week."],
      ],
      graphics: [
        g("hook", "96 times a day", 0, 2.3), g("number", "in ten years", 4.9, 9.6, { value: "2x", variant: "chart" }),
        g("callout", "adults feel addicted", 9.8, 12.2, { variant: "crowd", value: "1 in 3" }), g("number", "hours of screen time a day", 12.4, 14.8, { value: "7", variant: "scene" }),
        g("callout", "What actually helps?", 15, 17.4), g("list", "What helps", 17.6, 20, { items: ["Grayscale", "No phone in bed", "App timers"] }),
        g("number", "screen time", 20.2, 22.6, { value: "-33%", variant: "chart" }), g("cta", "Follow for one tech habit a week", 22.9, 25.2),
      ],
    }],
  ];
  const talk = (x: Example, captions = true) => {
    const words = x.lines.flatMap(([a, b, text]) => {
      const said = text.split(" ");
      const step = (b - a) / said.length;
      return said.map((w, i) => ({ text: w, start: a + i * step, end: a + (i + 1) * step - 0.04, assetId: "a1", src: a + i * step }));
    });
    const duration = Math.max(...x.lines.map((l) => l[1])) + 0.3;
    return { ...lookTalk(1080, 1920), duration, words, graphics: x.graphics, captions: { enabled: captions, style: "classic", position: "bottom" } } as EDL;
  };
  // An example's Draws column: a graphic ("label", "page: …"), or the type ("the type: "a lead-in" small and grey,
  // "word" in the serif, underlined", or "word" highlighted: that one stays in the black type); "nothing" rows draw
  // nothing.
  const NAMES: Partial<Record<BeatKind, string>> = { title: "title", big: "word", chip: "label", search: "search bar", number: "counter", chart: "chart", list: "stack", versus: "versus", crowd: "crowd", heading: "page", cta: "end page" };
  const MARK: Record<string, string> = { underlined: "underline", circled: "circle", highlighted: "highlight" };
  const bareWord = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
  // Its Add column, as the graphic it gives the look ('list "Do this", items ["A", "B"], with variant versus, 2.4–4.3').
  const addOf = (cell: string) => {
    const type = /^\w+/.exec(cell)?.[0] ?? "";
    const times = /(\d+(?:\.\d+)?)–(\d+(?:\.\d+)?)\s*$/.exec(cell);
    const items = (/items \[([^\]]*)\]/.exec(cell)?.[1]?.match(/"[^"]*"/g) ?? []).map((q) => q.slice(1, -1));
    const text = /\btext "([^"]*)"/.exec(cell)?.[1] ?? /^\w+ "([^"]*)"/.exec(cell)?.[1] ?? "";
    return JSON.stringify([type, text, items, /with variant (\w+)/.exec(cell)?.[1] ?? "", /\bvalue "([^"]*)"/.exec(cell)?.[1] ?? "", Number(times?.[1]), Number(times?.[2])]);
  };
  const given = (x: Graphic) => JSON.stringify([x.type, x.text ?? "", x.items ?? [], x.variant ?? "", x.value ?? "", x.start, x.end]);
  const wrong: string[] = [];
  let drawings = 0;
  let typed = 0;
  let quoted = 0;
  for (const [skill, head, x] of examples) {
    const talked = talk(x);
    const beats = designBeats(talked, "notebook");
    const shown = beats.filter((b) => b.kind !== "say");
    const drawn = shown.map((b) => NAMES[b.kind] ?? `? ${b.kind}`);
    const part = skillBodyForCheck(skill).split(/\n(?=## )/).find((p) => p.startsWith(head)) ?? "";
    const said: string[] = [];
    const added: string[] = [];
    for (const l of part.split("\n")) {
      const cells = l.split("|").map((c) => c.trim());
      const span = cells.length >= 6 ? /^(\d+(?:\.\d+)?)–(\d+(?:\.\d+)?)$/.exec(cells[1]!) : null;
      if (!span) continue;
      if (cells[3] !== "nothing") added.push(addOf(cells[3]!));
      if (cells[4]!.startsWith("nothing")) continue;
      if (cells[4]!.startsWith("the type")) {
        // Each phrase built in that row, as the look sets it: its grey lead-in, its key word in the serif, the mark on it.
        const [a, e] = [Number(span[1]), Number(span[2])];
        const here = beats.filter((b) => b.kind === "say" && b.start >= a - 0.4 && b.start < e);
        const phrases = [...cells[4]!.matchAll(/(?:"([^"]+)" small and grey, )?"([^"]+)" (?:in the serif(?:, (underlined|circled))?|(highlighted))/g)].map(([, lead, key, mark, hl]) => [lead, key, mark ?? hl] as const);
        const keys = here.map((b) => `"${b.items?.find((i) => i.key)?.text ?? ""}" ${b.value}${b.kicker ? ` after "${b.kicker}"` : ""}`).join(", ");
        if (phrases.length !== here.length) wrong.push(`${skill} ${head} ${cells[1]}: the look builds ${here.length} phrases there (${keys}); the example says ${phrases.length}`);
        for (const [lead, key, mark] of phrases) {
          const hit = here.find((b) => (b.items ?? []).some((i) => i.key && bareWord(i.text) === bareWord(key!)));
          typed++;
          if (!hit) wrong.push(`${skill} ${head} ${cells[1]}: no phrase of type with "${key}" in the serif (${keys})`);
          else if (hit.value !== (mark ? MARK[mark] : "plain") || (hit.kicker ?? "") !== (lead ?? "")) wrong.push(`${skill} ${head} ${cells[1]}: the look marks "${key}" ${hit.value} with lead-in "${hit.kicker ?? ""}"; the example says ${mark ?? "plain"} with "${lead ?? ""}"`);
        }
        continue;
      }
      const m = /^(title|word|label|search bar|counter|chart|stack|versus|crowd|page|end page)\s*(?=$|:)/.exec(cells[4]!);
      said.push(m ? m[1]! : `? ${cells[4]}`);
      // What the row quotes is what the look does: the word a title circles, the type's highlighted word under a label,
      // the words a stack's or comparison's cards land on (within a quarter second), else words the graphic shows.
      const b = shown[said.length - 1];
      if (!m || !b || b.kind === "say" || NAMES[b.kind] !== m[1]) continue;
      for (const [, q] of cells[4]!.matchAll(/"([^"]+)"/g)) {
        quoted++;
        const at = `${skill} ${head} ${cells[1]}: "${q}"`;
        if (m[1] === "title") {
          const key = b.items?.find((i) => i.key)?.text ?? "";
          if (bareWord(key) !== bareWord(q!)) wrong.push(`${at}: the title circles "${key}"`);
        } else if (m[1] === "label") {
          const under = beats.filter((s) => s.kind === "say" && s.start < b.end && s.end > b.start);
          if (!under.some((s) => s.value === "highlight" && (s.items ?? []).some((i) => i.key && bareWord(i.text) === bareWord(q!)))) wrong.push(`${at}: the type under the label marks ${under.map((s) => `"${s.items?.find((i) => i.key)?.text}" ${s.value}`).join(", ") || "nothing"}`);
        } else if (m[1] === "stack" || m[1] === "versus") {
          const when = (talked.words ?? []).filter((w) => bareWord(w.text) === bareWord(q!) && w.start >= b.start - 1 && w.start < b.end).map((w) => w.start);
          if (!(b.items ?? []).some((i) => when.some((t) => i.at >= t - 0.01 && i.at - t < 0.25))) wrong.push(`${at}: no card lands on it (${(b.items ?? []).map((i) => `${i.text} at ${i.at.toFixed(2)}`).join(", ")})`);
        } else {
          const shows = [b.text, b.value, b.kicker, b.tail, ...(b.items ?? []).map((i) => i.text)].filter(Boolean).join(" ").toLowerCase();
          if (!shows.includes(q!.toLowerCase())) wrong.push(`${at}: the ${m[1]} shows "${shows}"`);
        }
      }
    }
    drawings += said.length;
    if (said.length < 6 || drawn.join(" | ") !== said.join(" | ")) wrong.push(`${skill} ${head} the look draws ${drawn.join(" | ")}; the example says ${said.join(" | ")}`);
    const gave = x.graphics.map(given);
    const i = gave.findIndex((y, j) => added[j] !== y);
    if (i >= 0 || added.length !== gave.length) wrong.push(`${skill} ${head}: its Add column ${added[i] ?? `has ${added.length} graphics`}, the test gives the look ${gave[i] ?? `${gave.length}`}`);
  }
  assert(!wrong.length, wrong.join("\n"));
  const says = designBeats(talk(examples[0]![2]), "notebook").filter((b) => b.kind === "say").length;
  const off = designBeats(talk(examples[0]![2], false), "notebook").filter((b) => b.kind === "say").length;
  assert(says >= 3 && off === 0, `type with captions on: ${says}, off: ${off}`);
  return `${examples.length} examples, ${drawings} drawings and ${typed} lines of type as the look draws them (${quoted} quoted details right, every Add as tested); ${says} phrases of type, none with captions off`;
});
await test("looks.gilded", () => lookCheck("gilded"));
// What Gilded draws for each graphic type and variant (its style skill says the same), and its full-screen beats (scenes
// and page fly-overs): never in the first 1.5 s, nothing behind the person or in its captions under them, each on a
// still backdrop; the dusk over its words drawn once for the edit.
await test("looks.gilded-ways", () => {
  const g = (type: Graphic["type"], variant?: Graphic["variant"], more: Partial<Graphic> = {}): Graphic => ({ type, start: 3, end: 5, text: "Wake up at 6", ...(variant ? { variant } : {}), ...more }) as Graphic;
  const ways: Array<[string, Graphic, GildedWay | null]> = [
    ["a hook", g("hook"), "word"],
    ["an emphasis", g("emphasis", undefined, { text: "energy" }), "word"],
    ["a number (its figure counts up on a dial)", g("number", undefined, { text: "into savings", value: "20%" }), "word"],
    ["a callout", g("callout"), "chip"],
    ["a list of three", g("list", undefined, { text: "Do this", items: ["Light", "Water", "Walk"] }), "cards"],
    ["a list of one", g("list", undefined, { text: "Start small", items: ["Write one line"] }), "chip"],
    ["a cta", g("cta", undefined, { text: "Save this video" }), "scene"],
    ["a progress bar", g("progress", "scene"), null],
    ["an emphasis asked for as a scene", g("emphasis", "scene"), "scene"],
    ["a hook asked for as a page", g("hook", "page", { text: "The app I use every day" }), "page"],
    ["a callout asked for as a phone (Velvet's)", g("callout", "phone"), "page"],
    ["a number asked for as a chart", g("number", "chart", { text: "into savings", value: "20%" }), "chart"],
    ["a callout asked for as a crowd", g("callout", "crowd", { text: "Most people do this" }), "crowd"],
    ["a callout asked for as steps", g("callout", "steps", { text: "Write one sentence, do one push up, start" }), "cards"],
    ["a list asked for as an orb (Velvet's)", g("list", "orb", { items: ["Light", "Water"] }), "cards"],
    ["steps with one thing in them", g("callout", "steps", { text: "Lesson learned" }), "chip"],
    ["a chart with no number", g("emphasis", "chart", { text: "pizza" }), "word"],
  ];
  const wrong = ways.filter(([, x, want]) => gildedWay(x) !== want);
  assert(!wrong.length, wrong.map(([what, x, want]) => `${what} should draw as ${want}, not ${gildedWay(x)}`).join("; "));
  for (const t of GRAPHIC_TYPES) for (const v of [undefined, ...GRAPHIC_VARIANTS]) {
    const way = gildedWay(g(t, v, { value: "20%", items: ["Light", "Water"] }));
    assert(t === "progress" ? way === null : way !== null, `${t}${v ? `/${v}` : ""} draws ${way}`);
  }

  const talk = lookTalk(1080, 1920);
  const asked: EDL = {
    ...talk,
    graphics: [
      { type: "hook", start: 0, end: 2.4, text: "3 things I wish I knew", variant: "scene" },
      { type: "number", start: 4, end: 6, text: "minutes a day", value: "10", variant: "chart" },
      { type: "callout", start: 6.6, end: 9.5, text: "The app I use", variant: "page", items: ["Plan the day", "Track sleep"] },
      { type: "emphasis", start: 10.5, end: 12.5, text: "Sleep early", variant: "scene" },
      { type: "list", start: 13, end: 16, text: "Do this", items: ["Light", "Water", "Walk"] },
      { type: "cta", start: 17, end: 19.5, text: "Follow for part two" },
    ] as Graphic[],
  };
  const plan = designData(asked, "gilded", MEDIUM_SHOT);
  const full = plan.beats.filter((b) => b.kind === "scene" || b.kind === "page");
  assert(full.length === 4 && full.every((b) => b.start >= SCENE_FROM - 1e-9), `four full-screen beats, none before ${SCENE_FROM} s: ${full.map((b) => `${b.kind} "${b.text}" at ${b.start}`).join(", ")}`);
  assert(full[0]!.start === SCENE_FROM, `the hook's scene should wait until ${SCENE_FROM} s (at ${full[0]!.start})`);
  const page = full.find((b) => b.kind === "page");
  assert(page && page.items?.length === 2 && page.items.every((it) => it.at >= page.start && it.at < page.end), `the page should list its two rows as they're said: ${JSON.stringify(page?.items)}`);
  const kinds = new Set(plan.beats.map((b) => b.kind));
  assert(["chart", "list", "say", "big", "page", "scene"].every((k) => kinds.has(k as BeatKind)), `made ${[...kinds].join(", ")}`);
  const under = plan.beats.filter((b) => (b.kind === "big" || b.kind === "say") && full.some((sc) => b.start < sc.end + BEAT_TAIL - 1e-6 && b.end > sc.start + 1e-6));
  assert(!under.length, `under a full-screen beat: ${under.map((b) => `${b.kind} "${b.text}" ${b.start}-${b.end}`).join(", ")}`);
  const translated = designData({ ...asked, captions: { ...asked.captions, language: "es" } }, "gilded", MEDIUM_SHOT);
  assert(!translated.beats.some((b) => b.kind === "say"), "Gilded should leave a translation's captions to the caption track");
  // The closing word rains confetti when nothing else closes the edit; the end card does it itself.
  const closing = designBeats({ ...talk, graphics: [] }, "gilded").filter((b) => b.kind === "big");
  assert(closing[closing.length - 1]?.icon === "sparkles" && !plan.beats.some((b) => b.kind === "big" && b.icon), "the closing word (and only it) should rain confetti, and none under an end card");
  const { drawings } = lookDrawings(designData({ ...asked, width: 540, height: 960 }, "gilded", MEDIUM_SHOT), "gilded", { width: 540, height: 960, fps: 10 });
  const backdrops = drawings.filter((d) => d.name.startsWith("look-backdrop-"));
  assert(backdrops.length >= 1 && backdrops.length <= 2 && backdrops.every((d) => d.ext === "png" && d.job.still), `${backdrops.length} backdrops`);
  assert(drawings.filter((d) => d.name.startsWith("look-shade-")).length === 1, "the dusk over the words should be one drawing for the edit");
  return `${ways.length} ways right; ${full.length} full-screen beats from ${full[0]!.start} s with nothing under them; ${backdrops.length} still backdrop${backdrops.length === 1 ? "" : "s"}`;
});
await test("looks.velvet", () => lookCheck("velvet"));
// What Velvet draws for each graphic type and variant (its style skill says the same); its opening phone card and closing
// heavy word when the edit marks none; its full-screen beats (scenes, trend lines, the orb): never in the first 1.5 s,
// nothing behind the person or in its captions under them, each on a still backdrop; its studio a still per colour.
await test("looks.velvet-ways", () => {
  const g = (type: Graphic["type"], variant?: Graphic["variant"], more: Partial<Graphic> = {}): Graphic => ({ type, start: 3, end: 5, text: "Wake up at 6", ...(variant ? { variant } : {}), ...more }) as Graphic;
  const ways: Array<[string, Graphic, VelvetWay | null]> = [
    ["a hook", g("hook"), "phone"],
    ["an emphasis", g("emphasis", undefined, { text: "startup" }), "word"],
    ["a callout", g("callout"), "chip"],
    ["a number", g("number", undefined, { text: "into savings", value: "20%" }), "chip"],
    ["a list of three", g("list", undefined, { text: "Do this", items: ["Light", "Water", "Walk"] }), "orb"],
    ["a list of one", g("list", undefined, { text: "Start small", items: ["Write one line"] }), "chip"],
    ["a cta", g("cta", undefined, { text: "Save this video" }), "scene"],
    ["a progress bar", g("progress", "scene"), null],
    ["an emphasis asked for as a scene", g("emphasis", "scene"), "scene"],
    ["a callout asked for as a phone", g("callout", "phone"), "phone"],
    ["a hook asked for as a page (Gilded's)", g("hook", "page"), "phone"],
    ["a number asked for as a chart", g("number", "chart", { text: "views", value: "-40%" }), "trend"],
    ["a callout asked for as a crowd", g("callout", "crowd", { text: "Most people do this" }), "crowd"],
    ["a callout asked for as an orb", g("callout", "orb", { text: "Write one sentence, do one push up, start" }), "orb"],
    ["a list asked for as steps (Chrome's)", g("list", "steps", { items: ["Light", "Water"] }), "orb"],
    ["an orb with one thing in it", g("callout", "orb", { text: "Lesson learned" }), "chip"],
    ["a chart with no number", g("emphasis", "chart", { text: "pizza" }), "word"],
  ];
  const wrong = ways.filter(([, x, want]) => velvetWay(x) !== want);
  assert(!wrong.length, wrong.map(([what, x, want]) => `${what} should draw as ${want}, not ${velvetWay(x)}`).join("; "));
  for (const t of GRAPHIC_TYPES) for (const v of [undefined, ...GRAPHIC_VARIANTS]) {
    const way = velvetWay(g(t, v, { value: "20%", items: ["Light", "Water"] }));
    assert(t === "progress" ? way === null : way !== null, `${t}${v ? `/${v}` : ""} draws ${way}`);
  }

  const talk = lookTalk(1080, 1920);
  // With nothing marked: the opening line on the phone card, a heavy word where nothing is behind the head for 8 s, and
  // one on the last line to close.
  const bare = designBeats({ ...talk, graphics: [] }, "velvet").filter((b) => b.z === "behind");
  assert(bare[0]?.kind === "phone" && bare[0].start < 0.5 && bare.slice(1).every((b) => b.kind === "big") && bare.length >= 3, `behind the head with nothing marked: ${bare.map((b) => `${b.kind} "${b.text}" at ${b.start.toFixed(1)}`).join(", ")}`);
  assert(bare[bare.length - 1]!.end >= talk.duration - 1, "the last line should get a heavy word to close");
  const asked: EDL = {
    ...talk,
    graphics: [
      { type: "hook", start: 0, end: 2.4, text: "3 things I wish I knew" },
      { type: "number", start: 4, end: 6.5, text: "views", value: "-40%", variant: "chart" },
      { type: "callout", start: 7, end: 9.5, text: "Most people do this", variant: "crowd" },
      { type: "emphasis", start: 10.5, end: 12.5, text: "Sleep early", variant: "scene" },
      { type: "list", start: 13, end: 16.5, text: "Do this", items: ["Light", "Water", "Walk"] },
      { type: "cta", start: 17, end: 19.5, text: "Follow for part two" },
    ] as Graphic[],
  };
  const plan = designData(asked, "velvet", MEDIUM_SHOT);
  const full = plan.beats.filter((b) => b.kind === "scene" || b.kind === "trend" || b.kind === "orb");
  assert(full.length === 4 && full.every((b) => b.start >= SCENE_FROM - 1e-9), `four full-screen beats, none before ${SCENE_FROM} s: ${full.map((b) => `${b.kind} "${b.text}" at ${b.start}`).join(", ")}`);
  const trend = full.find((b) => b.kind === "trend");
  assert(trend?.icon === "drop" && trend.value === "-40%", `a fall should draw a falling line: ${JSON.stringify(trend)}`);
  const kinds = new Set(plan.beats.map((b) => b.kind));
  assert(["phone", "trend", "crowd", "orb", "scene", "say"].every((k) => kinds.has(k as BeatKind)), `made ${[...kinds].join(", ")}`);
  const under = plan.beats.filter((b) => (b.z === "behind" || b.kind === "say") && full.some((sc) => b.start < sc.end + BEAT_TAIL - 1e-6 && b.end > sc.start + 1e-6));
  assert(!under.length, `under a full-screen beat: ${under.map((b) => `${b.kind} "${b.text}" ${b.start}-${b.end}`).join(", ")}`);
  const translated = designData({ ...asked, captions: { ...asked.captions, language: "es" } }, "velvet", MEDIUM_SHOT);
  assert(!translated.beats.some((b) => b.kind === "say"), "Velvet should leave a translation's captions to the caption track");
  const { drawings } = lookDrawings(designData({ ...asked, width: 540, height: 960 }, "velvet", MEDIUM_SHOT), "velvet", { width: 540, height: 960, fps: 10 });
  const backdrops = drawings.filter((d) => d.name.startsWith("look-backdrop-"));
  const sets = drawings.filter((d) => d.name.startsWith("look-set-"));
  assert(backdrops.length >= 1 && backdrops.length <= 2 && backdrops.every((d) => d.ext === "png" && d.job.still), `${backdrops.length} backdrops`);
  assert(sets.length >= 1 && sets.length <= 2 && sets.every((d) => d.ext === "png" && d.job.still), `${sets.length} studio stills`);
  return `${ways.length} ways right; ${full.length} full-screen beats from ${full[0]!.start} s with nothing under them; ${backdrops.length} still backdrops, ${sets.length} studio stills`;
});

// Gilded's and Velvet's worked examples (the style skill's edit and the examples skill's five): each one's Draws column
// is what the look really draws for those graphics on those words, in order ("nothing" rows draw nothing), and the
// look's captions follow the caption switch.
type LookExample = { lines: Array<[number, number, string]>; graphics: Graphic[]; captions?: boolean };
function lookExamples(look: "gilded" | "velvet", examples: Array<[string, string, LookExample]>, name: (b: Beat) => string, said: RegExp): string {
  const talk = (x: LookExample, captions = x.captions ?? true) => {
    const words = x.lines.flatMap(([a, b, text]) => {
      const w = text.split(" ");
      const step = (b - a) / w.length;
      return w.map((t, i) => ({ text: t, start: a + i * step, end: a + (i + 1) * step - 0.04, assetId: "a1", src: a + i * step }));
    });
    const duration = Math.max(...x.lines.map((l) => l[1])) + 0.3;
    return { ...lookTalk(1080, 1920), duration, words, graphics: x.graphics, captions: { enabled: captions, style: "classic", position: "bottom" } } as EDL;
  };
  const wrong: string[] = [];
  let drawings = 0;
  for (const [skill, head, x] of examples) {
    const drawn = designBeats(talk(x), look).filter((b) => b.kind !== "say").map(name);
    const part = skillBodyForCheck(skill).split(/\n(?=## )/).find((p) => p.startsWith(head)) ?? "";
    const says = part.split("\n").flatMap((l) => {
      const cells = l.split("|").map((c) => c.trim());
      if (cells.length < 6 || !/^\d+(?:\.\d+)?–\d+(?:\.\d+)?$/.test(cells[1]!) || cells[4]!.startsWith("nothing")) return [];
      const m = said.exec(cells[4]!);
      return [m ? m[1]! : `? ${cells[4]}`];
    });
    drawings += says.length;
    if (says.length < 6 || drawn.join(" | ") !== says.join(" | ")) wrong.push(`${skill} ${head} the look draws ${drawn.join(" | ")}; the example says ${says.join(" | ")}`);
  }
  assert(!wrong.length, wrong.join("\n"));
  const on = designBeats(talk(examples[0]![2]), look).filter((b) => b.kind === "say").length;
  const off = designBeats(talk(examples[0]![2], false), look).filter((b) => b.kind === "say").length;
  assert(on > 10 && off === 0, `captions on: ${on}, off: ${off}`);
  return `${examples.length} examples, ${drawings} drawings as the look draws them; ${on} captions, none with captions off`;
}

await test("skills.gilded-examples", () => {
  const g = (type: Graphic["type"], text: string, start: number, end: number, more: Partial<Graphic> = {}) => ({ type, text, start, end, ...more }) as Graphic;
  const examples: Array<[string, string, LookExample]> = [
    ["gilded", "## 5.", {
      lines: [
        [0, 2.3, "I run a seven figure business from one app."], [2.45, 4.6, "No team. No office. Just this."], [4.75, 7.3, "Every morning it plans my day in ten minutes."],
        [7.45, 10.2, "It tracks my sales, my content and my sleep."], [10.35, 12.8, "Most founders juggle six tools for this."], [12.95, 15.6, "I cut it down to one. Here's how."],
        [15.75, 18.9, "First, one inbox. Then one calendar. Then one dashboard."], [19.05, 21.8, "My revenue went up forty percent in a year."], [21.95, 24.6, "Simple beats busy. Every single time."],
        [24.75, 28, "Comment app and I'll send you my setup."],
      ],
      graphics: [
        g("hook", "7 figures", 0, 2.3), g("number", "minutes a morning", 4.9, 7.3, { value: "10" }), g("callout", "One app runs it all", 7.45, 10.2, { variant: "page", items: ["Sales", "Content", "Sleep"] }),
        g("callout", "Most founders", 10.4, 12.8, { variant: "crowd" }), g("emphasis", "Down to one", 12.95, 15.2, { variant: "scene" }),
        g("list", "The setup", 15.8, 18.9, { items: ["One inbox", "One calendar", "One dashboard"] }), g("number", "revenue in a year", 19.1, 21.8, { value: "40%", variant: "chart" }),
        g("emphasis", "simple", 22, 23.6), g("cta", "Comment app for my setup", 25.2, 28),
      ],
    }],
    ["gilded-examples", "## 1.", {
      lines: [
        [0, 2.3, "I read thirty books last year."], [2.45, 4.2, "And I'm a slow reader."], [4.35, 6.9, "Most people quit a book on page forty."],
        [7.05, 9.3, "Here's my system. Twenty pages before coffee."], [9.45, 11.4, "Audio on every walk."], [11.55, 14.2, "And one rule. Quit bad books fast."],
        [14.35, 17.3, "That's six hundred pages a month without trying."], [17.45, 19.6, "Do the math. It's thirty books."], [19.75, 22.5, "Follow for one system a week."],
      ],
      graphics: [
        g("hook", "30 books", 0, 2.3), g("callout", "Most people quit on page 40", 4.5, 6.9, { variant: "crowd" }),
        g("list", "My system", 7.2, 14.2, { items: ["20 pages before coffee", "Audio on walks", "Quit bad books fast"] }),
        g("number", "pages a month", 14.5, 16.9, { value: "600", variant: "scene" }), g("number", "books", 17.5, 19.6, { value: "30" }), g("cta", "Follow for weekly systems", 20.1, 22.5),
      ],
    }],
    ["gilded-examples", "## 2.", {
      lines: [
        [0, 2.1, "I got fired on a Monday."], [2.25, 4.3, "Twenty minutes. One meeting. Done."], [4.45, 6.4, "I cried in the car."],
        [6.55, 9.2, "That night I wrote down every skill I had."], [9.35, 11.4, "People pay for one of them."], [11.55, 13.6, "By Friday I had my first client."],
        [13.75, 15.5, "Five hundred dollars."], [15.65, 18.6, "A year later I have eleven clients."], [18.75, 21.4, "And I make double my old salary."],
        [21.55, 24.4, "Getting fired was the best thing that happened to me."], [24.55, 27.2, "Follow if you're starting over."],
      ],
      graphics: [
        g("hook", "Fired", 0, 2.1), g("number", "minutes, one meeting", 2.3, 4.3, { value: "20" }), g("emphasis", "cried", 4.5, 6.4), g("emphasis", "every skill", 6.7, 9.2),
        g("number", "first client, by Friday", 13.6, 15.5, { value: "$500", variant: "scene" }), g("callout", "clients", 15.8, 18.6, { variant: "crowd", value: "11" }),
        g("number", "my old salary", 18.8, 21.4, { value: "2x", variant: "chart" }), g("emphasis", "best thing", 21.7, 24.2), g("cta", "Follow if you're starting over", 24.7, 27.2),
      ],
    }],
    ["gilded-examples", "## 3.", {
      lines: [
        [0, 2.2, "Stop waking up at five a.m."], [2.35, 4.2, "I did it for a whole year."], [4.35, 6.6, "I was exhausted by two p.m. every day."],
        [6.75, 8.8, "My output dropped thirty percent."], [8.95, 11.2, "So I moved my alarm to seven thirty."], [11.35, 13.2, "I sleep eight hours now."],
        [13.35, 15.8, "And my best work happens at night."], [15.95, 18.3, "Your peak hours are yours."], [18.45, 19.9, "Find them."],
        [20.05, 22.8, "Comment your best hour below."],
      ],
      graphics: [
        g("hook", "5 AM", 0, 2.2), g("number", "my output", 6.8, 8.8, { value: "-30%", variant: "chart" }), g("emphasis", "seven thirty", 9, 11.2),
        g("number", "hours of sleep", 11.4, 13.2, { value: "8" }), g("emphasis", "Best work at night", 13.4, 15.8, { variant: "scene" }), g("emphasis", "find them", 18.5, 19.9),
        g("cta", "Comment your best hour", 20.2, 22.8),
      ],
    }],
    ["gilded-examples", "## 4.", {
      captions: false,
      lines: [
        [0, 2.4, "I built an app that plans your week."], [2.55, 4.2, "In sixty seconds."], [4.35, 6.6, "You type everything you need to do."],
        [6.75, 8.4, "It finds the time."], [8.55, 11.2, "And it moves things when your day changes."], [11.35, 14, "Over three thousand people use it every morning."],
        [14.15, 15.9, "It's free to start."], [16.05, 18.6, "Link in bio. Try it tonight."],
      ],
      graphics: [
        g("hook", "Your week", 0, 2.4), g("number", "seconds", 2.6, 4.2, { value: "60" }), g("callout", "Type it. Done", 4.4, 8.4, { variant: "page", items: ["Type your tasks", "It finds the time"] }), g("emphasis", "moves things", 8.6, 11.2),
        g("callout", "people every morning", 11.4, 14, { variant: "crowd", value: "3,000" }), g("callout", "Free to start", 14.2, 15.9), g("cta", "Link in bio", 16.2, 18.6),
      ],
    }],
    ["gilded-examples", "## 5.", {
      lines: [
        [0, 2.6, "You check your phone a hundred forty-four times a day."], [2.75, 5, "That's once every six minutes you're awake."], [5.15, 7.8, "Over a year, that's thirty-six days on your phone."],
        [7.95, 10.2, "For Gen Z it's nine hours a day."], [10.35, 12.6, "And it goes up every single year."], [12.75, 15, "The fix isn't deleting your apps."],
        [15.15, 17.4, "Turn your screen to grayscale."], [17.55, 20.2, "Screen time drops by a third."], [20.35, 22.8, "Try it for one week and follow for more."],
      ],
      graphics: [
        g("number", "times a day", 0, 2.6, { value: "144" }), g("callout", "Once every 6 minutes", 2.9, 5), g("number", "days a year on your phone", 5.3, 7.8, { value: "36", variant: "scene" }),
        g("number", "a day for Gen Z", 8.1, 10.2, { value: "9 hours" }), g("emphasis", "every year", 10.5, 12.6), g("callout", "Grayscale", 15.3, 17.4),
        g("number", "screen time", 17.6, 20.2, { value: "-33%", variant: "chart" }), g("cta", "Try grayscale for a week", 20.5, 22.8),
      ],
    }],
  ];
  return lookExamples("gilded", examples, (b) => (b.kind === "big" ? `cream word ${b.text}` : b.kind === "list" ? "cards" : b.kind), /^(cream word [^:]+?|chip|scene|page|crowd|cards|chart)\s*(?=$|:)/);
});

await test("skills.velvet-examples", () => {
  const g = (type: Graphic["type"], text: string, start: number, end: number, more: Partial<Graphic> = {}) => ({ type, text, start, end, ...more }) as Graphic;
  const examples: Array<[string, string, LookExample]> = [
    ["velvet", "## 5.", {
      lines: [
        [0, 2.6, "Your first thousand customers won't come from ads."], [2.75, 5.2, "Last year I spent four thousand dollars on ads."], [5.35, 7.4, "And my sales dropped thirty percent."],
        [7.55, 9.6, "So I stopped paying for reach."], [9.75, 11.8, "I built a reputation instead."], [11.95, 13.0, "Three things did it."],
        [13.15, 14.4, "Answer every comment."], [14.55, 15.8, "Post a tutorial daily."], [15.95, 17.2, "Ask buyers for referrals."],
        [17.35, 20.0, "In ninety days I had a thousand customers."], [20.15, 22.7, "Ads didn't build my business. Trust did."], [22.85, 25.1, "Follow for the full playbook."],
      ],
      graphics: [
        g("hook", "First 1,000 customers", 0, 2.6), g("number", "on ads", 2.9, 5.2, { value: "$4,000" }), g("number", "sales", 5.5, 7.4, { value: "-30%", variant: "chart" }),
        g("list", "Three things", 12, 17.2, { items: ["Answer comments", "Post tutorials", "Ask for referrals"] }),
        g("callout", "customers in 90 days", 17.5, 20, { variant: "crowd", value: "1,000" }), g("emphasis", "trust did", 21.6, 22.8), g("cta", "Follow for the full playbook", 23, 25.1),
      ],
    }],
    ["velvet-examples", "## 1.", {
      lines: [
        [0, 2.2, "Stop charging by the hour."], [2.35, 4.5, "Clients don't pay for your time."], [4.65, 6.3, "They pay for the result."],
        [6.45, 8.4, "Here's how I price now."], [8.55, 10.2, "Find the value of the result."], [10.35, 11.9, "Charge ten percent of it."],
        [12.05, 13.6, "Offer three packages."], [13.75, 17, "My average project went from eight hundred to three thousand dollars."], [17.15, 18.4, "Same work."],
        [18.55, 21, "Save this for your next quote."],
      ],
      graphics: [
        g("hook", "Stop pricing hourly", 0, 2.2), g("emphasis", "the result", 4.7, 6.3), g("list", "How I price", 8.4, 13.6, { items: ["Find the value", "Charge 10%", "Offer 3 packages"] }),
        g("number", "average project", 14, 17, { value: "$3,000" }), g("emphasis", "same work", 17.2, 18.4), g("cta", "Save this for your next quote", 18.7, 21),
      ],
    }],
    ["velvet-examples", "## 2.", {
      lines: [
        [0, 2.5, "Two years ago I had zero dollars."], [2.65, 4.6, "I was working nights at a warehouse."], [4.75, 7, "I started a print shop on my lunch breaks."],
        [7.15, 9.2, "The first month I made forty dollars."], [9.35, 11.4, "Then one product took off."], [11.55, 14.6, "Twelve months later I made ten thousand in a month."],
        [14.75, 17.4, "My boss still thinks I'm on my phone."], [17.55, 20, "Follow for the full story."],
      ],
      graphics: [
        g("hook", "Zero dollars", 0, 2.5), g("callout", "Night shifts at a warehouse", 2.8, 4.6), g("emphasis", "print shop", 4.9, 7), g("number", "first month", 7.3, 9.2, { value: "$40" }), g("emphasis", "took off", 9.6, 11.4),
        g("number", "in a month", 11.6, 14.6, { value: "$10K", variant: "chart" }), g("emphasis", "phone", 15.2, 17.4), g("cta", "Follow for the full story", 17.7, 20),
      ],
    }],
    ["velvet-examples", "## 3.", {
      lines: [
        [0, 2.4, "Don't quit your job to start a business."], [2.55, 4.4, "Everyone online says go all in."], [4.55, 6.8, "Nine out of ten new businesses fail."],
        [6.95, 8.9, "Your salary is your first investor."], [9.05, 10.6, "Build at night."], [10.75, 13.6, "Quit when the side income matches your pay."],
        [13.75, 15.9, "I did it in eighteen months."], [16.05, 18.2, "And I never panicked about rent."], [18.35, 20.6, "Keep the job. Build the business."],
      ],
      graphics: [
        g("hook", "Don't quit your job", 0, 2.4), g("callout", "Everyone says go all in", 2.6, 4.4, { variant: "crowd" }), g("callout", "9 in 10 businesses fail", 4.6, 6.8, { variant: "scene" }),
        g("emphasis", "investor", 7.1, 8.9), g("callout", "Build at night", 9.1, 10.6), g("number", "months", 13.8, 15.9, { value: "18" }), g("emphasis", "Build the business", 18.4, 20.6),
      ],
    }],
    ["velvet-examples", "## 4.", {
      captions: false,
      lines: [
        [0, 2.4, "I made a budget template that does the math."], [2.55, 4.3, "You paste your bank export."], [4.45, 6.1, "It sorts every purchase."],
        [6.25, 8.4, "Then it shows where your money leaks."], [8.55, 10.8, "Two thousand people use it every month."], [10.95, 12.6, "It's twelve dollars, one time."],
        [12.75, 15, "Link in bio. Grab it today."],
      ],
      graphics: [
        g("hook", "Budget template", 0, 2.4), g("callout", "Paste your bank export", 2.6, 4.3), g("list", "Does the math", 4.45, 8.4, { items: ["Sorts every purchase", "Shows the leaks"] }),
        g("callout", "people use it", 8.6, 10.8, { variant: "crowd", value: "2,000" }), g("number", "one time", 11, 12.6, { value: "$12" }), g("cta", "Link in bio", 12.9, 15),
      ],
    }],
    ["velvet-examples", "## 5.", {
      lines: [
        [0, 2.3, "Your reach on Instagram dropped."], [2.45, 3.6, "It's not you."], [3.75, 7, "Organic reach fell from twelve percent to two percent."],
        [7.15, 9.1, "In just five years."], [9.25, 11.2, "Meanwhile ad prices doubled."], [11.35, 13.8, "One in four brands has already left."],
        [13.95, 17.5, "What still works? Email, community and search."], [17.65, 20.2, "Email still gets a forty percent open rate."], [20.35, 22.2, "Own your audience."],
      ],
      graphics: [
        g("hook", "Your reach dropped", 0, 2.3), g("emphasis", "not you", 2.5, 3.6), g("number", "organic reach", 3.8, 7, { value: "2%", variant: "chart" }),
        g("number", "ad prices", 9.3, 11.2, { value: "2x" }), g("callout", "brands already left", 11.4, 13.8, { variant: "crowd", value: "1 in 4" }),
        g("list", "What still works", 13.95, 17.5, { items: ["Email", "Community", "Search"] }), g("number", "email open rate", 18.4, 20.2, { value: "40%" }),
      ],
    }],
  ];
  return lookExamples("velvet", examples, (b) => (b.kind === "big" ? `heavy word ${b.text}` : b.kind), /^(heavy word [^:]+?|phone|chip|scene|trend|orb|crowd)\s*(?=$|:)/);
});

// Pulse and Glass (engine/looks/pulse.ts, glass.ts and their pages): what each makes of a talk and draws in Chrome;
// what each draws for every graphic type and variant (their style skills say the same); and their example edits,
// whose Draws columns must be what the look really draws, in order. (LookExample: with Gilded's and Velvet's above.)
const exampleTalk = (x: LookExample, captions = x.captions ?? true): EDL => {
  const words = x.lines.flatMap(([a, b, text]) => {
    const said = text.split(" ");
    const step = (b - a) / said.length;
    return said.map((w, i) => ({ text: w, start: a + i * step, end: a + (i + 1) * step - 0.04, assetId: "a1", src: a + i * step }));
  });
  const duration = Math.max(...x.lines.map((l) => l[1])) + 0.3;
  return { ...lookTalk(1080, 1920), duration, words, graphics: x.graphics, captions: { enabled: captions, style: "classic", position: "bottom" } } as EDL;
};
/** An example skill's Draws column against the look: "nothing" rows draw nothing; a cell is drawings joined by " + ", then ": why". */
function checkExamples(look: "pulse" | "glass", examples: Array<[string, string, LookExample]>, label: (b: Beat) => string, kinds: RegExp): string {
  const wrong: string[] = [];
  let drawings = 0;
  for (const [skill, head, x] of examples) {
    const drawn = designBeats(exampleTalk(x), look).filter((b) => b.kind !== "say").map(label);
    const part = skillBodyForCheck(skill).split(/\n(?=## )/).find((p) => p.startsWith(head)) ?? "";
    const said = part.split("\n").flatMap((l) => {
      const cells = l.split("|").map((c) => c.trim());
      if (cells.length < 6 || !/^\d+(?:\.\d+)?–\d+(?:\.\d+)?$/.test(cells[1]!) || cells[4]!.startsWith("nothing")) return [];
      return cells[4]!.split(":")[0]!.split(" + ").map((d) => (kinds.test(d.trim()) ? d.trim() : `? ${d}`));
    });
    drawings += said.length;
    if (said.length < 6 || drawn.join(" | ") !== said.join(" | ")) wrong.push(`${skill} ${head} the look draws ${drawn.join(" | ")}; the example says ${said.join(" | ")}`);
  }
  assert(!wrong.length, wrong.join("\n"));
  const says = designBeats(exampleTalk(examples[0]![2]), look).filter((b) => b.kind === "say").length;
  const off = designBeats(exampleTalk(examples[0]![2], false), look).filter((b) => b.kind === "say").length;
  assert(says > 10 && off === 0, `captions on: ${says}, off: ${off}`);
  return `${examples.length} examples, ${drawings} drawings as the look draws them; ${says} captions, none with captions off`;
}
const exG = (type: Graphic["type"], text: string, start: number, end: number, more: Partial<Graphic> = {}) => ({ type, text, start, end, ...more }) as Graphic;
/** The same talk with every graphic asked for as something: three scenes, a chart, a crowd, a list and the ask. */
const askedTalk = (): EDL => ({
  ...lookTalk(1080, 1920),
  graphics: [
    { type: "hook", start: 0, end: 2.4, text: "3 things I wish I knew", variant: "scene" },
    { type: "number", start: 4, end: 6, text: "minutes a day", value: "10", variant: "chart" },
    { type: "callout", start: 7, end: 9.5, text: "Most people do this", variant: "crowd" },
    { type: "emphasis", start: 10.5, end: 12.5, text: "Sleep early", variant: "scene" },
    { type: "list", start: 13, end: 16, text: "Do this", items: ["Light", "Water", "Walk"] },
    { type: "cta", start: 17, end: 19.5, text: "Follow for part two" },
  ] as Graphic[],
});
/** Scenes (never in the first 1.5 s), nothing behind the person or in the look's captions under them, a still backdrop. */
function sceneChecks(look: "pulse" | "glass"): { plan: DesignData; scenes: Beat[]; note: string } {
  const asked = askedTalk();
  const plan = designData(asked, look, MEDIUM_SHOT);
  const scenes = plan.beats.filter((b) => b.kind === "scene");
  assert(scenes.length === 3 && scenes.every((b) => b.start >= SCENE_FROM - 1e-9), `three scenes, none before ${SCENE_FROM} s: ${scenes.map((b) => `"${b.text}" at ${b.start}`).join(", ")}`);
  const under = plan.beats.filter((b) => (b.kind === "big" || b.kind === "say") && scenes.some((sc) => b.start < sc.end + BEAT_TAIL - 1e-6 && b.end > sc.start + 1e-6));
  assert(!under.length, `under a scene: ${under.map((b) => `${b.kind} "${b.text}" ${b.start}-${b.end}`).join(", ")}`);
  const off = designData({ ...asked, captions: { ...asked.captions, enabled: false } }, look, MEDIUM_SHOT);
  assert(!off.beats.some((b) => b.kind === "say"), `with captions off, ${look} should draw none`);
  const translated = designData({ ...asked, captions: { ...asked.captions, language: "es" } }, look, MEDIUM_SHOT);
  assert(!translated.beats.some((b) => b.kind === "say"), `${look} should leave a translation's captions to the caption track`);
  const keys = plan.beats.filter((b) => b.kind === "say" && (b.items ?? []).filter((i) => i.key).length > 1);
  assert(!keys.length, `a caption accents one word at most: ${keys.map((b) => b.text).join(" | ")}`);
  const { drawings } = lookDrawings(designData({ ...asked, width: 540, height: 960 }, look, MEDIUM_SHOT), look, { width: 540, height: 960, fps: 10 });
  const backdrops = drawings.filter((d) => d.name.startsWith("look-backdrop-"));
  assert(backdrops.length >= 1 && backdrops.length <= 2 && backdrops.every((d) => d.ext === "png" && d.job.still), `${backdrops.length} backdrops`);
  return { plan, scenes, note: `${scenes.length} scenes from ${scenes[0]!.start} s with nothing under them; ${backdrops.length} still backdrop${backdrops.length === 1 ? "" : "s"}` };
}
/** Every type with every variant draws something (a progress bar nothing). */
function everyWay<W>(way: (g: Graphic) => W | null, g: (t: Graphic["type"], v?: Graphic["variant"], more?: Partial<Graphic>) => Graphic): void {
  for (const t of GRAPHIC_TYPES) for (const v of [undefined, ...GRAPHIC_VARIANTS]) {
    const w = way(g(t, v, { value: "20%", items: ["Light", "Water"] }));
    assert(t === "progress" ? w === null : w !== null, `${t}${v ? `/${v}` : ""} draws ${w}`);
  }
}
const wayOf = (type: Graphic["type"], variant?: Graphic["variant"], more: Partial<Graphic> = {}): Graphic => ({ type, start: 3, end: 5, text: "Wake up at 6", ...(variant ? { variant } : {}), ...more }) as Graphic;

await test("looks.pulse", () => lookCheck("pulse"));
// What Pulse draws for each graphic type and variant; its marquee on every phrase and its captions on every word.
await test("looks.pulse-ways", () => {
  const ways: Array<[string, Graphic, PulseWay | null]> = [
    ["a hook", wayOf("hook"), "word"],
    ["an emphasis", wayOf("emphasis", undefined, { text: "energy" }), "word"],
    ["a callout", wayOf("callout"), "chip"],
    ["a number", wayOf("number", undefined, { text: "into savings", value: "20%" }), "count"],
    ["a number with no figure", wayOf("number", undefined, { text: "into savings" }), "chip"],
    ["a number asked for as a chart", wayOf("number", "chart", { text: "into savings", value: "20%" }), "chart"],
    ["a list of three", wayOf("list", undefined, { text: "Do this", items: ["Light", "Water", "Walk"] }), "stack"],
    ["a list of one", wayOf("list", undefined, { text: "Start small", items: ["Write one line"] }), "chip"],
    ["a cta", wayOf("cta", undefined, { text: "Save this video" }), "scene"],
    ["a progress bar", wayOf("progress", "scene"), null],
    ["a hook asked for as a scene", wayOf("hook", "scene"), "scene"],
    ["a callout asked for as a crowd", wayOf("callout", "crowd", { text: "Most people do this" }), "crowd"],
    ["a question asked for as a search", wayOf("callout", "search", { text: "What about everything else?" }), "search"],
    ["a choice asked for as a toggle", wayOf("callout", "toggle", { text: "Do it now" }), "toggle"],
    ["an action asked for as a click", wayOf("callout", "click", { text: "Send it" }), "click"],
    ["a callout asked for as steps", wayOf("callout", "steps", { text: "Reply, file, delete" }), "stack"],
    ["a list asked for as a stack", wayOf("list", "stack", { text: "Do this", items: ["Light", "Water"] }), "stack"],
    ["steps with one thing in them", wayOf("callout", "steps", { text: "Lesson learned" }), "chip"],
    ["a chart with no number", wayOf("emphasis", "chart", { text: "pizza" }), "word"],
  ];
  const wrong = ways.filter(([, x, want]) => pulseWay(x) !== want);
  assert(!wrong.length, wrong.map(([what, x, want]) => `${what} should draw as ${want}, not ${pulseWay(x)}`).join("; "));
  everyWay(pulseWay, wayOf);
  const { plan, scenes, note } = sceneChecks("pulse");
  // The marquee: a word on every phrase said with no scene near, stepping with its words; captions on every such word.
  const talk = askedTalk();
  const near = (a: number, e: number) => scenes.some((sc) => a < sc.end + BEAT_TAIL + 0.3 && e > sc.start - 0.3);
  const marquee = plan.beats.filter((b) => b.kind === "big");
  const missed = headlinePhrases(talk.words!).filter((p) => !near(p[0]!.start, p[p.length - 1]!.end) && !marquee.some((b) => b.start <= p[0]!.start + 0.05 && b.end >= p[p.length - 1]!.end - 0.3));
  assert(!missed.length, `phrases with no marquee word: ${missed.map((p) => p.map((w) => w.text).join(" ")).join(" | ")}`);
  assert(marquee.every((b) => b.z === "behind" && (b.items ?? []).length > 0 && (b.items ?? []).filter((i) => i.key).length <= 1), "each marquee word steps with its phrase, flaring on one word at most");
  const shown = new Set(plan.beats.filter((b) => b.kind === "say").flatMap((b) => (b.items ?? []).map((i) => i.at)));
  const unsaid = talk.words!.filter((w) => !near(w.start, w.end) && !shown.has(w.start));
  assert(!unsaid.length, `words with no caption: ${unsaid.map((w) => w.text).join(" ")}`);
  return `${ways.length} ways right; ${marquee.length} marquee words, every word captioned; ${note}`;
});
await test("skills.pulse-examples", () =>
  checkExamples(
    "pulse",
    [
      ["pulse", "## 5.", {
        lines: [
          [0, 2.3, "If it takes two minutes, do it now."], [2.45, 4.6, "Most people write it on a list instead."], [4.75, 7.2, "Then the list grows to forty things."],
          [7.35, 9.4, "Should you reply to that email later?"], [9.55, 10.6, "No. Now."], [10.75, 13.9, "Reply, file it, or delete it. Done."],
          [14.05, 16.6, "I tried this for thirty days."], [16.75, 19.4, "My list went from forty to six."], [19.55, 22.1, "And I stopped dreading my inbox."], [22.25, 25.2, "Follow for one rule a day."],
        ],
        graphics: [
          exG("hook", "Two minutes", 0, 2.3), exG("callout", "Most people write it down", 2.6, 4.6, { variant: "crowd" }), exG("number", "things on the list", 5, 7.2, { value: "40" }),
          exG("callout", "Do it now", 7.5, 10.6, { variant: "toggle" }), exG("list", "Three moves", 10.8, 13.9, { items: ["Reply", "File", "Delete"] }),
          exG("emphasis", "thirty days", 14.1, 16.6), exG("number", "from forty", 16.8, 19.4, { value: "6", variant: "scene" }), exG("cta", "Follow for one rule a day", 22.6, 25.2),
        ],
      }],
      ["pulse-examples", "## 1.", {
        lines: [
          [0, 2.4, "Plan your whole week in ten minutes."], [2.55, 4.4, "Every Sunday, before dinner."], [4.55, 6.9, "Step one: dump every task on one page."],
          [7.05, 9.3, "Step two: pick three that actually matter."], [9.45, 11.9, "Step three: give each one a time slot."], [12.05, 14.1, "What about everything else?"],
          [14.25, 16.3, "It waits. Or it goes."], [16.45, 19.2, "I get more done in four days than I used to in seven."], [19.35, 21.9, "Save this for Sunday."],
        ],
        graphics: [
          exG("hook", "10 minutes", 0, 2.4), exG("callout", "Every Sunday", 2.6, 4.4), exG("list", "Sunday plan", 4.6, 11.9, { items: ["Dump it all", "Pick three", "Time slots"] }),
          exG("callout", "What about everything else?", 12.05, 14.1, { variant: "search" }), exG("number", "days, not seven", 16.5, 19.2, { value: "4" }), exG("cta", "Save this for Sunday", 19.6, 21.9),
        ],
      }],
      ["pulse-examples", "## 2.", {
        lines: [
          [0, 2.2, "I got rejected thirty times in one month."], [2.35, 4.5, "Every agency said the same thing."], [4.65, 6.4, "Not enough experience."],
          [6.55, 8.7, "So I stopped applying."], [8.85, 11.4, "I built a portfolio of ten fake projects instead."], [11.55, 13.6, "Then I sent it to one studio."],
          [13.75, 15.6, "They called me the next morning."], [15.75, 18.3, "I got the job, at double my old salary."], [18.45, 20.6, "Stop asking. Start showing."], [20.75, 23.3, "Follow for the portfolio template."],
        ],
        graphics: [
          exG("hook", "30 rejections", 0, 2.2), exG("callout", "Every agency said no", 2.4, 4.5, { variant: "crowd" }), exG("callout", "Not enough experience", 4.7, 6.4),
          exG("callout", "Stop applying", 6.6, 8.7, { variant: "toggle" }), exG("number", "fake projects", 8.9, 11.4, { value: "10" }), exG("callout", "Send to one studio", 11.6, 13.6, { variant: "click" }),
          exG("emphasis", "next morning", 13.75, 15.6), exG("number", "salary", 15.8, 18.3, { value: "2x", variant: "chart" }), exG("emphasis", "showing", 18.45, 20.6), exG("cta", "Follow for the template", 20.9, 23.3),
        ],
      }],
      ["pulse-examples", "## 3.", {
        lines: [
          [0, 2.3, "Your to-do list is making you slower."], [2.45, 4.6, "I know. Everyone swears by them."], [4.75, 7.4, "But a list has no order, so you pick the easy stuff."],
          [7.55, 9.6, "Is it urgent or is it easy?"], [9.75, 11.2, "Easy wins. Every time."], [11.35, 13.9, "Use a calendar instead. Every task gets a time."],
          [14.05, 16.6, "My output went up forty percent in a month."], [16.75, 18.6, "Lists are wishes."], [18.75, 20.4, "Calendars are plans."], [20.55, 23.1, "Comment calendar for my setup."],
        ],
        graphics: [
          exG("hook", "To-do lists", 0, 2.3), exG("callout", "Everyone swears by them", 2.6, 4.6, { variant: "crowd" }), exG("callout", "Urgent or easy?", 7.6, 9.6, { variant: "search" }),
          exG("emphasis", "Easy wins", 9.75, 11.2), exG("callout", "Use a calendar", 11.4, 13.9, { variant: "click" }), exG("number", "more output", 14.1, 16.6, { value: "40%", variant: "chart" }),
          exG("emphasis", "Lists are wishes", 16.75, 18.6, { variant: "scene" }), exG("cta", "Comment calendar", 20.6, 23.1, { variant: "chip" }),
        ],
      }],
      ["pulse-examples", "## 4.", {
        captions: false,
        lines: [
          [0, 2.4, "I talk to my phone and it writes my to-do list."], [2.55, 4.5, "It's an app called Murmur."], [4.65, 6.9, "Hold the button, say what's on your mind."],
          [7.05, 9.4, "It turns it into tasks, with dates."], [9.55, 11.6, "Does it work offline?"], [11.75, 12.9, "Yes."],
          [13.05, 15.6, "Over fifty thousand people use it every day."], [15.75, 18.2, "It's free for the first month."], [18.35, 21.3, "Link in bio. Try it tonight."],
        ],
        graphics: [
          exG("hook", "Talk, get tasks", 0, 2.4), exG("callout", "Murmur", 2.6, 4.5), exG("list", "How it works", 4.7, 9.4, { items: ["Hold", "Say it", "Get tasks"] }),
          exG("callout", "Works offline", 9.6, 12.9, { variant: "toggle" }), exG("callout", "people use it daily", 13.1, 15.6, { variant: "crowd", value: "50K" }),
          exG("callout", "Free first month", 15.8, 18.2, { variant: "click" }), exG("cta", "Link in bio", 18.5, 21.3),
        ],
      }],
      ["pulse-examples", "## 5.", {
        lines: [
          [0, 2.4, "Streaming now costs more than cable did."], [2.55, 5, "In 2019, one service was eight dollars."], [5.15, 7.6, "Today the average home pays sixty-one."],
          [7.75, 10.2, "For four services, watched maybe twice a week."], [10.35, 12.4, "How much do you actually watch?"], [12.55, 15.3, "Most people use one service for ninety percent of it."],
          [15.45, 18.2, "So rotate. One service a month, cancel the rest."], [18.35, 20.9, "That's over five hundred dollars a year back."], [21.05, 23.7, "Follow for more money math."],
        ],
        graphics: [
          exG("hook", "More than cable", 0, 2.4), exG("number", "in 2019", 2.7, 5, { value: "$8" }), exG("number", "a month today", 5.2, 7.6, { value: "$61", variant: "chart" }),
          exG("number", "services", 7.8, 10.2, { value: "4", variant: "chip" }), exG("callout", "How much do you watch?", 10.4, 12.4, { variant: "search" }),
          exG("callout", "of it on one service", 12.6, 15.3, { variant: "crowd", value: "90%" }), exG("list", "Rotate", 15.5, 18.2, { items: ["One a month", "Cancel the rest"] }),
          exG("number", "a year back", 18.4, 20.9, { value: "$500", variant: "scene" }), exG("cta", "Follow for money math", 21.1, 23.7, { variant: "chip" }),
        ],
      }],
    ],
    (b) => (b.kind === "big" ? `marquee ${b.text}` : b.kind),
    /^(marquee \S.*|chip|search|number|chart|stack|crowd|toggle|click|scene)$/,
  ),
);

await test("looks.glass", () => lookCheck("glass"));
// What Glass draws for each graphic type and variant; its italic words behind the head, its captions' accents and the
// ribbon drawn once per section.
await test("looks.glass-ways", () => {
  const ways: Array<[string, Graphic, GlassWay | null]> = [
    ["a hook", wayOf("hook"), "word"],
    ["an emphasis", wayOf("emphasis", undefined, { text: "energy" }), "word"],
    ["a callout", wayOf("callout"), "card"],
    ["a number", wayOf("number", undefined, { text: "into savings", value: "20%" }), "count"],
    ["a number with no figure", wayOf("number", undefined, { text: "into savings" }), "card"],
    ["a number asked for as a chart", wayOf("number", "chart", { text: "into savings", value: "20%" }), "chart"],
    ["a list of three", wayOf("list", undefined, { text: "Do this", items: ["Light", "Water", "Walk"] }), "stack"],
    ["a list of one", wayOf("list", undefined, { text: "Start small", items: ["Write one line"] }), "card"],
    ["a list asked for as steps", wayOf("list", "steps", { text: "Do this", items: ["Light", "Water", "Walk"] }), "steps"],
    ["a cta", wayOf("cta", undefined, { text: "Save this video" }), "scene"],
    ["a progress bar", wayOf("progress", "scene"), null],
    ["a hook asked for as a scene", wayOf("hook", "scene"), "scene"],
    ["a callout asked for as a chip", wayOf("callout", "chip"), "chip"],
    ["a callout asked for as a crowd", wayOf("callout", "crowd", { text: "Most people do this" }), "crowd"],
    ["a question asked for as a search", wayOf("callout", "search", { text: "What should you read first?" }), "search"],
    ["a choice asked for as a toggle", wayOf("callout", "toggle", { text: "Worth it" }), "toggle"],
    ["an action asked for as a click", wayOf("callout", "click", { text: "Tap for focus" }), "click"],
    ["a callout asked for as a stack", wayOf("callout", "stack", { text: "Chop, cook, mix" }), "stack"],
    ["steps with one thing in them", wayOf("callout", "steps", { text: "Lesson learned" }), "card"],
    ["a chart with no number", wayOf("emphasis", "chart", { text: "pizza" }), "word"],
  ];
  const wrong = ways.filter(([, x, want]) => glassWay(x) !== want);
  assert(!wrong.length, wrong.map(([what, x, want]) => `${what} should draw as ${want}, not ${glassWay(x)}`).join("; "));
  everyWay(glassWay, wayOf);
  const { plan, note } = sceneChecks("glass");
  // The italic words: behind the head, one at a time, each up long enough to read.
  const words = designData(lookTalk(1080, 1920), "glass", MEDIUM_SHOT).beats.filter((b) => b.kind === "big");
  assert(words.length >= 2 && words.every((b, i) => b.z === "behind" && b.end - b.start >= 0.8 - 1e-9 && (i === 0 || b.start >= words[i - 1]!.end - 1e-6)), `italic words: ${words.map((b) => `${b.text} ${b.start.toFixed(2)}-${b.end.toFixed(2)}`).join(", ")}`);
  // A caption's accent is its last word, never a word on screen just then (the word behind the head, or a card's).
  const says = plan.beats.filter((b) => b.kind === "say");
  const shows = (x: Beat) => [x.text, x.value ?? "", ...(x.items ?? []).map((i) => i.text)].join(" ").toLowerCase().split(/\s+/);
  const bad = says.filter((b) => {
    const items = b.items ?? [];
    const k = items.findIndex((i) => i.key);
    return k >= 0 && (k !== items.length - 1 || plan.beats.some((x) => x.kind !== "say" && x.start <= items[k]!.at && x.end >= items[k]!.at && shows(x).includes(items[k]!.text.toLowerCase())));
  });
  assert(says.some((b) => (b.items ?? []).some((i) => i.key)) && !bad.length, `caption accents: ${bad.map((b) => b.text).join(" | ") || "none"}`);
  // The ribbon: a loop per section over a still glow.
  const half = designData({ ...askedTalk(), width: 540, height: 960 }, "glass", MEDIUM_SHOT);
  const { loops, glows } = lookDrawings(half, "glass", { width: 540, height: 960, fps: 10 });
  assert(loops.length === half.scenes.length && glows.length === loops.length, `${loops.length} ribbon loops and ${glows.length} glows for ${half.scenes.length} sections`);
  return `${ways.length} ways right; ${words.length} italic words; ${says.filter((b) => (b.items ?? []).some((i) => i.key)).length} of ${says.length} captions accented; ${loops.length} ribbons; ${note}`;
});
await test("skills.glass-examples", () =>
  checkExamples(
    "glass",
    [
      ["glass", "## 5.", {
        lines: [
          [0, 2.3, "You can't focus because of your tabs."], [2.45, 4.6, "The average person has twenty open."], [4.75, 7, "Every tab is a decision you haven't made."],
          [7.15, 9.4, "So close everything but one."], [9.55, 11.8, "Then set a timer for fifty minutes."], [11.95, 14.2, "When it rings, take ten off."],
          [14.35, 16.9, "I wrote a whole book this way."], [17.05, 19.6, "One tab. One task. One hour."], [19.75, 22.4, "Save this for your next deep work day."],
        ],
        graphics: [
          exG("hook", "Your tabs", 0, 2.3), exG("number", "tabs open", 2.6, 4.6, { value: "20" }), exG("callout", "A decision you haven't made", 4.8, 7),
          exG("callout", "Close all but one", 7.2, 9.4, { variant: "toggle" }), exG("list", "Deep work", 9.6, 14.2, { items: ["Fifty minutes", "Ten off"], variant: "stack" }),
          exG("emphasis", "A whole book", 14.4, 16.9, { variant: "scene" }), exG("emphasis", "one hour", 17.1, 19.6), exG("cta", "Save this", 19.9, 22.4, { variant: "click" }),
        ],
      }],
      ["glass-examples", "## 1.", {
        lines: [
          [0, 2.3, "Here's how I read twenty books a year."], [2.45, 4.4, "Without ever finding time to read."], [4.55, 7, "First, keep a book where your phone usually is."],
          [7.15, 9.4, "Second, read one page before any screen."], [9.55, 11.8, "Third, stop books you don't love."], [11.95, 14.4, "That last one doubled what I finish."],
          [14.55, 16.8, "What should you read first?"], [16.95, 19.2, "Something you'd read for fun."], [19.35, 22, "Follow for my list of twenty."],
        ],
        graphics: [
          exG("hook", "20 books", 0, 2.3), exG("callout", "No time needed", 2.6, 4.4), exG("list", "Read more", 4.6, 11.8, { items: ["Book by your phone", "One page first", "Stop bad books"], variant: "steps" }),
          exG("number", "books finished", 12, 14.4, { value: "2x", variant: "chart" }), exG("callout", "What should you read first?", 14.6, 16.8, { variant: "search" }),
          exG("emphasis", "for fun", 17, 19.2), exG("cta", "Follow for my list", 19.5, 22),
        ],
      }],
      ["glass-examples", "## 2.", {
        lines: [
          [0, 2.2, "A year ago I quit my job to travel."], [2.35, 4.4, "Everyone said I was being reckless."], [4.55, 6.6, "I had savings for six months."],
          [6.75, 9, "Month four, the money was almost gone."], [9.15, 11.4, "So I started editing videos for other travelers."], [11.55, 13.6, "Five clients became thirty."],
          [13.75, 16, "Now I work from anywhere."], [16.15, 18.4, "Was it reckless? Maybe."], [18.55, 20.4, "Was it worth it? Yes."], [20.55, 23.2, "Follow for the next chapter."],
        ],
        graphics: [
          exG("hook", "Quit to travel", 0, 2.2), exG("callout", "Everyone said reckless", 2.4, 4.4, { variant: "crowd" }), exG("number", "months of savings", 4.6, 6.6, { value: "6" }),
          exG("emphasis", "Almost gone", 6.8, 9, { variant: "scene" }), exG("callout", "Editing for travelers", 9.2, 11.4), exG("number", "clients", 11.6, 13.6, { value: "30", variant: "chart" }),
          exG("emphasis", "anywhere", 13.75, 16), exG("callout", "Worth it", 18.55, 20.4, { variant: "toggle" }), exG("cta", "Follow for the next chapter", 20.7, 23.2),
        ],
      }],
      ["glass-examples", "## 3.", {
        lines: [
          [0, 2.3, "Stop meal prepping on Sundays."], [2.45, 4.6, "By Wednesday, nobody wants that chicken."], [4.75, 7, "Most people throw out a third of it."],
          [7.15, 9.6, "Prep ingredients, not meals."], [9.75, 12.2, "Chop, cook a grain, make one sauce."], [12.35, 14.6, "Then mix them fresh every night."],
          [14.75, 17, "Ten minutes, and it's a new dinner."], [17.15, 19.6, "Same work. No waste."], [19.75, 22.3, "Comment prep and I'll send my list."],
        ],
        graphics: [
          exG("hook", "Stop meal prepping", 0, 2.3), exG("callout", "throw out a third", 4.8, 7, { variant: "crowd", value: "1 in 3" }),
          exG("emphasis", "Ingredients, not meals", 7.2, 9.6, { variant: "scene" }), exG("list", "Prep", 9.8, 12.2, { items: ["Chop", "Cook a grain", "One sauce"] }),
          exG("callout", "Mix fresh every night", 12.4, 14.6), exG("number", "minutes a night", 14.8, 17, { value: "10" }), exG("callout", "No waste", 17.2, 19.6, { variant: "toggle" }),
          exG("cta", "Comment prep", 19.9, 22.3, { variant: "click" }),
        ],
      }],
      ["glass-examples", "## 4.", {
        captions: false,
        lines: [
          [0, 2.4, "This lamp changed how I work at night."], [2.55, 4.6, "It's called Lumen One."], [4.75, 7.2, "It shifts from cool light to warm as the evening goes."],
          [7.35, 9.4, "Does it need an app?"], [9.55, 10.8, "It doesn't."], [10.95, 13.4, "Tap once for focus, twice for reading."],
          [13.55, 16, "Twelve thousand people backed it in a week."], [16.15, 18.6, "It ships in March."], [18.75, 21.4, "Link in bio for the early price."],
        ],
        graphics: [
          exG("hook", "Work at night", 0, 2.4), exG("callout", "Lumen One", 2.6, 4.6, { variant: "chip" }), exG("callout", "Cool to warm", 4.8, 7.2),
          exG("callout", "Does it need an app?", 7.4, 9.4, { variant: "search" }), exG("callout", "Tap for focus", 11, 13.4, { variant: "click" }),
          exG("callout", "backed it in a week", 13.6, 16, { variant: "crowd", value: "12,000" }), exG("emphasis", "March", 16.2, 18.6), exG("cta", "Link in bio", 18.9, 21.4),
        ],
      }],
      ["glass-examples", "## 5.", {
        lines: [
          [0, 2.4, "We spend four and a half hours a day on our phones."], [2.55, 4.8, "That's sixty-eight days a year."], [4.95, 7.4, "Most of it in sessions under two minutes."],
          [7.55, 9.8, "We unlock our phones ninety-six times a day."], [9.95, 12.4, "Is it the apps, or is it us?"], [12.55, 15, "Turn off every notification that isn't a person."],
          [15.15, 17.6, "People who did cut their screen time by a third."], [17.75, 20.2, "That's three weeks of your year back."], [20.35, 23, "Follow for the settings I use."],
        ],
        graphics: [
          exG("hook", "4.5 hours", 0, 2.4), exG("number", "days a year", 2.6, 4.8, { value: "68", variant: "scene" }), exG("number", "minutes a session", 5, 7.4, { value: "2" }),
          exG("number", "unlocks a day", 7.6, 9.8, { value: "96", variant: "chart" }), exG("callout", "Apps or us?", 10, 12.4, { variant: "toggle" }), exG("callout", "Only people can notify", 12.6, 15),
          exG("number", "screen time", 15.2, 17.6, { value: "-33%", variant: "chart" }), exG("emphasis", "three weeks", 17.8, 20.2), exG("cta", "Follow for my settings", 20.5, 23),
        ],
      }],
    ],
    // The italic word in lower case, as the page sets it (a word with a figure in it stays as written).
    (b) => (b.kind === "big" ? `italic word ${b.text.split(" ").map((w) => (/\d/.test(w) ? w : w.toLowerCase())).join(" ")}` : b.kind),
    /^(italic word \S.*|card|chip|search|number|chart|stack|steps|crowd|toggle|click|scene)$/,
  ),
);

/* ------------------------------ Archive: a story film from a voiceover ------------------------------ */
// No one on screen, so the shared look check (about a person, a matte and a head) isn't Archive's: it has its own.
const ARCHIVE_STORY: Array<[number, number, string]> = [
  [0, 2.6, "In 1883 a bridge opened in New York."], [2.75, 4.9, "It took 14 years to build."], [5.05, 7.4, "Twenty workers died on it."],
  [7.55, 9.9, "By 1950 the city had doubled."], [10.05, 12.4, "Half of the offices stood empty."], [12.55, 15.2, "Rents jumped from 300 to 900 dollars."],
  [15.35, 18.6, "Today a plane flies from London to New York in 7 hours."],
];
/** A voiceover's lines (start, end, text) as an Archive edit: the words spread evenly over each line. */
function archiveStory(lines: Array<[number, number, string]>, graphics: Graphic[] = [], width = 1080, height = 1920): EDL {
  const words = lines.flatMap(([a, b, text]) => {
    const said = text.split(" ");
    const step = (b - a) / said.length;
    return said.map((w, i) => ({ text: w, start: a + i * step, end: a + (i + 1) * step - 0.04, assetId: "a1", src: a + i * step }));
  });
  const duration = Math.max(...lines.map((l) => l[1])) + 0.3;
  return { ...lookTalk(width, height), duration, words, graphics, design: "archive", captions: { enabled: true, style: "cinema", position: "bottom" } } as EDL;
}
await test("looks.archive", async () => {
  const info = DESIGN_INFO.archive;
  const story = archiveStory(ARCHIVE_STORY);
  const plan = designData(story, "archive", null);
  const kinds = new Set(plan.beats.map((b) => b.kind));
  assert(LOOK_KINDS.archive.every((k) => kinds.has(k)), `archive should make ${LOOK_KINDS.archive.join(", ")}; it made ${[...kinds].join(", ")}`);
  for (const b of plan.beats) assert(b.start >= 0 && b.end > b.start && b.end <= story.duration + 1e-6, `"${b.text}" runs ${b.start}-${b.end}`);
  // One word at a time in front, one picture at a time behind, and a word up for every word said.
  const overlapping = (bs: Beat[]) => bs.some((b, i) => i > 0 && b.start < bs[i - 1]!.end - 1e-6);
  const fronts = plan.beats.filter((b) => b.z === "front");
  const behind = plan.beats.filter((b) => b.z === "behind");
  assert(!overlapping(fronts) && !overlapping(behind), "two words, or two pictures, are up at once");
  assert(fronts.every((b) => (b.kind === "big" && b.text) || (b.kind === "number" && b.value)), "a word with nothing to show");
  const unseen = (story.words ?? []).filter((w) => !fronts.some((b) => b.start < w.end && b.end > w.start));
  assert(!unseen.length, `words said with no word up: ${unseen.map((w) => w.text).join(" ")}`);
  // The type is the caption: no captions, and no person.
  assert(info.says && lookSays(story) && plan.captions === null, "Archive shows the words itself: no captions under it");
  assert(info.matte === "none", "no one is cut out");
  // The stage changes under the pictures (paper, sky, city, dusk, a map's sea, a street plan).
  assert(plan.scenes.length >= 3 && plan.scenes.every((sc, i) => sc.variant >= 0 && sc.variant < ARCHIVE_STAGES.length && (i === 0 || sc.variant !== plan.scenes[i - 1]!.variant)), `the stages: ${plan.scenes.map((sc) => `${sc.start.toFixed(1)}s=${ARCHIVE_STAGES[sc.variant]}`).join(", ")}`);
  assert(plan.scenes.some((sc) => ARCHIVE_STAGES[sc.variant] === "dusk"), "a dark line (\"stood empty\") should turn the city to dusk");
  // Every word and picture lands with a sound.
  const sfx = designSfx(plan.beats, plan.scenes, "archive");
  const heard = (t: number) => sfx.some((e) => e.t >= t - 0.05 && e.t <= t + 0.75);
  assert(plan.beats.every((b) => heard(b.start)), `a beat lands without a sound: ${plan.beats.filter((b) => !heard(b.start)).map((b) => `${b.kind} ${b.text}`).join(", ")}`);
  // Its card and the words that ask for it in the chat.
  const card = FORMATS.find((f) => f.design === "archive");
  assert(card && card.captions === info.caption && card.clip === "look-archive" && card.category && card.vibe === "talking" && card.musicMood && /voice-?over/i.test(card.brief) && /no one on screen/i.test(card.brief), "the Archive card is missing or doesn't match the look");
  for (const ask of ["make it the Archive look", "a story film from my voiceover", "make it vox style"]) assert(lookRequest(ask) === "archive", `"${ask}" wasn't understood`);
  const base = EditOptionsSchema.parse({ vibe: "talking", length: 30, animation: "medium", captions: { enabled: true, style: "bold" }, music: "auto", graphics: "subtle" });
  const tweak = quickTweaks("make it the Archive look", base).patch;
  assert(tweak.design === "archive" && tweak.captions?.style === info.caption, `the chat should switch to archive with ${info.caption} captions`);
  // Drawn in Chrome at half size: one beat of each kind and the stages, tall; a word, a map and the city, wide.
  const tall = designData(archiveStory(ARCHIVE_STORY, [], 540, 960), "archive", null);
  const wide = designData(archiveStory(ARCHIVE_STORY, [], 960, 540), "archive", null);
  const picked: LayerJob[] = [];
  for (const [d, w, h, want] of [[tall, 540, 960, null], [wide, 960, 540, ["big", "map", "world"]]] as const) {
    const { drawings, beats: parts } = lookDrawings(d, "archive", { width: w, height: h, fps: 10 });
    const firsts = parts.filter((p, i) => parts.findIndex((q) => q.beat.kind === p.beat.kind) === i && (!want || (want as readonly string[]).includes(p.beat.kind)));
    const sets = drawings.filter((x) => x.name.startsWith("look-set-")).slice(0, want ? 1 : 6);
    assert(firsts.length === (want ? want.length : kinds.size) && sets.length, `nothing to draw at ${w}x${h}`);
    for (const x of [...firsts.flatMap((p) => drawings.find((y) => y.name === p.name) ?? []), ...sets]) picked.push({ ...x.job, out: path.join(dir, `look-archive-${w}-${picked.length}-${x.name.slice(5, 9)}.${x.ext}`) });
  }
  const stats = await renderLayers(picked);
  picked.forEach((j, i) => {
    assert(existsSync(j.out) && statSync(j.out).size > (j.still ? 20_000 : 3000), `Chrome didn't draw ${path.basename(j.out)}`);
    assert(stats[i]!.captured > 0, `${path.basename(j.out)}: nothing captured`);
  });
  const kindsLine = [...kinds].map((k) => `${plan.beats.filter((b) => b.kind === k).length} ${k}`).join(", ");
  return `${kindsLine}; ${plan.scenes.length} stages, ${sfx.length} sounds; drew ${picked.length} layers (${stats.reduce((t, x) => t + x.captured, 0)} frames), tall and wide`;
});

// What Archive draws for each graphic type and variant (its skill says the same), and the pictures the words call for
// by themselves.
await test("looks.archive-ways", () => {
  const g = (type: Graphic["type"], variant?: Graphic["variant"], more: Partial<Graphic> = {}): Graphic => ({ type, start: 3, end: 5, text: "Wake up at 6", ...(variant ? { variant } : {}), ...more }) as Graphic;
  const ways: Array<[string, Graphic, ArchiveWay | null]> = [
    ["a hook", g("hook"), "word"],
    ["an emphasis", g("emphasis", undefined, { text: "Thousands" }), "word"],
    ["a callout", g("callout"), "word"],
    ["a number", g("number", undefined, { text: "days", value: "410" }), "number"],
    ["a number with no figure", g("number", undefined, { text: "days", value: "many" }), "word"],
    ["a list", g("list", undefined, { text: "The steps", items: ["Pick", "Dry", "Roast"] }), "timeline"],
    ["a cta", g("cta", undefined, { text: "Follow for more" }), "word"],
    ["a progress bar", g("progress", "map"), null],
    ["a callout as a map", g("callout", "map", { text: "New York to Paris", items: ["New York", "Paris"] }), "map"],
    ["a number as a timeline", g("number", "timeline", { text: "the year", value: "1927" }), "timeline"],
    ["a list as steps", g("list", "steps", { items: ["Pick", "Dry"] }), "timeline"],
    ["a number as a height chart", g("number", "height", { value: "381", items: ["283", "319", "381"] }), "height"],
    ["a number as a chart", g("number", "chart", { value: "40%" }), "height"],
    ["a share as a pie", g("emphasis", "pie", { text: "Rent", value: "33%" }), "pie"],
    ["a crowd with a share", g("callout", "crowd", { text: "1 in 3 renters" }), "pie"],
    ["a pie with no share", g("emphasis", "pie", { text: "Rent" }), "word"],
    ["a number as the world", g("number", "scene", { text: "better every day", value: "1%" }), "world"],
    ["a callout as a chip", g("callout", "chip"), "word"],
  ];
  const wrong = ways.filter(([, x, want]) => archiveWay(x) !== want).map(([what, x, want]) => `${what}: ${archiveWay(x)} (wanted ${want})`);
  assert(!wrong.length, wrong.join("; "));
  // Every variant means something here.
  const unused = GRAPHIC_VARIANTS.filter((v) => !archiveWay(g("callout", v, { text: "1 in 3 renters", value: "50%", items: ["Paris", "Rome"] })));
  assert(!unused.length, `variants Archive ignores: ${unused.join(", ")}`);
  // The pictures a phrase calls for by itself, the first that matches: a place, a year, a share, growth or a size with
  // a figure, else the world (a length of time is no height).
  const pictures: Array<[string, string]> = [
    ["We landed in Paris late at night.", "map"],
    ["It all started in 1927 with one idea.", "timeline"],
    ["Half of the town moved away.", "pie"],
    ["Sales jumped to 400 a week.", "height"],
    ["The tallest tower stood 381 meters high.", "height"],
    ["It stayed the tallest for almost 40 years.", "world"],
    ["Coffee keeps the whole city awake.", "world"],
  ];
  const off = pictures.flatMap(([line, want]) => {
    const got = designBeats(archiveStory([[0, 2.8, line]]), "archive").filter((b) => b.z === "behind").map((b) => b.kind).join("+");
    return got === want ? [] : [`"${line}": ${got || "nothing"} (wanted ${want})`];
  });
  assert(!off.length, off.join("; "));
  // The skill's table names every variant.
  const table = findSkill("archive")?.body ?? "";
  const missing = GRAPHIC_VARIANTS.filter((v) => !new RegExp(`variant[^|]*\\b${v}\\b`).test(table));
  assert(!missing.length, `the archive skill doesn't say what these variants draw: ${missing.join(", ")}`);
  // A call to action shows only where it's said: the rule-based "Follow for more" over the last line leaves it its word.
  const ask = (line: string) => designBeats(archiveStory([[0, 2.4, line]], [g("cta", undefined, { start: 0.1, end: 2.4, text: "Follow for more" })]), "archive").filter((b) => b.z === "front").map((b) => b.text).join(" | ");
  assert(ask("Start this Friday.") === "Friday" && ask("Follow for more.") === "Follow for more", `a call to action: "${ask("Start this Friday.")}" over a line that doesn't say it, "${ask("Follow for more.")}" over one that does`);
  return `${ways.length} type and variant ways, ${pictures.length} pictures from the words, a call to action only where it's said`;
});

// Archive's example edits (archive.md's and archive-examples'): their Draws column is what the look really draws on
// those words: each phrase's word or figure in order, each new picture in order, the things that come into the world
// and the dusk where they say so.
await test("skills.archive-examples", () => {
  type Example = { lines: Array<[number, number, string]>; graphics: Graphic[] };
  const g = (type: Graphic["type"], text: string, start: number, end: number, more: Partial<Graphic> = {}) => ({ type, text, start, end, ...more }) as Graphic;
  const examples: Array<[string, string, Example]> = [
    ["archive", "## 5.", {
      lines: [
        [0, 2.05, "You get paid on Friday."], [2.2, 5, "By Monday, half of it is gone."], [5.15, 7.2, "Rent takes the first third."],
        [7.35, 10.5, "Then food, your phone and a few coffees."], [10.65, 12.15, "Here's the fix."], [12.3, 16.2, "Move 20 percent into savings the day you get paid."],
        [16.35, 19.15, "In one year, that's over 6,000 dollars."], [19.3, 22.45, "In ten years, with interest, it's over 75,000."], [22.6, 24.1, "Start this Friday."],
      ],
      graphics: [g("emphasis", "Rent", 5.15, 7.2, { variant: "pie", value: "33%" }), g("number", "in ten years", 19.3, 22.45, { value: "75,000", variant: "height", items: ["6,000", "75,000"] })],
    }],
    ["archive-examples", "## 1.", {
      lines: [
        [0, 3.9, "In 1927, no one had flown alone across the Atlantic."], [4.05, 7.6, "A prize of 25,000 dollars waited for the first."], [7.75, 10.15, "Charles Lindbergh was 25 years old."],
        [10.3, 13.85, "He took off from New York with no radio."], [14, 16.8, "He flew for 33 hours without sleep."], [16.95, 19.75, "Then the lights of Paris came up."],
        [19.9, 22.7, "Thousands of people ran onto the field."], [22.85, 25.65, "One flight, and the ocean felt smaller."],
      ],
      graphics: [g("callout", "New York to Paris", 10.3, 19.75, { variant: "map", items: ["New York", "Paris"] }), g("emphasis", "Thousands", 19.9, 22.7)],
    }],
    ["archive-examples", "## 2.", {
      lines: [
        [0, 3.55, "In 1930, New York was racing to the sky."], [3.7, 7.25, "On Wall Street, a tower rose to 283 meters."], [7.4, 11.3, "Then the Chrysler Building raised a hidden spire to 319."],
        [11.45, 15.7, "A year later, on Fifth Avenue, the Empire State reached 381."], [15.85, 18.25, "It went up in 410 days."], [18.4, 20.45, "But the Depression had hit."],
        [20.6, 23.4, "Three quarters of its offices stood empty."], [23.55, 26.7, "New Yorkers called it the Empty State Building."], [26.85, 30, "It stayed the tallest for almost 40 years."],
      ],
      graphics: [g("emphasis", "racing", 1, 3.55), g("number", "meters", 4.8, 15.7, { value: "381", variant: "height", items: ["283", "319", "381"] })],
    }],
    ["archive-examples", "## 3.", {
      lines: [
        [0, 3.55, "In 1985, Blockbuster opened its first store in Dallas."], [3.7, 6.85, "Twenty years later, it had 9,000 of them."], [7, 10.9, "In 2000, a small company asked for 50 million dollars."],
        [11.05, 12.75, "Its name was Netflix."], [12.9, 15.7, "Blockbuster laughed them out of the room."], [15.85, 18.65, "Then people stopped driving to rent movies."],
        [18.8, 20.85, "In 2010, Blockbuster went bankrupt."], [21, 24.15, "Today, one store is left, in Bend, Oregon."],
      ],
      graphics: [g("number", "stores", 3.7, 6.85, { value: "9,000", variant: "height", items: ["1", "9,000"] }), g("emphasis", "laughed", 12.9, 15.7)],
    }],
    ["archive-examples", "## 4.", {
      lines: [
        [0, 2.4, "Get 1 percent better every day."], [2.55, 4.25, "It sounds like nothing."], [4.4, 7.95, "After a year, you are not 365 percent better."],
        [8.1, 10.15, "You are 37 times better."], [10.3, 13.1, "Each day builds on the one before."], [13.25, 16.8, "Now flip it. Get 1 percent worse every day."],
        [16.95, 20.5, "After a year, you are down to almost zero."], [20.65, 22.7, "Small habits grow, both ways."],
      ],
      graphics: [
        g("number", "better every day", 0, 2.4, { value: "1%", variant: "scene" }), g("emphasis", "nothing", 2.55, 4.25),
        g("number", "times better", 8.1, 10.15, { value: "37", variant: "height", items: ["1", "37"] }), g("number", "worse every day", 14.2, 16.8, { value: "1%", variant: "scene" }),
      ],
    }],
    ["archive-examples", "## 5.", {
      lines: [
        [0, 3.15, "Every cup of coffee starts on a farm."], [3.3, 6.1, "A third of it grows in Brazil."], [6.25, 8.3, "Pickers fill baskets by hand."],
        [8.45, 12, "The beans dry in the sun for two weeks."], [12.15, 15.7, "A ship carries them across the ocean to Hamburg."], [15.85, 18.65, "A roaster heats them to 200 degrees."],
        [18.8, 21.2, "In twelve minutes, green turns brown."], [21.35, 23.75, "Your cup is 98 percent water."], [23.9, 26.7, "The other 2 percent traveled 10,000 kilometers."],
      ],
      graphics: [g("callout", "Brazil to Hamburg", 12.15, 15.7, { variant: "map", items: ["Brazil", "Hamburg"] })],
    }],
  ];
  const wrong: string[] = [];
  let rows = 0;
  for (const [skill, head, x] of examples) {
    const d = designData(archiveStory(x.lines, x.graphics), "archive", null);
    const items = d.beats.filter((b) => b.kind === "world").flatMap((b) => b.items ?? []);
    const drawnWords = d.beats.filter((b) => b.z === "front").map((b) => (b.kind === "number" ? `number ${b.value}` : `word ${b.text}`));
    const drawnPictures = d.beats.filter((b) => b.z === "behind").map((b) => b.kind);
    const part = skillBodyForCheck(skill).split(/\n(?=## )/).find((p) => p.startsWith(head)) ?? "";
    const saidWords: string[] = [];
    const saidPictures: string[] = [];
    for (const l of part.split("\n")) {
      const cells = l.split("|").map((c) => c.trim());
      const time = /^(\d+(?:\.\d+)?)–(\d+(?:\.\d+)?)$/.exec(cells[1] ?? "");
      if (cells.length < 6 || !time) continue;
      rows++;
      const [a, b] = [Number(time[1]), Number(time[2])];
      for (const p of cells[4]!.split(" + ")) {
        const lead = p.split(":")[0]!.trim();
        const about = p.includes(":") ? p.slice(p.indexOf(":") + 1) : "";
        if (/^(word .+|number \S+)$/.test(lead)) saidWords.push(lead);
        else if (/^(world|map|timeline|pie|height)$/.test(lead)) saidPictures.push(lead);
        else wrong.push(`${skill} ${head} ${cells[1]}: "${p}" isn't a drawing`);
        // What it says comes into the world, and the dusk, are there at that moment.
        for (const h of ARCHIVE_HEROES) if (new RegExp(`\\b${h}\\b`, "i").test(about) && !items.some((it) => it.text === h && it.at >= a - 0.5 && it.at <= b + 0.5)) wrong.push(`${skill} ${head} ${cells[1]}: no ${h} comes in`);
        if (/\bbuilds\b/.test(about) && !d.beats.some((w) => w.kind === "world" && w.value === "build" && w.start >= a - 0.5 && w.start <= b && (!/at once/.test(about) || !w.items?.some((it) => it.text === "sky")))) wrong.push(`${skill} ${head} ${cells[1]}: the city doesn't build there as it says`);
        if (/\bdusk\b/.test(about) && !d.scenes.some((sc) => ARCHIVE_STAGES[sc.variant] === "dusk" && sc.start >= a - 0.5 && sc.start <= b + 0.5)) wrong.push(`${skill} ${head} ${cells[1]}: no dusk`);
      }
    }
    if (saidWords.join(" | ") !== drawnWords.join(" | ")) wrong.push(`${skill} ${head} words: the look draws ${drawnWords.join(" | ")}; the example says ${saidWords.join(" | ")}`);
    if (saidPictures.join(" | ") !== drawnPictures.join(" | ")) wrong.push(`${skill} ${head} pictures: the look draws ${drawnPictures.join(" | ")}; the example says ${saidPictures.join(" | ")}`);
  }
  assert(!wrong.length, wrong.join("\n"));
  return `${examples.length} examples, ${rows} phrases drawn as the look draws them`;
});

// A voiceover alone (an audio file, no picture) makes an Archive film end to end: read and wrapped in a still picture
// for the cut, its words known (as after a first upload), the look drawn with no one cut out, the voice kept.
await test("looks.archive-voice", () =>
  withEnv({ ...AI_DEFAULTS }, async () => {
    const file = path.join(dir, "voiceover.m4a");
    await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-i", VOICE_LIKE, "-t", "9", "-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "1", file]);
    const sha = await sha256File(file);
    const cache = path.join(config.workDir, "cache");
    await mkdir(cache, { recursive: true });
    const said: Array<[string, number]> = [
      ["In", 0.3], ["1927,", 0.65], ["no", 1.2], ["one", 1.5], ["had", 1.8], ["flown", 2.1], ["across", 2.4], ["the", 2.7], ["Atlantic.", 3.0],
      ["A", 4.1], ["prize", 4.4], ["of", 4.7], ["25,000", 5.0], ["dollars", 5.4], ["waited.", 5.8],
      ["Then", 6.9], ["thousands", 7.2], ["ran", 7.6], ["onto", 7.9], ["the", 8.2], ["field.", 8.4],
    ];
    writeFileSync(path.join(cache, `words-${sha}.json`), JSON.stringify(said.map(([text, start]) => ({ text, start, end: Number((start + 0.28).toFixed(2)) }))));
    writeFileSync(path.join(cache, `voice-v2-${sha}.json`), JSON.stringify({ phrases: [{ start: 0.3, end: 3.3 }, { start: 4.1, end: 6.1 }, { start: 6.9, end: 8.7 }], ratio: 0.75, speechLike: true }));
    const options = { vibe: "talking", length: 30, animation: "medium", graphics: "rich", design: "archive", captions: { enabled: true, style: "cinema" }, music: "original", resolution: "720p" } as const;
    const logs: string[] = [];
    const [log, warn] = [console.log, console.warn];
    console.log = (...a: unknown[]) => void logs.push(a.join(" "));
    console.warn = (...a: unknown[]) => void logs.push(a.join(" "));
    let r: Awaited<ReturnType<typeof runEdit>>;
    try {
      r = await runEdit({ files: [file], jobDir: path.join(dir, "job-archive-voice"), options });
    } finally {
      console.log = log;
      console.warn = warn;
    }
    assert(existsSync(r.output) && r.edl.design === "archive" && (r.edl.words?.length ?? 0) >= said.length - 2, `the film: design ${r.edl.design}, ${r.edl.words?.length ?? 0} words; ${r.warnings.join(" | ")}`);
    assert(logs.some((l) => l.startsWith("[look] archive:")) && !logs.some((l) => l.includes("left off")), `the look wasn't drawn: ${logs.filter((l) => l.startsWith("[look]")).join(" | ")}`);
    const out = await probe(r.output);
    assert(out.hasAudio && out.width === 720 && out.height === 1280 && out.duration > 6 && out.duration < 9.5, `the film is ${out.width}x${out.height}, ${out.duration.toFixed(1)} s, sound ${out.hasAudio}`);
    // Its picture is drawn (paper, words, the city), not the still it was cut on.
    const frame = path.join(dir, "archive-voice-frame.png");
    await ffmpeg(["-v", "error", "-y", "-ss", "4.5", "-i", r.output, "-frames:v", "1", frame]);
    assert(statSync(frame).size > 60_000, `the frame at 4.5 s looks flat (${statSync(frame).size} bytes)`);
    return `${out.duration.toFixed(1)} s from ${said.length} words of voiceover, 720x1280 with sound, no one cut out`;
  }),
);

await test("captions.translate", () => {
  // The words of a request, the sentence split and the timing: offline (the translation itself is an AI call).
  assert(captionLanguageRequest("put the captions in Spanish please") === "es", "Spanish request not understood");
  assert(captionLanguageRequest("translate the subtitles to hindi") === "hi", "Hindi request not understood");
  assert(captionLanguageRequest("captions back to the original language") === "original", "original-language request not understood");
  assert(captionLanguageRequest("make it 30 seconds") === null, "a length request was read as a language");
  const said = "Every day I wake up at six. Before I touch my phone, I drink water.".split(" ").map((text, i) => ({ text, start: i * 0.4, end: i * 0.4 + 0.35 }));
  const parts = translateInternals.phrases(said);
  assert(parts.length === 2, `expected 2 sentences, got ${parts.length}`);
  const laid = translateInternals.spread(parts[0]!, "Todos los días me levanto a las seis.");
  assert(laid.length === 8 && Math.abs(laid[0]!.start - parts[0]![0]!.start) < 1e-6 && laid[laid.length - 1]!.end <= parts[0]![parts[0]!.length - 1]!.end + 1e-6, "the translated words don't fill the sentence's time");
  assert(laid.every((w, i) => i === 0 || w.start >= laid[i - 1]!.end - 1e-6), "translated words overlap");
  return `${parts.length} sentences; "${laid.map((w) => w.text).join(" ")}" laid over ${(parts[0]![parts[0]!.length - 1]!.end - parts[0]![0]!.start).toFixed(1)} s`;
});
await test("shorts.exclude", () => {
  // A second Short never gets sentences the first one used.
  const said = "This is the first story about money. It ends here. Now a second story about focus. It also ends. Finally a third about sleep. Goodnight.".split(" ");
  const words = said.map((text, i) => ({ text, start: i * 0.45, end: i * 0.45 + 0.38 }));
  const base = { ...(edl as EDL) };
  const ctx = (exclude: Array<{ assetId: string; start: number; end: number }>) =>
    ({ assets: [{ id: "a1" }], analyses: [{ assetId: "a1", words }], options: { exclude } }) as unknown as Parameters<typeof usableSentences>[0];
  const all = usableSentences(ctx([]));
  assert(all.length >= 5, `expected the talk to split into sentences, got ${all.length}`);
  const first = all.slice(0, 2);
  const rest = usableSentences(ctx(first.map((s) => ({ assetId: "a1", start: s.start, end: s.end }))));
  assert(rest.length === all.length - 2 && rest.every((s) => !first.some((f) => f.id === s.id)), "the second Short could reuse the first one's sentences");
  void base;
  return `${all.length} sentences; after the first Short, ${rest.length} left for the next`;
});

/* ------------------------------ Sound design, finishing touches ------------------------------ */
const mkShot = (assetId: string, a: number, b: number, transitionIn: Shot["transitionIn"] = "cut"): Shot => ({ assetId, in: a, out: b, speed: 1, cx: 0.5, cy: 0.45, effect: "none", strength: 0.5, transitionIn, keepAudio: true });
await test("sfx.library", async () => {
  const lib = await soundLibrary();
  const missing = SOUND_CATEGORIES.filter((c) => !pickSound(lib, c, { random: rng(1) }));
  assert(!missing.length, `no sound for ${missing.join(", ")}`);
  for (const x of lib.sounds) assert(x.sync >= 0 && x.sync <= x.duration + 0.05, `${x.id}: its sync point is outside the sound`);
  if (lib.counts.kit) {
    const steps = [0, 1, 2].map((i) => pickSound(lib, "step", { random: rng(1), index: i })!.id);
    assert(new Set(steps).size === 3, "list steps should rise through different notes");
  }
  const parts = Object.entries(lib.counts)
    .filter(([, n]) => n)
    .map(([k, n]) => `${n} ${k}`)
    .join(", ");
  return `${lib.sounds.length} sounds (${parts}), all ${SOUND_CATEGORIES.length} categories covered`;
});
await test("sfx.mix", async () => {
  const file = path.join(dir, "sfx.wav");
  const r = await writeSfxTrack([{ t: 1, kind: "impact" }, { t: 2.5, kind: "whoosh" }, { t: 3.2, kind: "pop" }], 4, file, { seed: 1, speech: [[2.9, 3.6]] });
  assert(r.written && r.placed.length === 3, `placed ${r.placed.length} of 3`);
  const st = await readWav(file);
  assert(Math.abs(st.L.length / 48000 - 4) < 0.01, "the effects track isn't the edit's length");
  const rms = (a: number, b: number) => {
    let e = 0;
    for (let i = Math.round(a * 48000); i < Math.round(b * 48000); i++) e += st.L[i]! ** 2;
    return Math.sqrt(e / ((b - a) * 48000));
  };
  assert(rms(0.98, 1.1) > 4 * rms(0.4, 0.9) && rms(0.98, 1.1) > 0.001, "the impact doesn't land on its time");
  let peak = 0;
  for (let i = 0; i < st.L.length; i++) peak = Math.max(peak, Math.abs(st.L[i]!), Math.abs(st.R[i]!));
  assert(peak < 0.99, "the effects bus clips");
  return `3 effects on their sync points, peak ${(20 * Math.log10(peak)).toFixed(1)} dBFS`;
});
await test("sfx.design", () => {
  // Words in the clear: "money" between the hook and the first label, "photo" after the list.
  const said: Array<[string, number]> = [["Here", 1.0], ["is", 1.3], ["my", 1.6], ["money", 1.9], ["plan.", 2.3], ["First", 3.4], ["stop", 3.8], ["buying", 4.2], ["coffee.", 4.6], ["Take", 15.9], ["a", 16.2], ["photo", 16.4], ["of", 16.9], ["everything.", 17.2]];
  const words = said.map(([text, start]) => ({ text, start, end: start + 0.28, assetId: "a1", src: start }));
  const e: EDL = {
    ...(edl as EDL),
    duration: 20,
    vibe: "talking",
    talking: true,
    music: null,
    beats: undefined,
    design: undefined,
    shots: [mkShot("a1", 0, 5), mkShot("a1", 5, 10, "whip"), mkShot("a1", 10, 20)],
    graphics: [
      { type: "hook", start: 0, end: 2.4, text: "How I saved" },
      { type: "callout", start: 3, end: 5, text: "Stop buying coffee" },
      { type: "emphasis", start: 6, end: 6.8, text: "SAVED" },
      { type: "number", start: 8, end: 9.5, text: "days", value: "30" },
      { type: "list", start: 14, end: 18, text: "Do this", items: ["Track", "Cut", "Save"] },
    ] as Graphic[],
    zooms: [{ start: 11, end: 12.4, scale: 1.24, style: "punch" }],
    emojis: [{ start: 12.8, end: 14, emoji: "fire" }],
    broll: [{ start: 18.6, end: 19.8, query: "coffee", layout: "full" }],
    words,
  };
  const ev = designSound({ edl: e });
  assert(ev.some((x) => x.why === "whip transition" && Math.abs(x.t - 5) < 0.01), "the whip cut has no whoosh on it");
  assert(ev.some((x) => x.kind === "countup") && ev.some((x) => x.kind === "number-land"), "numbers should count up and land");
  assert(ev.filter((x) => x.kind === "step").length === 3, "one rising step per list item");
  assert(ev.some((x) => x.why?.startsWith("zoom") && Math.abs(x.t - 11.1) < 0.05), "the zoom lands without a sound");
  assert(ev.some((x) => x.why?.startsWith("B-roll")), "the B-roll cutaway has no sound");
  assert(ev.some((x) => x.kind === "cash" || x.kind === "shutter"), "no sound for a word that has one (money, photo)");
  const deco = ev.filter((x) => (x.priority ?? 1) <= 1);
  for (const d of deco) assert(!ev.some((o) => o !== d && Math.abs(o.t - d.t) < 0.7), `a word sound at ${d.t.toFixed(2)}s crowds another effect`);
  return `${ev.length} effects for a 20 s talk (${[...new Set(ev.map((x) => x.kind))].join(", ")})`;
});
await test("enhance.plan", () => {
  const said = "I made my first ten thousand dollars with one simple idea. Most people never try it. Here is the secret nobody tells you about money and time.".split(" ");
  const words = said.map((text, i) => ({ text, start: 0.4 + i * 0.42, end: 0.4 + i * 0.42 + 0.36, assetId: "a1", src: 0.4 + i * 0.42 }));
  const keywords = planKeywords(words, ["ten thousand"], 12);
  assert(keywords.length >= 2, `only ${keywords.length} key words`);
  const e: EDL = { ...(edl as EDL), duration: 12, talking: true, shots: [mkShot("a1", 0, 12)], graphics: [{ type: "emphasis", start: 6, end: 6.8, text: "SECRET" }] as Graphic[], words, broll: undefined };
  const zooms = planZooms(e, words, new Set(keywords));
  assert(zooms.length >= 1, "no zooms planned");
  for (const z of zooms) assert(z.end - z.start >= 0.7 && z.scale <= 1.32 && z.end <= 12, `zoom ${JSON.stringify(z)} is out of bounds`);
  for (const a of zooms) for (const b of zooms) if (a !== b) assert(Math.abs(a.start - b.start) >= 3.1, "two zooms land too close together");
  const emojis = planEmojis(words, e.graphics, 12, { keywords: new Set(keywords) });
  assert(emojis.length >= 1, "no emojis on words that have one (money, idea, secret)");
  return `${keywords.length} key words, ${zooms.length} zooms, emojis: ${emojis.map((x) => x.emoji).join(", ")}`;
});
await test("enhance.render", async () => {
  if (!emojiAvailable()) return "skip: emoji images missing (npm run emoji:fetch)";
  const src = await clip("talk", "testsrc2=size=540x960:rate=30", VOICE_LIKE);
  const cut = await clip("coffee cup", "mandelbrot=size=540x960:rate=30", "anullsrc=r=48000:cl=stereo");
  const { assets } = await ingestFiles([src], 2);
  const id = assets[0]!.id;
  const words = ["Here", "is", "the", "money", "secret"].map((text, i) => ({ text, start: 0.5 + i * 0.8, end: 0.5 + i * 0.8 + 0.6, assetId: id, src: 0.5 + i * 0.8 }));
  const e: EDL = {
    ...(edl as EDL),
    width: 540,
    height: 960,
    fps: 30,
    duration: 5,
    shots: [mkShot(id, 0, 5)],
    graphics: [],
    music: null,
    beats: undefined,
    beatPulse: 0,
    design: undefined,
    talking: true,
    vibe: "talking",
    captions: { enabled: true, style: "bold" },
    words,
    keywords: [`${id}@2.9`],
    zooms: [{ start: 2.3, end: 3.6, scale: 1.24, style: "punch" }],
    emojis: [{ start: 2.9, end: 4.2, emoji: "money-bag" }],
    broll: [{ start: 1, end: 2.2, query: "coffee", layout: "full", file: cut, source: "local" }],
  };
  const out = path.join(dir, "enhanced.mp4");
  await renderEdl(e, assets, words, path.join(dir, "enh-job"), out);
  const qc = await inspectRender(out, { width: 540, height: 960, fps: 30, duration: 5 });
  assert(qc.status !== "fail", `quality check failed: ${qc.checks.filter((c) => c.status === "fail").map((c) => c.id).join(", ")}`);
  const frame = async (t: number) => {
    const f = path.join(dir, `frame-${t}.raw`);
    await ffmpeg(["-v", "error", "-ss", String(t), "-i", out, "-frames:v", "1", "-vf", "scale=16:16,format=gray", "-f", "rawvideo", f]);
    return readFile(f);
  };
  const [a, b] = [await frame(0.4), await frame(1.6)];
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff += Math.abs(a[i]! - b[i]!);
  assert(diff / a.length > 12, "the B-roll cutaway doesn't show");
  const log = e.sfxLog ?? [];
  assert(log.some((x) => x.why?.startsWith("zoom")) && log.some((x) => x.why?.startsWith("B-roll")) && log.some((x) => x.why?.startsWith("emoji")), "the zoom, emoji or cutaway has no sound");
  return `zoom, emoji, key word and B-roll rendered; ${log.length} effects; QC ${qc.status}`;
});
await test("edit.follow", () => {
  // Shots trimmed, moved or deleted by hand: each graphic stays on its footage (a callout keeps its words).
  const shot = (asset: string, inT: number, len: number): Shot => ShotSchema.parse({ assetId: asset, in: inT, out: inT + len, speed: 1, transitionIn: "cut" });
  const g = (type: Graphic["type"], start: number, end: number, text = "") => ({ type, start, end, text }) as Graphic;
  const before = [shot("a1", 0, 4), shot("a1", 10, 3), shot("a2", 0, 5)]; // on screen 0-4, 4-7, 7-12
  const graphics = [g("progress", 0, 12), g("hook", 0, 2, "hook"), g("callout", 4.5, 6, "two"), g("callout", 6.94, 8.44, "lead"), g("callout", 8, 9.5, "three"), g("cta", 10, 12, "end")];
  const at = (gs: Graphic[], text: string) => gs.find((x) => x.text === text);
  const near = (a: number | undefined, b: number) => a !== undefined && Math.abs(a - b) < 0.002;
  // Shot 1 loses 0.4 s at its end: everything after it moves 0.4 s earlier with its footage.
  const trim = followShots(graphics, before, [shot("a1", 0, 3.6), before[1]!, before[2]!]);
  assert(near(at(trim, "two")?.start, 4.1) && near(at(trim, "three")?.start, 7.6), `after a 0.4 s trim the callouts should start at 4.1 and 7.6 s, not ${at(trim, "two")?.start} and ${at(trim, "three")?.start}`);
  assert(at(trim, "hook")?.start === 0 && near(at(trim, "end")?.end, 11.6) && near(trim.find((x) => x.type === "progress")?.end, 11.6), "the hook should stay at the opening and the end card and progress bar end with the video");
  // The footage under a callout's lead-in is trimmed away: it keeps its lead-in to the next shot.
  const tail = followShots(graphics, before, [before[0]!, shot("a1", 10, 2.6), before[2]!]);
  assert(near(at(tail, "lead")?.start, 6.54), `a callout 0.06 s before a cut should stay 0.06 s before it, at 6.54 s, not ${at(tail, "lead")?.start}`);
  // Shot 3 moved to the front: its callout goes with it, and the rest move along.
  const moved = followShots(graphics, before, [before[2]!, before[0]!, before[1]!]);
  assert(near(at(moved, "three")?.start, 1) && near(at(moved, "two")?.start, 9.5), `after a move the callouts should start at 1 and 9.5 s, not ${at(moved, "three")?.start} and ${at(moved, "two")?.start}`);
  // Shot 2 deleted: its callout goes with it.
  const cut = followShots(graphics, before, [before[0]!, before[2]!]);
  assert(!at(cut, "two") && near(at(cut, "three")?.start, 5), "a callout on a deleted shot should go, and the next one move up");
  // An effect changed on a shot: nothing moves.
  assert(followShots(graphics, before, before.map((s) => ({ ...s, effect: "zoom_in" as const }))) === graphics, "a change that keeps every shot's timing should leave the text alone");
  return "a trim, a move and a delete keep each callout on its footage (lead-ins kept); the hook, end card and progress bar stay put; text on deleted footage goes";
});

await test("mcp.ops", () => {
  // An agent's exact edits (MCP kivoedit_edit_timeline): cuts by time, kept ranges and tightened pauses land on the
  // right footage, and graphics need their fields.
  const shot = (asset: string, inT: number, len: number, sound = true): Shot => ShotSchema.parse({ assetId: asset, in: inT, out: inT + len, speed: 1, transitionIn: "cut", keepAudio: sound });
  const word = (text: string, start: number, end: number): TimelineWord => ({ text, start, end, assetId: "a1", src: start });
  const tl = {
    versionId: "v_test",
    duration: 12,
    width: 1080,
    height: 1920,
    shots: [shot("a1", 0, 4), shot("a1", 10, 3), shot("a2", 0, 5, false)], // on screen 0-4, 4-7, 7-12
    graphics: [{ type: "callout", start: 8, end: 9.5, text: "three" }] as Graphic[],
    words: [word("Hello", 0.2, 0.5), word("um,", 0.6, 0.9), word("world", 1.0, 1.3), word("again", 2.5, 2.9)],
    sources: [{ id: "a1", name: "talk.mp4", duration: 20 }, { id: "a2", name: "broll.mp4", duration: 6 }],
  } as unknown as EditableTimeline;
  const near = (a: number | undefined, b: number) => a !== undefined && Math.abs(a - b) < 0.002;
  const spans = (shots: Shot[] | undefined) => (shots ?? []).map((x) => `${x.assetId} ${+x.in.toFixed(3)}-${+x.out.toFixed(3)}`).join(", ");
  const refused = (ops: TimelineOp[], re: RegExp) => {
    try {
      applyOps(tl, ops);
    } catch (e) {
      assert(e instanceof HttpError && e.status === 400 && re.test(e.message), `expected a 400 matching ${re}, got: ${e instanceof Error ? e.message : String(e)}`);
      return;
    }
    throw new Error(`${JSON.stringify(ops)} should have been refused`);
  };

  // Tighten (default 0.3 s): the 1.2 s pause shrinks to 0.3 s, the "um" and the silent end go; shots without speech stay.
  const notes: string[] = [];
  const t = applyOps(tl, [{ op: "tighten" }], notes).shots!;
  assert(t.length === 5 && near(t[0]!.out, 0.6) && near(t[1]!.in, 0.9) && near(t[1]!.out, 1.45) && near(t[2]!.in, 2.35) && near(t[2]!.out, 3.05), `tighten should keep a1 0-0.6, 0.9-1.45 and 2.35-3.05, then shots 2 and 3, not ${spans(t)}`);
  assert(t[1]!.transitionIn === "cut" && t[3]!.in === 10 && t[3]!.out === 13 && t[4]!.assetId === "a2", "tightened pieces open on a hard cut and shots without speech stay as they were");
  assert(/3 pauses/.test(notes[0] ?? "") && /1 filler/.test(notes[0] ?? ""), `the note should count 3 pauses and 1 filler: "${notes[0]}"`);
  // A longer max_pause keeps the 1.2 s pause; only the filler and the end go.
  const loose = applyOps(tl, [{ op: "tighten", max_pause: 1.5 }]).shots!;
  assert(loose.length === 4 && near(loose[1]!.in, 0.9) && near(loose[1]!.out, 3.65), `max_pause 1.5 should keep 0.9-3.65 s, not ${spans(loose)}`);
  refused([{ op: "tighten", shots: [2] }], /Nothing to tighten/);

  // Cut 4.5-5.5 s: the middle of shot 2 (its clip's 10.5-11.5 s) goes, the rest of it stays either side.
  const c = applyOps(tl, [{ op: "cut_range", start: 4.5, end: 5.5 }]).shots!;
  assert(c.length === 4 && near(c[1]!.out, 10.5) && near(c[2]!.in, 11.5) && c[2]!.transitionIn === "cut", `cutting 4.5-5.5 s should split shot 2 at its clip's 10.5 and 11.5 s, not ${spans(c)}`);
  // Keep 0-3 and 8-12 s: shot 1 loses its last second, shot 2 goes, shot 3 starts a second later.
  const k = applyOps(tl, [{ op: "keep_ranges", ranges: [{ start: 8, end: 12 }, { start: 0, end: 3 }] }]).shots!;
  assert(spans(k) === "a1 0-3, a2 1-5", `keeping 0-3 and 8-12 s should leave a1 0-3, a2 1-5, not ${spans(k)}`);
  refused([{ op: "keep_ranges", ranges: [{ start: 20, end: 30 }] }], /hold no footage/);
  refused([{ op: "cut_range", start: 0, end: 12 }], /every shot/);

  // Format, a new track, and graphics by their fields.
  assert(applyOps(tl, [{ op: "set_format", format: "1:1" }]).aspect === "1:1", "set_format should set the format");
  const music = applyOps(tl, [{ op: "set_audio", new_track: true }]).music;
  assert(music?.enabled === true && music.reroll === true, "new_track should turn music on with a new track");
  refused([{ op: "add_text", type: "number", text: "saved", start: 1, end: 3 }], /needs a value/);
  refused([{ op: "add_text", type: "list", text: "What to pack", start: 1, end: 3 }], /needs 1 to 5 items/);
  refused([{ op: "add_text", type: "hook", text: " ", start: 0, end: 2 }], /needs text/);
  refused([{ op: "edit_text", text_index: 1, type: "number" }], /needs a value/);
  const g = applyOps(tl, [{ op: "add_text", type: "list", text: "What to pack", items: ["Passport", " ", "Charger"], start: 1, end: 3 }, { op: "edit_text", text_index: 1, type: "number", value: "$5,000" }]).graphics!;
  assert(g.length === 2 && g[0]!.type === "number" && g[0]!.value === "$5,000" && g[1]!.items?.join("/") === "Passport/Charger", `graphics should be the edited number and the new list, not ${JSON.stringify(g)}`);

  // A graphic the render would leave out is refused with the reason: the hook owns the opening, one centre graphic at a time.
  const hooked = { ...tl, graphics: [{ type: "hook", start: 0, end: 1.5, text: "Watch this" }, ...tl.graphics] as Graphic[] } as EditableTimeline;
  const hookRefusal = (() => {
    try {
      applyOps(hooked, [{ op: "add_text", type: "number", value: "10K", text: "views", start: 0.5, end: 2.5 }]);
    } catch (e) {
      return e instanceof HttpError ? e.message : String(e);
    }
    return "accepted";
  })();
  assert(/hook owns the opening until 1\.5 s\. Start it at 1\.5 s or later/.test(hookRefusal), `a number during the hook should be refused with where to put it, not: ${hookRefusal}`);
  refused([{ op: "add_text", type: "emphasis", text: "BOOM", start: 3, end: 4 }, { op: "add_text", type: "number", value: "3", text: "tips", start: 3.5, end: 5 }], /only one centre graphic/);
  const placed = applyOps(hooked, [{ op: "add_text", type: "number", value: "10K", text: "views", start: 2, end: 3.5 }]).graphics!;
  assert(placed.some((x) => x.type === "number" && x.start === 2), "a number after the hook should be placed as asked");

  // A cut that leaves less than 0.2 s of a shot takes that sliver too, and says so.
  const sliverNotes: string[] = [];
  const sl = applyOps(tl, [{ op: "cut_range", start: 4.1, end: 6.9 }], sliverNotes).shots!;
  assert(spans(sl) === "a1 0-4, a2 0-5" && /0\.2 s more: what was left of shot 2/.test(sliverNotes[0] ?? ""), `cutting 4.1-6.9 s should take all of shot 2 and say why, not ${spans(sl)} / "${sliverNotes[0]}"`);
  return "tighten shortens pauses to max_pause and cuts fillers, cut and keep ranges land on the right footage (slivers reported), graphics need their fields and must fit";
});

await test("mcp.frames", async () => {
  // What an agent sees with kivoedit_get_frames: small JPEGs read straight from the render at the times asked.
  const file = await clip("frames", PATTERN, VOICE_LIKE, undefined, 3);
  const frames = await Promise.all([0.5, 1.5, 2.9].map((t) => grabFrame(file, t)));
  const size = (b: Buffer) => {
    for (let i = 2; i + 9 < b.length; ) {
      if (b[i] !== 0xff) {
        i++;
        continue;
      }
      const m = b[i + 1]!;
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return `${b.readUInt16BE(i + 7)}x${b.readUInt16BE(i + 5)}`;
      i += 2 + b.readUInt16BE(i + 2);
    }
    return "unknown";
  };
  for (const [i, jpeg] of frames.entries()) {
    assert(jpeg[0] === 0xff && jpeg[1] === 0xd8, `frame ${i + 1} should be a JPEG`);
    assert(size(jpeg) === "360x640", `frame ${i + 1} should be 360x640 (640 on the long side), not ${size(jpeg)}`);
    assert(jpeg.length < 150_000, `frame ${i + 1} should be small, not ${Math.round(jpeg.length / 1024)} KB`);
  }
  assert(!frames[0]!.equals(frames[2]!), "frames at different times should differ");
  return `3 frames at 360x640, ${Math.round(frames.reduce((n, f) => n + f.length, 0) / frames.length / 1024)} KB each on average`;
});

await test("mcp.oauth", async () => {
  // One-click MCP sign-in (lib/oauth.ts): stateless signed client ids and codes, PKCE S256, exact redirects, one use.
  const { createHash, randomBytes } = await import("node:crypto");
  return withEnv({ BETTER_AUTH_SECRET: "test-secret-for-oauth-check" }, () => {
    const origin = "https://kivoedit.test";
    // Redirect address rules.
    for (const ok of ["https://claude.ai/api/mcp/auth_callback", "http://localhost:53682/callback", "http://127.0.0.1:9/cb", "http://[::1]:8080/cb"]) assert(redirectUriProblem(ok) === null, `${ok} should be allowed`);
    for (const bad of ["http://evil.example/cb", "https://claude.ai/cb#frag", "javascript:alert(1)", "cursor://x/cb", "https://user:pw@claude.ai/cb", "not a url", "", `https://a.b/${"x".repeat(2001)}`]) assert(redirectUriProblem(bad) !== null, `${bad.slice(0, 40)} should be refused`);
    // Registration.
    const reg = registerClient({ client_name: "Claude\u202e\u0007", redirect_uris: ["https://claude.ai/api/mcp/auth_callback"], token_endpoint_auth_method: "none" });
    assert(reg.ok, "registration should pass");
    if (!reg.ok) return;
    assert(reg.client.name === "Claude", `control and bidi characters should be stripped from the name, got ${JSON.stringify(reg.client.name)}`);
    assert(!registerClient({ redirect_uris: ["http://evil.example/cb"] }).ok, "a plain-http redirect on another host should be refused");
    assert(!registerClient({ redirect_uris: [] }).ok && !registerClient({}).ok && !registerClient("x").ok, "missing redirect_uris should be refused");
    assert(!registerClient({ redirect_uris: Array.from({ length: 11 }, (_, i) => `https://a.b/${i}`) }).ok, "more than 10 redirect_uris should be refused");
    assert(!registerClient({ redirect_uris: ["https://a.b/cb"], grant_types: ["client_credentials"] }).ok, "a client without authorization_code should be refused");
    const nameless = registerClient({ redirect_uris: ["https://a.b/cb"] });
    assert(nameless.ok && nameless.client.name === "MCP app" && clientFromId(nameless.clientId)?.name === "MCP app", "a nameless client should be called MCP app");
    // Tampered client ids.
    const [body, mac] = reg.clientId.split(".");
    // Change the first character (all six bits count) so the signature really differs.
    const flip = (s: string) => `${s[0] === "A" ? "B" : "A"}${s.slice(1)}`;
    const forged = Buffer.from(JSON.stringify({ v: 1, n: "Claude", r: ["https://evil.example/cb"], t: 1 })).toString("base64url");
    assert(clientFromId(`${forged}.${mac}`) === null, "a client id with a swapped body should be refused");
    assert(clientFromId(`${body}.${flip(mac!)}`) === null, "a client id with a changed signature should be refused");
    const lastBits = (s: string) => `${s.slice(0, -1)}${"AEIMQUYcgkosw048".includes(s.at(-1)!) ? String.fromCharCode(s.charCodeAt(s.length - 1) + 1) : s.at(-1)}`;
    assert(lastBits(mac!) === mac || clientFromId(`${body}.${lastBits(mac!)}`) === null, "a signature differing only in unused bits should be refused");
    assert(clientFromId(`${body}.${mac}.x`) === null && clientFromId(body) === null, "malformed client ids should be refused");
    assert(withEnvSync({ BETTER_AUTH_SECRET: "another-secret" }, () => clientFromId(reg.clientId)) === null, "a client id signed with another secret should be refused");
    // The authorization request.
    const verifier = randomBytes(32).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const params = { response_type: "code", client_id: reg.clientId, redirect_uri: "https://claude.ai/api/mcp/auth_callback", state: "st4te", code_challenge: challenge, code_challenge_method: "S256", resource: `${origin}/api/mcp` };
    const good = checkAuthRequest(params, origin);
    assert(good.ok, "a complete request should pass");
    if (!good.ok) return;
    const shown = (p: Record<string, string>) => { const c = checkAuthRequest(p, origin); return !c.ok && "show" in c; };
    const back = (p: Record<string, string>, error: string) => { const c = checkAuthRequest(p, origin); return !c.ok && "redirect" in c && new URL(c.redirect).searchParams.get("error") === error && new URL(c.redirect).searchParams.get("state") === "st4te" && new URL(c.redirect).origin === "https://claude.ai"; };
    assert(shown({ ...params, client_id: `${forged}.${mac}` }), "a forged client should get an error page, never a redirect");
    assert(shown({ ...params, redirect_uri: "https://evil.example/cb" }), "an unregistered redirect should get an error page, never a redirect");
    assert(back({ ...params, code_challenge_method: "plain" }, "invalid_request"), "plain PKCE should go back as invalid_request");
    assert(back({ ...params, code_challenge_method: "" }, "invalid_request") && back({ ...params, code_challenge: "" }, "invalid_request"), "missing PKCE should go back as invalid_request");
    assert(back({ ...params, response_type: "token" }, "unsupported_response_type"), "the implicit flow should be refused");
    assert(back({ ...params, resource: "https://other.example/api/mcp" }, "invalid_target"), "a token for another server should be refused");
    assert(checkAuthRequest({ ...params, redirect_uri: "" }, origin).ok, "with one registered redirect the request may leave it out");
    // Codes.
    const now = Date.now();
    const code = issueCode("u_test", good.req, now);
    const redeem = (p: Partial<Record<"code" | "client_id" | "redirect_uri" | "code_verifier", string>>, at = now + 1000) => redeemCode({ code, client_id: reg.clientId, redirect_uri: params.redirect_uri, code_verifier: verifier, ...p }, at);
    const err = (r: ReturnType<typeof redeemCode>) => (r.ok ? "ok" : r.error);
    assert(err(redeem({ code_verifier: randomBytes(32).toString("base64url") })) === "invalid_grant", "a wrong verifier should be refused");
    assert(err(redeem({ code_verifier: "" })) === "invalid_request", "a missing verifier should be refused");
    assert(err(redeem({ redirect_uri: "https://claude.ai/other" })) === "invalid_grant", "a different redirect should be refused");
    const other = registerClient({ client_name: "Other", redirect_uris: ["https://claude.ai/api/mcp/auth_callback"] });
    assert(other.ok && err(redeem({ client_id: other.clientId })) === "invalid_grant", "a code taken to another client should be refused");
    assert(err(redeem({ client_id: `${forged}.${mac}` })) === "invalid_client", "a forged client at the token endpoint should be refused");
    const [cb, cm] = code.split(".");
    assert(err(redeem({ code: `${cb}.${flip(cm!)}` })) === "invalid_grant" && err(redeem({ code: `${flip(cb!)}.${cm}` })) === "invalid_grant", "a tampered code should be refused");
    assert(err(redeem({ code: reg.clientId })) === "invalid_grant", "a client id should never pass as a code");
    assert(err(redeem({}, now + CODE_TTL_MS + 1)) === "invalid_grant", "an expired code should be refused");
    const used = redeem({});
    assert(used.ok && used.userId === "u_test" && used.client.name === "Claude", "the right code should give the person and the app");
    assert(err(redeem({})) === "invalid_grant", "a code should work only once");
    // Discovery.
    const meta = authServerMetadata(origin);
    assert(meta.issuer === origin && meta.code_challenge_methods_supported.join() === "S256" && meta.token_endpoint_auth_methods_supported.join() === "none" && meta.registration_endpoint.startsWith(origin), "the server metadata should say PKCE S256, public clients and registration");
    assert(protectedResourceMetadata(origin).resource === `${origin}/api/mcp` && resourceMetadataUrl(origin) === `${origin}/.well-known/oauth-protected-resource/api/mcp`, "the MCP endpoint should point to its own metadata");
    return "redirect rules, registration, forged and tampered ids and codes, PKCE S256 only, wrong redirect or client, expiry and one use all checked";
  });
});

/* ------------------------------ KivoEdit's AI editor (offline: stand-in Claude answers, nothing is billed) ------------------------------ */
let toolIds = 0;
/** A Claude answer that calls these tools, in order. */
const toolTurn = (...calls: Array<[name: string, input?: Record<string, unknown>]>) =>
  claudeReply("", { stop_reason: "tool_use", content: calls.map(([name, input = {}]) => ({ type: "tool_use", id: `toolu_offline_${++toolIds}`, name, input })) });
/** The AI editor's requests (they carry its finish tool) get these answers in order, the last one again after that; any other request to Claude fails. */
function scriptClaude(fake: ReturnType<typeof fakeAiApis>, turns: unknown[]) {
  let i = 0;
  fake.answer((api, body) => {
    const editor = api === "claude" && Array.isArray(body.tools) && (body.tools as Array<{ name?: string }>).some((t) => t.name === "finish");
    return editor ? { json: turns[Math.min(i++, turns.length - 1)] } : { status: 500, json: { type: "error", error: { type: "api_error", message: "offline" } } };
  });
}
/** The AI editor's requests among those recorded. */
const editorCalls = (fake: ReturnType<typeof fakeAiApis>) => fake.calls.filter((c) => JSON.stringify(c.body.tools ?? []).includes('"finish"'));
type SentBlock = { type?: string; text?: string; is_error?: boolean; content?: string | SentBlock[] };
/** A request's last message (what it sent back) as blocks. */
function lastBlocks(body: Record<string, unknown>): SentBlock[] {
  const c = (body.messages as Array<{ content: string | SentBlock[] }>).at(-1)?.content;
  return typeof c === "string" ? [{ type: "text", text: c }] : (c ?? []);
}
/** A request's last message as JSON, image data left out. */
const lastText = (body: Record<string, unknown>) => JSON.stringify(lastBlocks(body)).replace(/"data":"[^"]*"/g, '"data":"…"');
/** The tool results a request sent back, in order: their text (an image as [image]) and whether each was refused. */
const resultsSent = (body: Record<string, unknown>) =>
  lastBlocks(body)
    .filter((b) => b.type === "tool_result")
    .map((b) => ({ error: Boolean(b.is_error), text: typeof b.content === "string" ? b.content : (b.content ?? []).map((x) => (x.type === "text" ? (x.text ?? "") : `[${x.type}]`)).join("\n") }));

await test("agent.loop", () =>
  withEnv({ ...AI_DEFAULTS, ANTHROPIC_API_KEY: "sk-ant-offline-agent-loop" }, async () => {
    // Cached prompt tokens: written at 1.25 times the input price, read at a tenth on Haiku and a twentieth on Sonnet.
    const near = (a: number, b: number) => Math.abs(a - b) < 1e-12;
    assert(near(claudeCost("claude-haiku-5-5", 1000, 0, { write: 10_000, read: 50_000 }), (1000 * 0.1 + 10_000 * 0.125 + 50_000 * 0.01) / 1e6), "Haiku: the cache is written at 1.25 times and read at a tenth of the input price");
    assert(near(claudeCost("claude-sonnet-5-5", 0, 0, { read: 1e6 }), 0.1), "Sonnet should read 1M cached tokens for $0.10");
    assert(near(claudeCost("claude-haiku-5-5", 1000, 0, { read: 100_000 }), ((1000 * 0.1 + 100_000 * 0.01) * 5) / 1e6), "a Haiku prompt over 100K tokens, cached ones counted, bills at five times");
    const fake = fakeAiApis();
    try {
      const tools: AgentTool[] = ["look", "finish"].map((name) => ({ name, description: `${name}.`, input_schema: { type: "object", properties: {} } }));
      const go = (turns: unknown[], limits: Partial<AgentLimits> = {}) => {
        scriptClaude(fake, turns);
        const messages: AgentMessage[] = [{ role: "user", content: "Make the change." }];
        const ran: string[] = [];
        const usage = newUsage();
        const run = runAgent<string>(
          {
            model: "claude-haiku-5-5",
            system: "You edit videos.",
            tools,
            effort: "low",
            limits: { steps: 4, ms: 60_000, usd: 1, ...limits },
            usage,
            act: async (calls) => {
              ran.push(...calls.map((c) => c.name));
              return { results: calls.map((c) => ({ type: "tool_result" as const, tool_use_id: c.id, content: `${c.name} ok` })), done: calls.some((c) => c.name === "finish") ? "finished" : undefined };
            },
          },
          messages,
        );
        return { run, messages, ran, usage };
      };
      const stop = (p: Promise<unknown>) => p.then(() => "finished", (e: unknown) => (e instanceof AgentStopped ? e.why : `error: ${e instanceof Error ? e.message : String(e)}`));

      // 1. Look, then finish: each answer goes back exactly as it came, with its tools' results; the prompt and the
      // conversation are cached, and cache writes and reads are priced as such.
      const turns = [{ ...toolTurn(["look"]), usage: { input_tokens: 200, output_tokens: 100, cache_creation_input_tokens: 2000, cache_read_input_tokens: 10_000 } }, toolTurn(["finish"])];
      const a = go(turns);
      const done = await a.run;
      assert(done.done === "finished" && done.steps === 2 && a.ran.join() === "look,finish" && fake.calls.length === 2, `ran ${a.ran.join()} in ${done.steps} steps and ${fake.calls.length} requests`);
      const body = fake.calls[1]!.body;
      assert(at(body, "cache_control", "type") === "ephemeral" && at(body, "system", "0", "cache_control", "type") === "ephemeral", "the system prompt and the conversation should be cached");
      assert(at(body, "tool_choice", "type") === "auto" && at(body, "thinking", "type") === "adaptive" && at(body, "output_config", "effort") === "low", `settings sent: ${JSON.stringify([body.tool_choice, body.thinking, body.output_config])}`);
      assert(!("temperature" in body) && !("top_p" in body), "no sampling settings: this API version rejects them");
      const sent = body.messages as Array<{ role: string; content: unknown }>;
      assert(sent.length === 3 && sent[1]!.role === "assistant" && JSON.stringify(sent[1]!.content) === JSON.stringify(turns[0]!.content), "Claude's answer should go back exactly as it came");
      assert(resultsSent(body).map((x) => x.text).join() === "look ok", `results sent: ${JSON.stringify(resultsSent(body))}`);
      const usd = (200 * 0.1 + 2000 * 0.125 + 10_000 * 0.01 + 100 * 0.5 + 1200 * 0.1 + 80 * 0.5) / 1e6;
      assert(a.usage.claudeInputTokens === 12_200 + 1200 && near(a.usage.claudeUsd, usd), `counted ${a.usage.claudeInputTokens} tokens and $${a.usage.claudeUsd}, not 13400 and $${usd}`);

      // 2. Out of steps: the last one says so, then it stops.
      const many = go([toolTurn(["look"])], { steps: 3 });
      assert((await stop(many.run)) === "steps" && fake.calls.length === 3, `out of steps after ${fake.calls.length} requests`);
      assert(lastText(fake.calls[2]!.body).includes("This is your last step") && !lastText(fake.calls[1]!.body).includes("last step"), "only the last step should say it's the last");
      // 3. Over its cost limit: no more requests. Out of time: none at all.
      const costly = go([toolTurn(["look"])], { usd: 0.0001 });
      assert((await stop(costly.run)) === "cost" && fake.calls.length === 1, `over its cost limit after ${fake.calls.length} requests`);
      const late = go([toolTurn(["look"])], { ms: 0 });
      assert((await stop(late.run)) === "time" && fake.calls.length === 0, "out of time before it starts: no request");
      // 4. Claude declines, or its answer is cut off: the tools it asked for don't run.
      const declined = go([claudeReply("", { stop_reason: "refusal", stop_details: { type: "refusal", category: "cyber" } })]);
      assert((await stop(declined.run)) === "refusal" && !declined.ran.length, "a refusal should stop it");
      const cutOff = go([{ ...toolTurn(["look"]), stop_reason: "max_tokens" }]);
      assert((await stop(cutOff.run)) === "cut_off" && !cutOff.ran.length, "a cut-off answer's tools shouldn't run");
      // 5. An answer in words: one nudge to use the tools, then it stops.
      const idle = go([claudeReply("I would cut the intro.")]);
      assert((await stop(idle.run)) === "idle" && fake.calls.length === 2 && lastText(fake.calls[1]!.body).includes("Use your tools"), `answered in words: ${fake.calls.length} requests`);
      // 6. Another model took over mid-answer: only what came after the hand-over runs; the call before it is answered.
      const handed = go([
        claudeReply("", {
          stop_reason: "tool_use",
          content: [
            { type: "tool_use", id: "toolu_before", name: "look", input: {} },
            { type: "fallback", from: { model: "claude-haiku-5-5" }, to: { model: "claude-haiku-4-5" } },
            { type: "tool_use", id: "toolu_after", name: "finish", input: {} },
          ],
        }),
      ]);
      const h = await handed.run;
      const back = JSON.stringify(handed.messages.at(-1)!.content);
      assert(h.done === "finished" && handed.ran.join() === "finish" && back.includes("toolu_before") && back.includes("Not run"), `after a hand-over it ran ${handed.ran.join()} and sent ${back.slice(0, 200)}`);
      return "tools in a loop with the prompt cached; stops on steps, cost, time, a refusal, a cut-off answer or words alone; after a hand-over only the new model's calls run";
    } finally {
      fake.restore();
    }
  }),
);

await test("agent.editor", () =>
  withEnv({ ...AI_DEFAULTS, ANTHROPIC_API_KEY: "sk-ant-offline-agent-editor" }, async () => {
    // A 12 s talking clip cut in three shots of 4 s, with a long pause and an "um" after the first sentence.
    const file = await clip("editor-talk", PATTERN, VOICE_LIKE, undefined, 12);
    const said: Array<[string, number]> = [
      ["So", 0.3], ["here", 0.7], ["is", 1.1], ["the", 1.5], ["thing.", 1.9],
      ["Um,", 3.6], ["most", 4.1], ["people", 4.5], ["quit", 4.9], ["too", 5.3], ["early.", 5.7],
      ["They", 6.4], ["stop", 6.8], ["right", 7.2], ["before", 7.6], ["it", 8.0], ["works.", 8.4],
      ["Keep", 9.2], ["going", 9.6], ["for", 10.0], ["one", 10.4], ["more", 10.8], ["week.", 11.2],
    ];
    const words = said.map(([text, start]) => ({ text, start, end: Number((start + 0.35).toFixed(2)) }));
    const previous = {
      version: 1,
      width: 1080,
      height: 1920,
      fps: 30,
      duration: 12,
      shots: [[0, 4], [4, 8], [8, 12]].map(([a, b]) => ShotSchema.parse({ assetId: "a1", in: a, out: b, keepAudio: true })),
      graphics: [{ type: "hook", start: 0, end: 2, text: "Don't quit yet" }] as Graphic[],
      accent: "#FFD400",
      sfx: false,
      music: null,
      originalAudioVolume: 1,
      captions: { enabled: true, style: "bold", position: "bottom" },
      watermark: false,
      planner: "ai",
      title: "Keep going",
      talking: true,
      words: words.map((w) => ({ ...w, assetId: "a1", src: w.start })),
      sources: [{ id: "a1", name: "talk.mp4", duration: 12, width: 1080, height: 1920, hasAudio: true }],
    } as EDL;
    const options = EditOptionsSchema.parse({ vibe: "hype", length: 30, animation: "medium", captions: { enabled: true, style: "bold" }, music: "original" });
    const asset = { id: "a1", path: file, name: "talk.mp4", duration: 12, width: 1080, height: 1920, fps: 30, hasAudio: true, hdr: false } as Asset;
    const analysis = {
      assetId: "a1",
      sha256: "offline",
      source: "heuristic",
      summary: "Someone talking to camera about not giving up.",
      hasSpeech: true,
      segments: [{ id: "a1-1", assetId: "a1", start: 0, end: 12, description: "Talking to camera", tags: ["talking"], interest: 0.6, quality: 0.8, motion: 0.2, hasSpeech: true, bestMoment: 1 }],
      words,
    } as unknown as ClipAnalysis;
    const statuses: string[] = [];
    const editor = (instruction: string, part?: { from: number; to: number }, prev: EDL = previous, opts: EditOptions = options) =>
      new AiEditor({ model: "claude-haiku-5-5", instruction, part, previous: prev, options: opts, assets: [asset], analyses: [analysis], sources: previous.sources!, usage: newUsage(), onStatus: (m) => statuses.push(m) });
    const span = (o: { kind: string; edit?: { shots?: Shot[] } } | null) => (o?.edit?.shots ?? []).map((s) => `${s.in}-${s.out}`).join(", ");
    const brief = (c: { body: Record<string, unknown> }) => String(at(c.body, "messages", "0", "content", "0", "text") ?? "");
    const fake = fakeAiApis();
    try {
      // 1. It reads what's said and looks at the footage, cuts the pause and the "um" on word boundaries, and finishes.
      scriptClaude(fake, [toolTurn(["get_transcript"], ["get_frames", { times: [1, 5] }], ["cut_range", { start: 2.25, end: 4.1 }]), toolTurn(["finish", { reply: "Cut the pause and the um." }])]);
      const cut = editor("cut the pause and the um after the first line");
      const out = await cut.edit();
      assert(out.kind === "edit" && out.reply === "Cut the pause and the um.", `outcome ${JSON.stringify(out).slice(0, 200)}`);
      assert(span(out) === "0-2.25, 4.1-8, 8-12", `the cut should land on the word boundaries, got ${span(out)}`);
      const first = brief(fake.calls[0]!);
      assert(first.includes('The creator asks: "cut the pause') && first.includes("(Um,)") && first.includes("Uploaded clips:") && first.includes("Timeline:"), `the first message: ${first.slice(0, 300)}`);
      const r1 = resultsSent(fake.calls[1]!.body);
      assert(r1.length === 3 && !r1.some((x) => x.error), `results: ${JSON.stringify(r1).slice(0, 300)}`);
      assert(r1[0]!.text.includes("(Um,)") && r1[0]!.text.includes("2.25–3.60"), `the transcript should mark the filler and the pause: ${r1[0]!.text.slice(0, 300)}`);
      assert((r1[1]!.text.match(/\[image\]/g) ?? []).length === 2 && r1[1]!.text.includes("footage only"), `two frames of the footage: ${r1[1]!.text.slice(0, 200)}`);
      assert(r1[2]!.text.startsWith("Applied") && r1[2]!.text.includes("The timeline now:"), `the cut's result: ${r1[2]!.text.slice(0, 200)}`);
      assert(["Reading what's said", "Looking at the video", "Wrapping up"].every((s) => statuses.includes(s)) && statuses.some((s) => s.startsWith("Cutting")), `statuses: ${statuses.join(" | ")}`);

      // 2. The check after the render sees frames of it, with what's on screen there; all right, so nothing renders again.
      scriptClaude(fake, [toolTurn(["finish", { reply: "Cut the pause and the um." }])]);
      const same = await cut.review(file);
      const shown = lastText(fake.calls[0]!.body);
      assert(same === null, "nothing changed in the check, so nothing should render again");
      assert((shown.match(/"type":"image"/g) ?? []).length >= 3 && shown.includes("Check it like an editor") && shown.includes("(hook) on screen") && !shown.includes("footage only"), `the check: ${shown.slice(0, 400)}`);
      const log = cut.report();
      assert(log.steps.length === 3 && log.usd > 0 && log.outcome?.kind === "edit", `the log: ${JSON.stringify(log).slice(0, 200)}`);

      // 3. A check that fixes something: the fix renders again, with its reply.
      scriptClaude(fake, [
        toolTurn(["cut_range", { start: 2.25, end: 4.1 }]),
        toolTurn(["finish", { reply: "Cut the pause." }]),
        toolTurn(["edit_text", { text_index: 1, text: "Don't quit" }]),
        toolTurn(["finish", { reply: "Cut the pause and shortened the title." }]),
      ]);
      const fixer = editor("cut the pause");
      await fixer.edit();
      const fixed = await fixer.review(file);
      assert(fixed?.reply === "Cut the pause and shortened the title." && fixed.edit.graphics?.some((g) => g.text === "Don't quit") && span({ kind: "edit", edit: fixed.edit }) === "0-2.25, 4.1-8, 8-12", `the fix: ${JSON.stringify(fixed)?.slice(0, 300)}`);

      // 4. A refused edit: nothing from its step applies, it can't finish that step, and a call missing a field is refused too.
      scriptClaude(fake, [
        toolTurn(["delete_shot", { shot: 9 }], ["add_text", { type: "callout", text: "Keep going", start: 9.5, end: 11 }], ["finish", { reply: "Done." }]),
        toolTurn(["cut_range", { start: 5 }]),
        toolTurn(["delete_shot", { shot: 3 }]),
        toolTurn(["finish", { reply: "Removed the last shot." }]),
      ]);
      const del = await editor("remove the last shot").edit();
      const refused = resultsSent(fake.calls[1]!.body);
      assert(refused[0]?.error && refused[0].text.includes("Nothing from this step was applied") && refused[1]?.error && refused[1].text.startsWith("Not applied") && refused[2]?.error && refused[2].text.startsWith("Not finished"), `a refused step: ${JSON.stringify(refused)}`);
      const missing = resultsSent(fake.calls[2]!.body);
      assert(missing[0]?.error && missing[0].text.startsWith("Invalid cut_range"), `a call missing a field: ${JSON.stringify(missing)}`);
      assert(del.kind === "edit" && span(del) === "0-4, 4-8" && !del.edit.graphics?.some((g) => g.text === "Keep going"), `only the fixed step applies: ${JSON.stringify(del).slice(0, 300)}`);

      // 5. A selected part: shots or text outside it, whole-video settings and a restyle are refused; a change inside it is made.
      scriptClaude(fake, [
        toolTurn(["delete_shot", { shot: 1 }]),
        toolTurn(["set_captions", { enabled: false }]),
        toolTurn(["restyle", { look: "gilded", reply: "New look." }]),
        toolTurn(["add_text", { type: "callout", text: "Outside", start: 9, end: 10.5 }]),
        toolTurn(["trim_shot", { shot: 2, end: 7 }]),
        toolTurn(["finish", { reply: "Trimmed the end of shot 2." }]),
      ]);
      const part = await editor("trim the end of this shot", { from: 2, to: 2 }).edit();
      const why = [1, 2, 3, 4].map((k) => resultsSent(fake.calls[k]!.body)[0]);
      assert(why[0]?.error && why[0].text.includes("outside the selected part"), `deleting shot 1: ${why[0]?.text}`);
      assert(why[1]?.error && why[1].text.includes("set_captions changes the whole video"), `captions off: ${why[1]?.text}`);
      assert(why[2]?.error && why[2].text.includes("restyle changes the whole video"), `a restyle: ${why[2]?.text}`);
      assert(why[3]?.error && why[3].text.includes('text outside the selected part (it adds callout "Outside")'), `text after the part: ${why[3]?.text}`);
      assert(part.kind === "edit" && span(part) === "0-4, 4-7, 8-12", `the part: ${span(part)}`);
      assert(brief(fake.calls[0]!).includes("They selected shot 2 (4.0–8.0 s)"), "the first message should name the part");

      // 6. A request for another look: the settings go to the planners. One that can't be done: an answer, nothing to render.
      scriptClaude(fake, [toolTurn(["restyle", { look: "gilded", color_grade: "teal", reply: "Switched to the Gilded look with a teal grade." }])]);
      const re = await editor("make it look premium").edit();
      assert(re.kind === "restyle" && re.patch.design === "gilded" && re.patch.colorGrade === true && re.patch.fx?.grade === "teal", `restyle: ${JSON.stringify(re)}`);
      scriptClaude(fake, [toolTurn(["finish", { reply: "There's no dog in this video, so I left it as it is." }])]);
      const none = await editor("remove the dog").edit();
      assert(none.kind === "none" && none.reply.startsWith("There's no dog"), `nothing to do: ${JSON.stringify(none)}`);

      // 7. A cut, then the music off: the edit that renders, made in one go, plays the clips' own sound, as the editor saw.
      const scored = { ...previous, music: { trackId: "offline", title: "Offline", file: "offline.mp3", start: 0, volume: 1 }, shots: previous.shots.map((s) => ({ ...s, keepAudio: false })) } as unknown as EDL;
      const scoredOptions = { ...options, music: "auto" as const };
      scriptClaude(fake, [toolTurn(["delete_shot", { shot: 1 }]), toolTurn(["set_audio", { music: false }]), toolTurn(["finish", { reply: "Cut the first shot and turned the music off." }])]);
      const quiet = await editor("cut the first shot and turn the music off", undefined, scored, scoredOptions).edit();
      const rendered = quiet.kind === "edit" ? deriveCut(scored, scoredOptions, quiet.edit, [{ id: "a1", duration: 12, hasAudio: true }]) : null;
      assert(rendered && rendered.music === null && rendered.shots.length === 2 && rendered.shots.every((s) => s.keepAudio), `music off after a cut: ${JSON.stringify(rendered?.shots.map((s) => [s.in, s.keepAudio]))}`);
      return `a cut on word boundaries after reading and looking; the check sees the render; refused steps apply nothing; a selected part is kept to; restyles and answers; ${log.steps.length} steps for $${log.usd}`;
    } finally {
      fake.restore();
    }
  }),
);

await test("agent.look-shows", () =>
  withEnv({ ...AI_DEFAULTS, ANTHROPIC_API_KEY: "sk-ant-offline-agent-look" }, async () => {
    // agent.editor's 12 s talking clip in a designed look, with no text (as the director leaves Headline's). Headline
    // locks the camera on the head and draws its own words, so some chat edits don't show in the video at all: the
    // editor is refused those, with the reason, and can't tell the creator about a change that won't show.
    const file = await clip("editor-talk", PATTERN, VOICE_LIKE, undefined, 12);
    const said: Array<[string, number]> = [
      ["So", 0.3], ["here", 0.7], ["is", 1.1], ["the", 1.5], ["thing.", 1.9],
      ["Um,", 3.6], ["most", 4.1], ["people", 4.5], ["quit", 4.9], ["too", 5.3], ["early.", 5.7],
      ["They", 6.4], ["stop", 6.8], ["right", 7.2], ["before", 7.6], ["it", 8.0], ["works.", 8.4],
      ["Keep", 9.2], ["going", 9.6], ["for", 10.0], ["one", 10.4], ["more", 10.8], ["week.", 11.2],
    ];
    const words = said.map(([text, start]) => ({ text, start, end: Number((start + 0.35).toFixed(2)) }));
    const asset = { id: "a1", path: file, name: "talk.mp4", duration: 12, width: 1080, height: 1920, fps: 30, hasAudio: true, hdr: false } as Asset;
    const analysis = {
      assetId: "a1",
      sha256: "offline",
      source: "heuristic",
      summary: "Someone talking to camera about not giving up.",
      hasSpeech: true,
      segments: [{ id: "a1-1", assetId: "a1", start: 0, end: 12, description: "Talking to camera", tags: ["talking"], interest: 0.6, quality: 0.8, motion: 0.2, hasSpeech: true, bestMoment: 1 }],
      words,
    } as unknown as ClipAnalysis;
    type Look = "headline" | "chrome" | "archive" | null;
    const inLook = (design: Look) => {
      const edl = {
        version: 1,
        width: 1080,
        height: 1920,
        fps: 30,
        duration: 12,
        shots: [[0, 4], [4, 8], [8, 12]].map(([a, b]) => ShotSchema.parse({ assetId: "a1", in: a, out: b, keepAudio: true })),
        graphics: [] as Graphic[],
        accent: "#FFD400",
        sfx: false,
        music: null,
        originalAudioVolume: 1,
        captions: { enabled: false, style: "impact", position: "bottom" },
        watermark: false,
        planner: "ai",
        title: "Keep going",
        talking: true,
        words: words.map((w) => ({ ...w, assetId: "a1", src: w.start })),
        sources: [{ id: "a1", name: "talk.mp4", duration: 12, width: 1080, height: 1920, hasAudio: true }],
        ...(design ? { design } : {}),
      } as EDL;
      const options = EditOptionsSchema.parse({ vibe: "hype", length: 30, animation: "medium", design: design ?? "none", captions: { enabled: false, style: "impact" }, music: "original" });
      return { edl, options };
    };
    const editor = (instruction: string, design: Look) => {
      const { edl, options } = inLook(design);
      return new AiEditor({ model: "claude-opus-5-5", instruction, previous: edl, options, assets: [asset], analyses: [analysis], sources: edl.sources!, usage: newUsage() });
    };
    const sentBack = (fake: ReturnType<typeof fakeAiApis>) => fake.calls.map((c) => resultsSent(c.body));
    const fake = fakeAiApis();
    try {
      // 1. "More zooms" in Headline. The editor is told the look's rules, its style notes and what it will draw; the
      //    automatic zooms and the punch-in are refused with the reason, so nothing renders and nothing is charged.
      scriptClaude(fake, [toolTurn(["set_finish", { zooms: true }], ["set_shot", { shot: 2, effect: "punch_in" }]), toolTurn(["finish", { reply: "Headline keeps the camera locked on your head, so it has no zooms." }])]);
      const zooms = await editor("more zooms", "headline").edit();
      const system = String(at(fake.calls[0]!.body, "system", "0", "text") ?? "");
      const first = String(at(fake.calls[0]!.body, "messages", "0", "content", "0", "text") ?? "");
      assert(system.includes("This video is in the Headline look") && system.includes("# Style notes: Headline") && system.includes("Design kit") && !system.includes("## 3. Rhythm"), `the look's rules and notes: ${system.slice(-500)}`);
      assert(first.includes("What the headline look will draw now") && first.includes("EARLY"), `the brief: ${first.slice(-400)}`);
      const z = sentBack(fake)[1]!;
      assert(z.length === 2 && z.every((r) => r.error) && z[0]!.text.includes("automatic zooms") && z[1]!.text.includes("locks the camera") && z[1]!.text.includes("show in Chrome"), `zooms refused: ${JSON.stringify(z)}`);
      assert(zooms.kind === "none", `nothing shows, so nothing renders: ${JSON.stringify(zooms).slice(0, 200)}`);

      // 2. "Add a hook" in Headline: a title, the caption size and captions on are refused (it draws its own words); marking
      //    a word it then draws giant goes through, and its result shows the new giant word.
      scriptClaude(fake, [
        toolTurn(["add_text", { type: "hook", text: "Never quit", start: 0, end: 2 }]),
        toolTurn(["set_captions", { size: 1.4 }]),
        toolTurn(["set_captions", { enabled: true }]),
        toolTurn(["add_text", { type: "emphasis", text: "quit", start: 4, end: 6.1 }]),
        toolTurn(["finish", { reply: "Made QUIT the giant word on your second line." }]),
      ]);
      const hook = await editor("add a hook at the start", "headline").edit();
      const h = sentBack(fake);
      assert(h[1]![0]!.error && h[1]![0]!.text.includes("doesn't draw titles"), `a title: ${JSON.stringify(h[1])}`);
      assert(h[2]![0]!.error && h[2]![0]!.text.includes("draws its own captions"), `caption size: ${JSON.stringify(h[2])}`);
      assert(h[3]![0]!.error && h[3]![0]!.text.includes("changes nothing you'd see or hear in Headline"), `captions on: ${JSON.stringify(h[3])}`);
      assert(!h[4]![0]!.error && h[4]![0]!.text.includes("What the headline look will draw now") && h[4]![0]!.text.includes("QUIT"), `the mark: ${JSON.stringify(h[4]).slice(0, 600)}`);
      assert(hook.kind === "edit" && hook.edit.graphics?.some((g) => g.type === "emphasis" && g.text === "quit"), `the change: ${JSON.stringify(hook).slice(0, 300)}`);

      // 3. Edits that undo each other show nothing: the first finish is refused, then nothing renders.
      scriptClaude(fake, [
        toolTurn(["add_text", { type: "emphasis", text: "quit", start: 4, end: 6.1 }]),
        toolTurn(["remove_text", { text_index: 1 }]),
        toolTurn(["finish", { reply: "Made QUIT the giant word." }]),
        toolTurn(["finish", { reply: "That's how it was before, so nothing changed." }]),
      ]);
      const undone = await editor("make quit the giant word, then put it back", "headline").edit();
      const u = sentBack(fake);
      assert(!u[2]![0]!.error, `the removal shows (the giant word goes back): ${JSON.stringify(u[2]).slice(0, 300)}`);
      assert(u[3]![0]!.error && u[3]![0]!.text.startsWith("Nothing you changed shows"), `the first finish: ${JSON.stringify(u[3])}`);
      assert(undone.kind === "none" && undone.reply.startsWith("That's how it was before"), `nothing renders: ${JSON.stringify(undone).slice(0, 200)}`);

      // 4. A restyle with effects that wouldn't show is refused too: the Character intro on someone talking, a beat shake in
      //    Headline. Its offer is in the tool's description.
      scriptClaude(fake, [
        toolTurn(["restyle", { effects: { intro: true }, reply: "Added a character intro." }]),
        toolTurn(["restyle", { effects: { shake: true }, reply: "Added a beat shake." }]),
        toolTurn(["finish", { reply: "Neither shows on this video, so I left it as it is." }]),
      ]);
      const fx = await editor("add a character intro and a beat shake", "headline").edit();
      const f = sentBack(fake);
      const restyleTool = JSON.stringify((fake.calls[0]!.body.tools as Array<{ name: string }>).find((t) => t.name === "restyle"));
      assert(f[1]![0]!.error && f[1]![0]!.text.includes("someone talking keeps its own cut") && f[2]![0]!.error && f[2]![0]!.text.includes("beat shake wouldn't show"), `effects refused: ${JSON.stringify(f.slice(1, 3))}`);
      assert(fx.kind === "none" && restyleTool.includes("never gets one"), `nothing renders: ${JSON.stringify(fx).slice(0, 200)}`);

      // 5. Where the look shows them, the same edits go through: a punch-in in Chrome (its camera isn't locked), and zooms
      //    in a video without a look (no look rules, no style notes).
      scriptClaude(fake, [toolTurn(["set_shot", { shot: 2, effect: "punch_in" }]), toolTurn(["finish", { reply: "Added a punch-in on shot 2." }])]);
      const chrome = await editor("punch in on the second shot", "chrome").edit();
      assert(chrome.kind === "edit" && chrome.edit.shots?.[1]?.effect === "punch_in", `a punch-in in Chrome: ${JSON.stringify(chrome).slice(0, 300)}`);
      scriptClaude(fake, [toolTurn(["set_finish", { zooms: true }]), toolTurn(["finish", { reply: "Turned on the zooms." }])]);
      const plain = await editor("add zooms", null).edit();
      const plainSystem = String(at(fake.calls[0]!.body, "system", "0", "text") ?? "");
      assert(plain.kind === "edit" && plain.edit.finish?.zooms === true && !plainSystem.includes("# Style notes") && !plainSystem.includes("The look\n"), `zooms without a look: ${JSON.stringify(plain).slice(0, 200)}`);

      // 6. The rules are the render's: its locked camera drops camera moves (cameraLocked), Archive shows no footage, and
      //    there are no rules without a look.
      const hl = inLook("headline").edl;
      const ch = inLook("chrome").edl;
      const punched = (e: EDL) => ({ ...e, shots: e.shots.map((s, i) => (i === 1 ? { ...s, effect: "punch_in" as const } : s)) });
      assert(shownKey(punched(hl)) === shownKey(hl) && shownKey(punched(ch)) !== shownKey(ch), "a punch-in shows in Chrome, not in Headline");
      const ar = inLook("archive").edl;
      assert(unseenBy({ op: "set_shot", shot: 1, framing: 0.3 }, ar)?.includes("doesn't show the footage") && unseenBy({ op: "set_shot", shot: 1, speed: 1.5 }, ar) === null, "Archive: framing doesn't show, speed does");
      assert(unseenBy({ op: "set_finish", zooms: true }, inLook(null).edl) === null && unseenBy({ op: "set_shot", shot: 1, effect: "zoom_in" }, ch) === null, "no rule without a look, or for Chrome's camera");
      return "in Headline zooms, a title, caption styling, captions on and effects that can't show are refused with the reason and nothing renders; a giant-word mark goes through; edits that undo each other render nothing; Chrome takes a punch-in";
    } finally {
      fake.restore();
    }
  }),
);

await test("agent.director", () =>
  withEnv({ ...AI_DEFAULTS, ANTHROPIC_API_KEY: "sk-ant-offline-agent-director", AI_DIRECTOR_EFFORT: "", AI_DIRECTOR_USD: "" }, async () => {
    // The director makes a first edit in the Headline look from the planners' draft, with the editing skills.
    const file = await clip("director-talk", PATTERN, VOICE_LIKE, undefined, 12);
    const said: Array<[string, number]> = [
      ["Um,", 0.3], ["so", 0.8], ["most", 1.6], ["people", 2.0], ["quit", 2.4], ["too", 2.8], ["early.", 3.2],
      ["They", 4.4], ["stop", 4.8], ["right", 5.2], ["before", 5.6], ["it", 6.0], ["works.", 6.4],
      ["Keep", 8.2], ["going", 8.6], ["for", 9.0], ["one", 9.4], ["more", 9.8], ["week.", 10.2],
    ];
    const words = said.map(([text, start]) => ({ text, start, end: Number((start + 0.35).toFixed(2)) }));
    const draft = {
      version: 1,
      width: 1080,
      height: 1920,
      fps: 30,
      duration: 12,
      shots: [[0, 4], [4, 8], [8, 12]].map(([a, b]) => ShotSchema.parse({ assetId: "a1", in: a, out: b, keepAudio: true })),
      graphics: [] as Graphic[],
      accent: "#FFD400",
      sfx: false,
      music: null,
      originalAudioVolume: 1,
      captions: { enabled: true, style: "bold", position: "bottom" },
      watermark: false,
      planner: "ai",
      title: "Keep going",
      talking: true,
      design: "headline",
      words: words.map((w) => ({ ...w, assetId: "a1", src: w.start })),
      sources: [{ id: "a1", name: "talk.mp4", duration: 12, width: 1080, height: 1920, hasAudio: true }],
    } as EDL;
    const options = EditOptionsSchema.parse({ vibe: "talking", length: 30, animation: "medium", design: "headline", captions: { enabled: true, style: "impact" }, music: "original" });
    const asset = { id: "a1", path: file, name: "talk.mp4", duration: 12, width: 1080, height: 1920, fps: 30, hasAudio: true, hdr: false } as Asset;
    const analysis = {
      assetId: "a1",
      sha256: "offline",
      source: "heuristic",
      summary: "Someone talking to camera about not giving up.",
      hasSpeech: true,
      segments: [{ id: "a1-1", assetId: "a1", start: 0, end: 12, description: "Talking to camera", tags: ["talking"], interest: 0.6, quality: 0.8, motion: 0.2, hasSpeech: true, bestMoment: 1 }],
      words,
    } as unknown as ClipAnalysis;
    const director = new AiEditor({ mode: "direct", model: "claude-opus-5-5", instruction: "Tight talking reel with a giant word behind the speaker on every phrase.", previous: draft, options, assets: [asset], analyses: [analysis], sources: draft.sources!, usage: newUsage() });
    const fake = fakeAiApis();
    try {
      scriptClaude(fake, [
        toolTurn(["read_skill", { name: "cutting" }], ["read_skill", { name: "hook" }], ["read_skill", { name: "nope" }], ["get_transcript"]),
        toolTurn(["restyle", { look: "gilded", reply: "New look." }]),
        toolTurn(["tighten", { max_pause: 0.2 }], ["set_captions", { enabled: false }]),
        toolTurn(["add_text", { type: "emphasis", text: "quit", start: 0.6, end: 2.4 }], ["add_text", { type: "callout", text: "Keep going", start: 6.0, end: 8.0, variant: "chip" }]),
        toolTurn(["finish", { reply: "Cut the um and the pauses, and put the key word of each line behind you." }]),
      ]);
      const out = await director.edit();
      const calls = editorCalls(fake);
      const body = calls[0]!.body;
      const system = JSON.stringify(body.system);
      const tools = (body.tools as Array<{ name: string }>).map((t) => t.name);
      // Its instructions: the grammar, the check and the Headline style in full; the general skills by name.
      assert(system.includes('<skill name=\\"grammar\\">') && system.includes('<skill name=\\"headline\\">') && system.includes('<skill name=\\"review\\">') && system.includes('<skill name=\\"headline-examples\\">'), "the grammar, review and headline skills, and Headline's example edits, should be in its instructions");
      assert(!system.includes("chrome-examples"), "Chrome's example edits shouldn't be in a Headline edit's instructions, even by name");
      assert(!system.includes('<skill name=\\"chrome\\">') && !system.includes('<skill name=\\"cutting\\">') && system.includes("- cutting: ") && system.includes("- hook: "), "other skills should be listed by name only");
      assert(tools.includes("read_skill") && tools.includes("finish") && !tools.includes("restyle"), `its tools: ${tools.join(", ")}`);
      assert(at(body, "output_config", "effort") === "high" && body.max_tokens === 20_000, `settings: ${JSON.stringify([body.output_config, body.max_tokens])}`);
      const first = String(at(body, "messages", "0", "content", "0", "text") ?? "");
      assert(first.includes('Make the first edit of this video in the "headline" look') && first.includes("Tight talking reel") && first.includes("Draft timeline:") && first.includes("What the headline look will draw now"), `the first message: ${first.slice(0, 400)}`);
      // Skills read, an unknown one refused; restyle isn't its tool; the look's new words come back after each edit.
      const r1 = resultsSent(calls[1]!.body);
      assert(r1[0]?.text.startsWith('<skill name="cutting">') && r1[1]?.text.startsWith('<skill name="hook">') && r1[2]?.error && r1[2].text.includes("no skill called"), `skills read: ${JSON.stringify(r1.map((r) => r.text.slice(0, 40)))}`);
      const r2 = resultsSent(calls[2]!.body);
      assert(r2[0]?.error && r2[0].text.includes("no tool called restyle"), `restyle: ${JSON.stringify(r2)}`);
      const r4 = resultsSent(calls[4]!.body);
      assert(r4.at(-1)?.text.includes("What the headline look will draw now") && r4.at(-1)?.text.includes('"QUIT"'), `the look after the edits: ${r4.at(-1)?.text.slice(-500)}`);
      assert(out.kind === "edit" && out.edit.captions?.enabled === false && out.edit.graphics?.some((g) => g.type === "emphasis" && g.text === "quit") && out.edit.graphics?.some((g) => g.variant === "chip"), `outcome: ${JSON.stringify(out).slice(0, 400)}`);
      const log = director.report();
      assert(log.mode === "direct" && JSON.stringify(log.skills) === '["cutting","hook"]' && log.usd > 0, `the log: ${JSON.stringify({ mode: log.mode, skills: log.skills, usd: log.usd })}`);
      return `reads its skills, cuts, steers the look's words and keeps variants; ${log.steps.length} steps for $${log.usd}`;
    } finally {
      fake.restore();
    }
  }),
);

await test("agent.direct-run", () =>
  withEnv({ ...AI_DEFAULTS, ANTHROPIC_API_KEY: "sk-ant-offline-director-run", CLAUDE_VISION_MODEL: "off", AI_DIRECTOR: "", AI_DIRECTOR_USD: "", AI_DIRECTOR_EFFORT: "" }, async () => {
    // A talking clip whose speech and words are already known (in the cache, as after a first upload), so the first
    // edit goes to the director: no transcription, no network.
    const file = await clip("director-run", PATTERN, VOICE_LIKE, undefined, 12);
    const sha = await sha256File(file);
    const cache = path.join(config.workDir, "cache");
    await mkdir(cache, { recursive: true });
    const said: Array<[string, number]> = [
      ["Most", 0.3], ["people", 0.7], ["quit", 1.1], ["too", 1.5], ["early.", 1.9],
      ["They", 3.4], ["stop", 3.8], ["right", 4.2], ["before", 4.6], ["it", 5.0], ["works.", 5.4],
      ["Keep", 7.2], ["going", 7.6], ["for", 8.0], ["one", 8.4], ["more", 8.8], ["week.", 9.2],
    ];
    const words = said.map(([text, start]) => ({ text, start, end: Number((start + 0.35).toFixed(2)) }));
    writeFileSync(path.join(cache, `words-${sha}.json`), JSON.stringify(words));
    writeFileSync(path.join(cache, `voice-v2-${sha}.json`), JSON.stringify({ phrases: [{ start: 0.3, end: 2.3 }, { start: 3.4, end: 5.8 }, { start: 7.2, end: 9.6 }], ratio: 0.6, speechLike: true }));
    const options = { vibe: "talking", length: 30, animation: "medium", captions: { enabled: true, style: "bold" }, music: "original", resolution: "720p" } as const;
    const fake = fakeAiApis();
    const warn = console.warn;
    console.warn = () => undefined;
    try {
      // 1. The director edits the draft, its edit renders, its check fixes one thing and that renders: report.json says so.
      scriptClaude(fake, [
        toolTurn(["get_transcript"]),
        toolTurn(["add_text", { type: "emphasis", text: "quit", start: 1.0, end: 2.6 }]),
        toolTurn(["finish", { reply: "Put the key word up." }]),
        toolTurn(["set_captions", { enabled: false }]),
        toolTurn(["finish", { reply: "Put the key word up, and took the captions off so it reads." }]),
      ]);
      const jobDir = path.join(dir, "job-director");
      const pcts: number[] = [];
      const r = await runEdit({ files: [file], jobDir, options, director: true, onProgress: (p) => pcts.push(p.pct) });
      assert(existsSync(path.join(jobDir, "agent.json")), `the director didn't run (talking ${r.edl.talking}, ${r.edl.words?.length ?? 0} words; ${r.warnings.join(" | ")})`);
      assert(existsSync(r.output) && r.edl.graphics?.some((g) => g.type === "emphasis" && g.text === "quit") && r.edl.captions.enabled === false, `the rendered edit: ${JSON.stringify({ graphics: r.edl.graphics, captions: r.edl.captions })}`);
      const rep = JSON.parse(readFileSync(path.join(jobDir, "report.json"), "utf8")) as { director?: { fixed: boolean; steps: number; note: string; usd: number } };
      assert(rep.director?.fixed === true && rep.director.steps === 5 && rep.director.note.startsWith("Put the key word up, and took") && rep.director.usd > 0, `report.json: ${JSON.stringify(rep.director)}`);
      assert(r.reply === rep.director?.note, `its note goes with the edit, for the chat: ${r.reply}`);
      assert(r.director === "made", `the result says who made it (the worker counts it against the plan): ${r.director}`);
      assert(r.timingsMs["agent"] !== undefined && r.timingsMs["agent.review"] !== undefined && r.timingsMs["first.render"] !== undefined && r.usage.ai.some((a) => a.startsWith("direct ")), `timings ${Object.keys(r.timingsMs).join(", ")}; AI ${r.usage.ai.join(", ")}`);
      assert(pcts.every((p, i) => i === 0 || p >= pcts[i - 1]! - 1e-9) && pcts.at(-1) === 1, `the progress went ${pcts.map((p) => p.toFixed(2)).join(" ")}`);

      // 2. Claude down: the draft renders as it would without the director, with a note why.
      fake.answer(() => ({ status: 500, json: { type: "error", error: { type: "api_error", message: "offline" } } }));
      const down = await runEdit({ files: [file], jobDir: path.join(dir, "job-director-down"), options, director: true });
      assert(existsSync(down.output) && down.warnings.some((w) => w.startsWith("The director couldn't finish the edit")) && down.edl.captions.enabled && down.reply === null, `with Claude down: ${down.warnings.join(" | ")}; reply ${down.reply}`);
      assert(down.director === undefined, `a director that failed made nothing to count: ${down.director}`);

      // 3. The plan's allowance is used (the worker passes director false): the planners' draft renders, Claude isn't
      // asked, and the result says the director was off, so the chat can say why.
      const asked = editorCalls(fake).length;
      const offDir = path.join(dir, "job-director-off");
      const off = await runEdit({ files: [file], jobDir: offDir, options, director: false });
      assert(existsSync(off.output) && !existsSync(path.join(offDir, "agent.json")) && editorCalls(fake).length === asked, `with the director off: agent.json ${existsSync(path.join(offDir, "agent.json"))}, ${editorCalls(fake).length - asked} Claude requests`);
      assert(off.director === "off" && off.reply === null && !off.warnings.some((w) => w.includes("director")), `with the director off: ${off.director}; ${off.warnings.join(" | ")}`);
      return `the director's edit rendered, its check fixed it and rendered again (${rep.director?.steps} steps); with Claude down the draft rendered; turned off, the draft rendered with no Claude`;
    } finally {
      console.warn = warn;
      fake.restore();
    }
  }),
);

await test("agent.revise", async () => {
  if (!edl) return "skip: needs e2e.edit's video (run that test too)";
  const previous = edl;
  const files = ["src-a", "src-b", "src-c"].map((n) => path.join(dir, `${n}.mp4`));
  const options = { vibe: "hype", length: 8, animation: "medium", captions: { enabled: false, style: "bold" }, music: "auto", resolution: "720p" } as const;
  // Clips are read by FFmpeg alone here (no Claude viewing), as in the first edit.
  return withEnv({ ...AI_DEFAULTS, ANTHROPIC_API_KEY: "sk-ant-offline-agent-revise", CLAUDE_VISION_MODEL: "off" }, async () => {
    const fake = fakeAiApis();
    const warn = console.warn;
    console.warn = () => undefined;
    try {
      // 1. A chat change made by the AI editor: rendered as a hand edit, checked on frames of the render, its steps on
      // the status screen with what it's doing, the progress only moving forward.
      scriptClaude(fake, [toolTurn(["delete_shot", { shot: 1 }]), toolTurn(["finish", { reply: "Removed the first shot." }]), toolTurn(["finish", { reply: "Removed the first shot." }])]);
      const steps: JobStep[] = [];
      const pcts: number[] = [];
      const jobDir = path.join(dir, "job-agent");
      const r = await runEdit({ files, jobDir, options, revision: { previous, instruction: "remove the first shot" }, onStep: (s) => mergeStep(steps, s), onProgress: (p) => pcts.push(p.pct) });
      assert(r.reply === "Removed the first shot." && r.edl.shots.length === previous.shots.length - 1 && existsSync(r.output), `reply "${r.reply}", ${r.edl.shots.length} shots from ${previous.shots.length}`);
      assert(r.edl.qc?.status !== "fail", `quality check failed: ${r.edl.qc?.checks.filter((c) => c.status === "fail").map((c) => c.id).join(", ")}`);
      const asks = editorCalls(fake);
      assert(asks.length === 3 && lastText(asks[2]!.body).includes('"type":"image"'), `${asks.length} requests from the AI editor; its check should see frames`);
      const log = JSON.parse(readFileSync(path.join(jobDir, "agent.json"), "utf8")) as { outcome?: { kind: string }; steps: unknown[] };
      assert(log.outcome?.kind === "edit" && log.steps.length === 3, `agent.json: ${JSON.stringify(log).slice(0, 200)}`);
      const agent = steps.find((s) => s.k === "agent");
      const review = steps.find((s) => s.k === "agent.review");
      assert(agent?.e && agent.note && review?.e && review.note, `its steps: ${JSON.stringify(steps.filter((s) => s.k.startsWith("agent")))}`);
      assert(!steps.some((s) => s.k === "revise"), "the planner shouldn't run when the AI editor made the change");
      assert(pcts.every((p, i) => i === 0 || p >= pcts[i - 1]! - 1e-9) && pcts.at(-1) === 1, `the progress went ${pcts.map((p) => p.toFixed(2)).join(" ")}`);

      // 2. The safety net: Claude can't be reached, so the planner makes the change, with a note why.
      fake.answer(() => ({ status: 500, json: { type: "error", error: { type: "api_error", message: "offline" } } }));
      const safe = await runEdit({ files, jobDir: path.join(dir, "job-agent-down"), options, revision: { previous, instruction: "make it 6 seconds" } });
      assert(safe.warnings.some((w) => w.startsWith("The AI editor couldn't make the change")), `warnings: ${safe.warnings.join(" | ")}`);
      assert(Math.abs(safe.edl.duration - 6) < 1.5 && existsSync(safe.output), `the planner's change: ${safe.edl.duration.toFixed(1)} s`);
      return `the AI editor removed a shot (${previous.shots.length} → ${r.edl.shots.length}), checked ${asks.length - 2} time, QC ${r.edl.qc?.status}; with Claude down the planner made it ${safe.edl.duration.toFixed(1)} s`;
    } finally {
      console.warn = warn;
      fake.restore();
    }
  });
});

await test("edit.instant", () => {
  const options = EditOptionsSchema.parse({ vibe: "hype", length: 30, animation: "medium", captions: { enabled: true, style: "bold" }, music: "auto" });
  const graphics = [{ type: "hook", start: 0, end: 2 }, { type: "callout", start: 3, end: 4 }] as Graphic[];
  const ctx = { options, edl: { music: { trackId: "t", file: "", start: 0, volume: 0.8, duck: false, bpm: 120 }, graphics, originalAudioVolume: 1 } };
  const said = (text: string) => instantEdit(text, ctx);
  assert(said("make the captions bigger please")?.edit.captions?.size === 1.25, "“make the captions bigger please” should grow the captions at once");
  assert(said("put the captions in the middle")?.edit.captions?.position === "middle", "“put the captions in the middle” should move them");
  assert(said("change the song")?.edit.music?.reroll === true, "“change the song” should ask for a new track");
  assert(said("turn the music down")?.edit.music?.volume === 0.56, "“turn the music down” should lower it");
  assert(said("make it landscape")?.edit.aspect === "16:9", "“make it landscape” should switch the format");
  const hook = said("remove the hook")?.edit.graphics;
  assert(hook?.length === 1 && hook[0]!.type === "callout", "“remove the hook” should drop only the hook");
  const both = said("bigger captions and no music");
  assert(both?.edit.captions?.size === 1.25 && both.edit.music?.enabled === false, "two simple requests in one sentence should both apply");
  // Several changes to the captions share one "captions", in any order.
  const caps = (text: string) => JSON.stringify(said(text)?.edit.captions ?? null);
  const want = (text: string, expected: Record<string, unknown>) => assert(caps(text) === JSON.stringify({ enabled: true, ...expected }), `“${text}” should give ${JSON.stringify(expected)}, got ${caps(text)}`);
  want("bigger captions at the top", { size: 1.25, position: "top" });
  want("karaoke captions at the bottom", { style: "karaoke", position: "bottom" });
  want("make the captions bold and smaller", { style: "bold", size: 0.8 });
  want("move the subtitles to the middle of the screen", { position: "middle" });
  want("captions at the bottom, neon style", { position: "bottom", style: "neon" });
  want("cinematic captions on top", { style: "cinema", position: "top" });
  // Anything not fully understood goes to the AI whole.
  for (const text of ["captions in Spanish", "make it 20 seconds", "bigger captions and make it punchier", "add lofi music", "remove the second shot", "make the hook bigger and captions at the top", "clean up the captions"]) assert(!said(text), `“${text}” needs the AI`);

  // Changes made while another renders go as one edit; two new tracks can't be one.
  const one = composeEdits({ captions: { size: 1.25 }, summary: "Bigger captions" }, { music: { enabled: false }, summary: "No music" });
  assert(one?.captions?.size === 1.25 && one.music?.enabled === false && one.summary === "Bigger captions · No music", "two edits should compose into one");
  assert(composeEdits({ music: { reroll: true } }, { music: { reroll: true } }) === null, "two new tracks are two renders");

  // New music on a beat cut: every cut moves onto the new track's beats and two-beat shots stay two-beat shots.
  const shot = (inT: number, len: number): Shot => ShotSchema.parse({ assetId: "a1", in: inT, out: inT + len, speed: 1, transitionIn: "cut" });
  const old = [shot(0, 1), shot(5, 1), shot(10, 1), shot(15, 0.5), shot(20, 2)]; // cuts every two beats at 120 BPM
  const oldBeats = Array.from({ length: 12 }, (_, k) => k * 0.5);
  const newBeats = Array.from({ length: 14 }, (_, k) => 0.1 + k * (60 / 130));
  const moved = cutOnBeats(old, oldBeats, newBeats, () => 60);
  assert(moved, "a cut on the beat should move to the new beats");
  let t = 0;
  const cuts = moved!.shots.slice(0, -1).map((s) => (t += shotDuration(s)));
  const off = Math.max(...cuts.map((c) => Math.min(...newBeats.map((b) => Math.abs(b - c)))));
  assert(off < 0.002, `every cut should land on a new beat (worst ${Math.round(off * 1000)} ms off)`);
  const beatsPer = moved!.shots.slice(1, -1).map((s) => Math.round(shotDuration(s) / (60 / 130)));
  assert(beatsPer.join() === "2,2,1", `the rhythm should stay (got ${beatsPer.join()} beats)`);
  assert(cutOnBeats([shot(0, 0.77), shot(5, 1.13), shot(10, 0.91), shot(20, 2)], oldBeats, newBeats, () => 60) === null, "a cut off the beat stays as it is");
  return "simple requests apply at once without AI, queued changes compose, new music keeps the cut on its beats";
});
await test("storage.links", async () => {
  // The editor asks for the project every few seconds: a read link has to come out the same each time, or the player
  // loads its video again from the start (and plays it by itself).
  const at = 1_000_000;
  const a = steadyExpiry(6 * 3600, at);
  const b = steadyExpiry(6 * 3600, at + 3000);
  assert(a.exp === b.exp && a.from === b.from, "links made 50 minutes apart in one stretch should be the same");
  for (const now of [at, at + 10_000, at + 21_599]) {
    const left = steadyExpiry(6 * 3600, now).exp - now;
    assert(left >= 6 * 3600 && left <= 12 * 3600, `a 6-hour link should last 6 to 12 hours (${Math.round(left / 360) / 10} h)`);
  }
  const saved = process.env.STORAGE_SIGNING_SECRET;
  process.env.STORAGE_SIGNING_SECRET ||= "skills-check";
  try {
    const key = "u/a/p/b/src/clip.mp4";
    const one = await previewUrl(key);
    await new Promise((r) => setTimeout(r, 1100));
    const two = await previewUrl(key);
    assert(one === two, `two links to one file a second apart should be the same link:\n${one}\n${two}`);
    const q = new URL(one, "http://localhost").searchParams;
    assert(verifyLocalSignature("get", key, q.get("exp"), q.get("sig")), "the steady link should still verify");
  } finally {
    if (saved === undefined) delete process.env.STORAGE_SIGNING_SECRET;
    else process.env.STORAGE_SIGNING_SECRET = saved;
  }
  return "read links stay the same through each stretch (a 6-hour link lasts 6 to 12 hours), so polling never reloads the player";
});
await test("reframe.follow", async () => {
  // The camera operator: still while the person sways, a calm move when they really go somewhere.
  const sway = Array.from({ length: 12 }, (_, k) => [k / 2, 0.5 + (k % 2 ? 0.02 : -0.02)] as [number, number | null]);
  const still = cameraPath(sway, 0.04, 0.3)!;
  assert(Math.max(...still.map((p) => p[1])) - Math.min(...still.map((p) => p[1])) < 0.01, "a swaying speaker should keep the camera still");
  const walk = Array.from({ length: 16 }, (_, k) => [k / 2, k < 4 ? 0.3 : k < 10 ? 0.3 + (k - 4) * 0.06 : 0.66] as [number, number | null]);
  const moved = cameraPath(walk, 0.04, 0.3)!;
  assert(Math.abs(moved[moved.length - 1]![1] - 0.66) < 0.05, `the camera should end on the speaker after they move (at ${moved[moved.length - 1]![1]})`);
  const speeds = moved.slice(1).map((p, i) => Math.abs(p[1] - moved[i]![1]) / 0.5);
  assert(Math.max(...speeds) <= 0.3 + 1e-3, "the camera should never pan faster than its limit");
  const blip = Array.from({ length: 9 }, (_, k) => [k / 2, k === 4 ? 0.9 : 0.4] as [number, number | null]);
  assert(Math.max(...cameraPath(blip)!.map((p) => p[1])) < 0.45, "one stray frame (a wave, someone walking past) should not move the camera");
  assert(cameraPath([[0, null], [0.5, null]]) === null, "nobody seen should give no path");

  // The person in a matte: the centre of their head and shoulders, and whether someone as big stands next to them.
  const w = 64;
  const h = 36;
  const matte = (boxes: Array<[number, number, number, number]>) => {
    const a = new Uint8Array(w * h);
    for (const [x0, y0, x1, y1] of boxes) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) a[y * w + x] = 255;
    return a;
  };
  const one = subjectCentre(matte([[40, 6, 50, 36]]), w, h)!;
  assert(Math.abs(one[0] - 44.5 / 64) < 0.02 && one[2] === 0, `one person should be found at their centre (got ${one})`);
  const two = subjectCentre(matte([[8, 6, 18, 36], [40, 6, 51, 36]]), w, h)!;
  assert(two[0] > 0.6 && two[2] > 0.8, `two people as big: follow the bigger, flag the group (got ${two})`);

  // The crop follows the track the same way in the export (FFmpeg's crop) and the preview (the same expression).
  const track: Array<[number, number]> = [[9.5, 0.3], [10, 0.3], [10.5, 0.36], [11, 0.48], [11.5, 0.55], [12, 0.56], [12.5, 0.56]];
  const shot = { cx: 0.5, cy: 0.5, in: 10, out: 12, speed: 1, track };
  const wide = { width: 1920, height: 1080 };
  const f = shotFraming(shot, wide, 1080, 1920);
  assert(f.move?.axis === "x" && f.crop.w === 608, "a wide clip in a tall frame should move its crop across");
  const edge = (t: number) => Math.min(Math.max(trackAt(track, 10 + t) * 1920 - 304, 0), 1920 - 608);
  for (const t of [0, 0.37, 0.8, 1.25, 1.9]) assert(Math.abs(ffExpr(f.move!.expr)({ t }) - edge(t)) < 1, `the crop expression should follow the track at ${t} s`);
  assert(f.crop.x === Math.round(edge(0)), "the crop should start where the track starts");
  const slow = shotFraming({ ...shot, speed: 0.5 }, wide, 1080, 1920);
  assert(Math.abs(ffExpr(slow.move!.expr)({ t: 2 }) - edge(1)) < 1, "a slowed shot should follow the footage it shows (its own clock)");
  assert(!shotFraming({ ...shot, track: [[9.5, 0.4], [12.5, 0.4]] }, wide, 1080, 1920).move, "a person who stays put should give a still crop");
  assert(!shotFraming({ ...shot, fit: "blur" }, wide, 1080, 1920).move, "blur fill shows the whole picture: nothing to follow");
  assert(cropAxis({ width: 1080, height: 1920 }, 1080, 1920) === null && cropAxis(wide, 1080, 1920) === "x" && cropAxis({ width: 1080, height: 1920 }, 1920, 1080) === "y", "the crop axis should match the shapes");
  assert(tracked({ in: 10, out: 12, track }) && !tracked({ in: 10, out: 14, track }), "a track covers its shot, not footage past it");
  const piece = shotPath(track, { in: 10, out: 12 })!;
  assert(piece[0]![0] <= 10 && piece[piece.length - 1]![0] >= 12, "a shot's path should cover its footage");
  // 40 s of a speaker swaying: well over a hundred pieces, still one expression FFmpeg reads (FFmpeg 9 refuses a flat
  // sum past about a hundred terms; ffSum groups them) and the preview follows.
  const swaying: Array<[number, number]> = Array.from({ length: 161 }, (_, k) => [10 + k / 4, 0.5 + 0.1 * Math.sin(k / 5)]);
  const long = shotFraming({ ...shot, out: 50, track: swaying }, wide, 1080, 1920).move!.expr;
  const longEdge = (t: number) => Math.min(Math.max(trackAt(swaying, 10 + t) * 1920 - 304, 0), 1920 - 608);
  for (const t of [3.1, 17.4, 26.3, 37.9]) assert(Math.abs(ffExpr(long)({ t }) - longEdge(t)) < 1, `a long shot's crop should follow the track at ${t} s`);
  const pieces = (long.match(/clip\(/g) ?? []).length;
  assert(pieces > 110, `40 s of swaying should need over a hundred pieces (got ${pieces})`);
  await ffmpeg(["-v", "error", "-f", "lavfi", "-i", "color=s=1920x1080:r=5:d=0.4", "-vf", `crop=w=608:h=1080:x=${quote(long)}:y=0:exact=1`, "-f", "null", "-"]);
  const flat = Array.from({ length: 300 }, (_, i) => `${i % 3 ? "+" : "-"}${(i % 7) + 1}*clip(t-${i / 10},0,0.1)`);
  assert(ffSum([]) === "0" && Math.abs(ffExpr(ffSum(flat))({ t: 17.33 }) - ffExpr(flat.join(""))({ t: 17.33 })) < 1e-9, "a grouped sum should add up the same");
  return `the crop follows the speaker like a camera operator, the same in the export and the preview (40 s of swaying: ${pieces} pieces, one expression)`;
});
await test("captions.languages", () => {
  // A Hindi talk: the planner's picks colour words and pop emojis whatever the language; without them the rules still
  // find key words (by length, since the English lists don't know Hindi).
  const said = "सबसे बड़ी पैसे की गलती जो लोग करते हैं वो है बचत को महीने के अंत तक टालना पहले बीस प्रतिशत बचत में डालें".split(" ");
  const words = said.map((text, i) => ({ text, start: 0.4 + i * 0.4, end: 0.74 + i * 0.4, assetId: "a1", src: 0.4 + i * 0.4 }));
  const at = (i: number) => `a1@${Math.round(words[i]!.src * 1000) / 1000}`;
  const picked = [at(2), at(13), at(20)];
  const keys = planKeywords(words, [], 10, picked);
  assert(keys.join() === picked.join(), `the planner's key words should be used as they are (got ${keys.join()})`);
  const ruled = planKeywords(words, [], 10);
  assert(ruled.length >= 2 && !ruled.some((k) => [3, 5, 8, 10, 12, 14].some((i) => k === at(i))), `a Hindi talk without picks should still get key words, never little words (got ${ruled.length})`);
  const emojis = planEmojis(words, [], 10, { picked: new Map([[at(11), "money-bag"], [at(20), "chart-up"]]) });
  assert(emojis.map((e) => e.emoji).join() === "money-bag,chart-up", `the planner's emojis should pop on their words (got ${emojis.map((e) => e.emoji).join()})`);
  // Fillers: hesitations in any script are cut, and the ones the planner heard; real words stay.
  assert(fillerToken("Umm,") === "umm" && fillerToken("अं…") === "अं" && fillerToken("बचा") === "बचा", "filler tokens keep the letters and vowel signs of any script");
  const ctx = { assets: [{ id: "a1", duration: 10 }], analyses: [], options: { animation: "medium", exclude: [] } } as never;
  const talk = (list: string[]) => list.map((text, i) => ({ text, start: i * 0.5, end: i * 0.5 + 0.4 }));
  const kept = (list: string[], fillers?: Set<string>) => {
    const shots: Shot[] = [];
    jumpCut(ctx, "a1", talk(list), shots, Infinity, undefined, fillers);
    return list.filter((_, i) => shots.some((s) => s.in <= i * 0.5 + 0.2 && s.out >= i * 0.5 + 0.2));
  };
  assert(kept(["so", "umm", "this", "उम्म", "works", "euh", "great"]).join(" ") === "so this works great", "hesitations in English, Hindi and French should be cut");
  assert(kept(["ye", "aaa", "sahi", "hai"]).length === 4, "a word stays unless it's a known hesitation or the planner heard it as one");
  assert(kept(["ye", "aaa", "sahi", "hai"], new Set(["aaa"])).join(" ") === "ye sahi hai", "the planner's fillers should be cut");
  assert(kept(["er", "kommt", "morgen"]).length === 3, "German 'er' (he) is a word, not a hesitation");
  return "key words, emojis and fillers work in any language (the planner's picks), with the English rules as the fallback";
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
console.log("\nKivoEdit checks\n");
for (const r of results) console.log(`  ${ICON[r.outcome]} ${r.id.padEnd(width)}  ${r.detail}`);
const failed = new Set(results.filter((r) => r.outcome === "fail").map((r) => r.id));
await closeLayerBrowser();
if (only) process.exit(failed.size ? 1 : 0);
const passed = results.filter((r) => r.outcome === "pass").length;
const skipped = results.filter((r) => r.outcome === "skip").length;
console.log(`\n  ${passed} passed, ${failed.size} failed${skipped ? `, ${skipped} skipped` : ""}.${failed.size ? ` Not working: ${[...failed].join(", ")}` : ""}`);
console.log("");
process.exit(failed.size ? 1 : 0);
