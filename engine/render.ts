import { existsSync, readdirSync } from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildAss } from "./captions";
import { cutFxGraph, prepareCutFx, type PreparedCutFx } from "./cutfx";
import { DESIGN_INFO, isDesign } from "./design";
import { hasDrawnGraphics, prepareGraphics, type PreparedGraphics } from "./graphics-layer";
import { applyIntro, type IntroResult } from "./intro-render";
import { joltFilter, layerInputArgs, lookGraph, prepareLook, type PreparedLook } from "./look";
import { fileIntoCache, fromCache, jsonIntoCache, keyOf, readCachedJson } from "./render-cache";
import { translateWords } from "./translate";
import { writeSfxTrack } from "./sfx";
import { designSound, PALETTES, speechSpans } from "./sound-design";
import { renderBroll } from "./broll";
import { emojiFile } from "./emoji-files";
import { emojiPlacement, emojiPop } from "./finish";
import { config } from "./config";
import { chain, CommandError, expr, ffmpeg, type FfmpegProgress, graphValue, hdrToSdr, LIMITED_RANGE } from "./ffmpeg";
import { motionFilters, shotFraming, shotMotion, velocityPts, type BeatFx, type LocalZoom } from "./motion";
import { qcGraph, type QcStills } from "./qc";
import { modernGrade } from "./presets";
import { laterInSpareTime } from "./spare-time";
import { Shares, startStep, stepTimer, within, type Report } from "./steps";
import { SHOT_SLACK_FRAMES, shotBeats, shotFrames, shotStarts } from "./timeline";
import { shotDuration, type Asset, type Broll, type EDL, type Graphic, type Shot, type Word } from "./types";
import { limiter } from "./util";

const n3 = (v: number) => v.toFixed(3);

/**
 * For a layer laid over the edit until `end`: when that's the edit's end, its last frame is held a second past it.
 * FFmpeg's overlay lets go of an input as soon as that input ends, so a layer whose last frame came before the edit's
 * last frame was missing from the final frame (engine/look.ts lookGraph does the same for the look's layers).
 */
const holdToEnd = (end: number, edl: Pick<EDL, "duration" | "fps">) => (end >= edl.duration - 0.5 / edl.fps ? ",tpad=stop_mode=clone:stop_duration=1" : "");

/** Render one shot to a normalized clip: W x H, 30 fps, yuv420p, 48 kHz stereo audio (silence if muted). */
async function renderShot(shot: Shot, asset: Asset, edl: EDL, out: string, pulses: number[] = [], zooms: LocalZoom[] = [], beatFx: BeatFx = {}): Promise<void> {
  const { width: W, height: H, fps } = edl;
  const srcLen = shot.out - shot.in;
  const D = shotDuration(shot);
  // A couple of frames past its length (the last frame held): the final pass cuts it to its place on the timeline.
  const len = D + SHOT_SLACK_FRAMES / fps;

  // Crop to the frame's shape around the subject, then scale to the output size (engine/motion.ts: shotFraming, which
  // the editor's preview uses too). A shot that follows the speaker moves its crop over time (to the pixel: exact).
  const { crop, fit, move } = shotFraming(shot, asset, W, H);
  const cw = crop.w;
  // Low-resolution sources (screen recordings, old phones) get a sharper scaler and light sharpening.
  const upscale = W / cw;
  const scaler = upscale > 1.5 ? `scale=${W}:${H}:flags=lanczos,unsharp=5:5:${upscale > 2.2 ? "0.8" : "0.5"}:5:5:0` : `scale=${W}:${H}:flags=bicubic`;
  const cropF = move
    ? `crop=w=${crop.w}:h=${crop.h}:x=${move.axis === "x" ? expr(move.expr) : crop.x}:y=${move.axis === "y" ? expr(move.expr) : crop.y}:exact=1`
    : `crop=${crop.w}:${crop.h}:${crop.x}:${crop.y}`;
  let framing = `${cropF},${scaler},setsar=1`;
  // Blur fill: the whole shot, fitted inside the frame, over a soft blurred copy that fills the rest. The copy is
  // blurred at a sixth of the size (fast) and scaled back up.
  if (fit) {
    const bw = Math.round(W / 12) * 2;
    const bh = Math.round(H / 12) * 2;
    framing =
      `split=2[bg][fg];[bg]scale=${bw}:${bh}:force_original_aspect_ratio=increase,crop=${bw}:${bh},boxblur=8:2,scale=${W}:${H}:flags=bicubic,eq=brightness=-0.07:saturation=1.15[bgb];` +
      `[fg]scale=${fit.w}:${fit.h}:flags=lanczos[fgs];[bgb][fgs]overlay=${(W - fit.w) / 2}:${(H - fit.h) / 2},setsar=1`;
  }
  const steady = shot.stabilize ? `,deshake=rx=32:ry=32:edge=mirror,scale=${Math.round((W * 1.05) / 2) * 2}:${Math.round((H * 1.05) / 2) * 2},crop=${W}:${H}` : "";
  // Character intro: every frame from the freeze on comes `hold` seconds later, and the fps filter fills the gap with
  // the frame it froze on (applyIntro then draws the cut-out over it). The footage plays on from where it froze.
  const intro = shot.intro && shot.intro.at + shot.intro.hold < D ? shot.intro : null;
  const freeze = intro ? `,setpts=${expr(`if(gte(T,${n3(intro.at)}),PTS+${n3(intro.hold)}/TB,PTS)`)}` : "";
  // HDR is tone-mapped after the crop and the downscale: a quarter of the pixels of a 4K clip, or fewer.
  const v =
    `[0:v]${shot.velocity ? velocityPts(D) : `setpts=(PTS-STARTPTS)/${n3(shot.speed)}`}${freeze},fps=${fps},` +
    chain(framing, hdrToSdr(asset.hdr)) +
    steady +
    motionFilters(shotMotion(shot, D, pulses, edl.beatPulse ?? 0, zooms, beatFx), W, H) +
    // setsar=1 again: per-frame scaling rounds sizes and would otherwise leave non-square pixels.
    `,setsar=1,${LIMITED_RANGE},tpad=stop_mode=clone:stop_duration=1[v]`;

  // The shot's own sound pauses with the picture: silence for the hold, then it carries on.
  const gap = intro
    ? `asplit=2[ga][gb];[ga]atrim=end=${n3(intro.at)},afade=t=out:st=${n3(Math.max(0, intro.at - 0.03))}:d=0.03[ga1];` +
      `[gb]atrim=start=${n3(intro.at)},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.03,adelay=${Math.round(intro.hold * 1000)}:all=1[gb1];[ga1][gb1]concat=n=2:v=0:a=1,`
    : "";
  const a =
    shot.keepAudio && asset.hasAudio
      ? `[0:a]asetpts=PTS-STARTPTS,${shot.speed !== 1 ? `atempo=${n3(shot.speed)},` : ""}aresample=48000,aformat=channel_layouts=stereo,${gap}` +
        `afade=t=in:st=0:d=0.03,afade=t=out:st=${n3(Math.max(0, D - 0.04))}:d=0.04,apad,atrim=end=${n3(len)}[a]`
      : `anullsrc=r=48000:cl=stereo,atrim=end=${n3(len)}[a]`;

  await ffmpeg([
    "-ss",
    n3(shot.in),
    "-t",
    n3(srcLen + 0.1),
    "-i",
    asset.path,
    "-filter_complex",
    `${v};${a}`,
    "-map",
    "[v]",
    "-map",
    "[a]",
    "-c:v",
    "libx264",
    "-preset",
    "ultrafast",
    "-crf",
    "17",
    "-g",
    "30",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-ar",
    "48000",
    "-ac",
    "2",
    "-t",
    n3(len),
    out,
  ]);
}

export interface RenderResult {
  output: string;
  duration: number;
  /** Milliseconds per stage: shots (with B-roll), intro, graphics, look, cutfx, translate, sfx, final. */
  timings: Record<string, number>;
  /** The final pass's log when it measured the picture for the quality check (RenderOptions.qc); inspectRender reads it. */
  qcLog?: string;
}

/** Bump when renderShot or applyIntro would draw the same shot differently: cached work made before is then remade. */
const RENDER_VERSION = 5;

/**
 * The picture below the graphics and captions, as the render cache keeps it (see renderEdl's final pass): fast to write
 * and to read back, and close enough to the composite that the final encode can't tell. Bump PICTURE_VERSION when the
 * same graph would composite differently.
 */
const PICTURE_VERSION = 1;
const PICTURE_ENCODE = ["-c:v", "libx264", "-preset", "ultrafast", "-crf", "14", "-pix_fmt", "yuv420p"];

export interface RenderOptions {
  /** The project's render cache (engine/render-cache.ts). Unset: the job's own folder, so nothing is reused. */
  cache?: string;
  /** Measure the picture for the quality check in the final pass, and make these stills there (engine/qc.ts). */
  qc?: { stills?: QcStills };
}

/** The parts of a render, each reporting how far along it is. */
type RenderPart = "shots" | "intro" | "graphics" | "look" | "cutfx" | "final";

/**
 * Rough shares of a render's time, from bench runs of a 30 s talking video on 2 CPUs. Only the parts an edit has count,
 * so the bar moves through each of them (lib/eta.ts will learn the real ones from finished jobs).
 */
const RENDER_SHARES: Record<RenderPart, number> = { shots: 20, intro: 8, graphics: 4, look: 50, cutfx: 35, final: 18 };

/** Whose words the status shows when parts run side by side: the drawings run alongside the look and the effects. */
const SAY_FIRST: RenderPart[] = ["look", "cutfx", "intro", "final", "shots", "graphics"];

/** One shot's sound cut to its picture's frames (it runs past them), from input `i`, as [s{i}a]. */
const shotSound = (i: number, frames: number, fps: number) => `[${i}:a]atrim=end=${(frames / fps).toFixed(6)},asetpts=PTS-STARTPTS[s${i}a]`;

/**
 * The final pass's shots (inputs 0..n-1) joined: each cut to its exact frame count (engine/timeline.ts: shotFrames), so
 * every cut stays on its beat, the picture as [cv0] and the sound as [ca]. The sound joins alongside the picture
 * (faster than on its own), which also times each shot by the sound's exact length: the picture's alone is rounded to
 * the microsecond, and joined without the sound, those roundings add up. The joined picture then goes onto the frame
 * clock: its frame times are still in microseconds, and after a cut their rounding can put a frame a microsecond early,
 * pairing it with the cut-out's previous frame (1 frame in 6 in that shot: a cut-out a fifteenth of a second old).
 */
export function joinShots(frames: readonly number[], fps: number): string[] {
  return [
    ...frames.flatMap((f, i) => [`[${i}:v]trim=end_frame=${f},setpts=PTS-STARTPTS[s${i}v]`, shotSound(i, f, fps)]),
    `${frames.map((_, i) => `[s${i}v][s${i}a]`).join("")}concat=n=${frames.length}:v=1:a=1[cvj][ca]`,
    `[cvj]settb=1/${fps}[cv0]`,
  ];
}

/** The shots' sound alone as [ca], sample for sample as joinShots joins it (a pass from a kept picture). */
export function joinShotsSound(frames: readonly number[], fps: number): string[] {
  return [...frames.map((f, i) => shotSound(i, f, fps)), `${frames.map((_, i) => `[s${i}a]`).join("")}concat=n=${frames.length}:v=0:a=1[ca]`];
}

/**
 * Render an EDL: every shot in parallel, then one final pass for concat + captions + music mix. `report`: the render's
 * steps (shots, intro, graphics, look.*, cutfx.*, sfx, translate, final) and how far along it is, with a few words on
 * what it is doing.
 */
export async function renderEdl(edl: EDL, assets: Asset[], words: Word[], jobDir: string, output: string, report: Report = {}, opts: RenderOptions = {}): Promise<RenderResult> {
  const dir = path.join(jobDir, "render");
  const cacheDir = opts.cache ?? dir;
  const timings: Record<string, number> = {};
  const stage = stepTimer(timings, report.onStep);
  await mkdir(dir, { recursive: true });
  await mkdir(path.dirname(path.resolve(output)), { recursive: true });
  const byId = new Map(assets.map((a) => [a.id, a]));
  const run = limiter(config.concurrency);
  let done = 0;

  // Where each shot starts on the output timeline, so beats and zooms can be placed inside it (engine/timeline.ts).
  const starts = shotStarts(edl.shots);

  // B-roll cutaways are prepared alongside the shots (footage that went missing from the cache is skipped).
  const brolls = (edl.broll ?? []).filter((b) => b.file && existsSync(b.file) && b.end - b.start >= 0.5 && b.start < edl.duration - 0.3);
  const total = edl.shots.length + brolls.length;
  // The Character intro's shot, and the graphics drawn in Chrome (a look's own graphics are left to it).
  const introAt = edl.shots.findIndex((s) => s.intro && s.intro.at + s.intro.hold < shotDuration(s));
  const lookHandles = new Set<Graphic["type"]>(edl.design && isDesign(edl.design) ? DESIGN_INFO[edl.design].handles : []);
  const gfxWanted = (edl.graphics ?? []).filter((g) => !lookHandles.has(g.type));
  const has: Record<RenderPart, boolean> = {
    shots: true,
    intro: introAt >= 0,
    graphics: hasDrawnGraphics(gfxWanted),
    look: Boolean(edl.design),
    cutfx: Boolean(edl.fx?.outline || edl.fx?.clones),
    final: true,
  };
  const shares = new Shares<RenderPart>(Object.fromEntries(Object.entries(RENDER_SHARES).filter(([k]) => has[k as RenderPart])));
  const saying = new Map<RenderPart, string>();
  const part = (p: RenderPart, f: number, what?: string) => {
    if (what) saying.set(p, what);
    const whole = shares.set(p, f);
    const now = SAY_FIRST.map((k) => saying.get(k)).find(Boolean) ?? "Rendering";
    // A part's last words go out with its last report, then give way to the parts still running.
    if (f >= 1) saying.delete(p);
    report.onProgress?.(whole, now);
  };
  const shotsStep = startStep("shots", report.onStep);
  const shotDone = () => {
    done++;
    shotsStep.tick(done, total);
    part("shots", done / total, `Rendering shot ${done} of ${total}`);
  };
  part("shots", 0, `Rendering shot 1 of ${total}`);
  const shotsStart = performance.now();
  // Rendered shots and B-roll are kept in the project's render cache, named by what they're made from: a change that
  // keeps the cut (captions, music, text) renders no shot again, and a trim only the shots it touched.
  const caching = Boolean(opts.cache);
  let reused = 0;
  const brollJobs = brolls.map((b, i) =>
    run(async () => {
      const name = `broll-${keyOf({ v: RENDER_VERSION, file: b.file, d: Math.round((b.end - b.start) * 1000), layout: b.layout, out: [edl.width, edl.height, edl.fps] })}.mp4`;
      try {
        const hit = caching ? await fromCache(cacheDir, [name]) : null;
        let file = hit?.[0];
        if (file) reused++;
        else {
          file = path.join(dir, `broll_${String(i).padStart(2, "0")}.mp4`);
          await renderBroll(b, edl.width, edl.height, edl.fps, file);
          if (caching) file = await fileIntoCache(cacheDir, name, file);
        }
        shotDone();
        return { b, file };
      } catch (e) {
        console.warn(`[broll] "${b.query}" left out: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
        return null;
      }
    }),
  );
  // What each shot's render depends on: the same inputs give the same frames, so its key names cached work made from it.
  // Beats only shape a shot with beat bumps or shakes on: otherwise a trim further up, which moves the beats inside
  // every later shot, leaves those shots as they were.
  // A look that locks the camera to the head (Headline) is the camera: its shots keep their cuts, flashes and speed but
  // none of the moves that would change the head's size or place under the words (punch-ins, zooms, pans, shakes, beat
  // bumps).
  const lockCam = Boolean(edl.design && isDesign(edl.design) && DESIGN_INFO[edl.design].lock);
  const shots = lockCam ? edl.shots.map((s) => ({ ...s, effect: "none" as const })) : edl.shots;
  const inputs = shots.map((shot, i) => {
    const asset = byId.get(shot.assetId)!;
    const beats = shotBeats(edl, starts, i);
    const { pulses, zooms, beatFx } = lockCam ? { pulses: [], zooms: [], beatFx: { flashes: beats.beatFx.flashes } } : beats;
    const key = keyOf({ v: RENDER_VERSION, clip: asset.sha256, hdr: asset.hdr, audio: asset.hasAudio, size: [asset.width, asset.height], shot, out: [edl.width, edl.height, edl.fps], pulse: edl.beatPulse ?? 0, pulses, zooms, beatFx });
    return { asset, pulses, zooms, beatFx, key };
  });
  // The whole cut: the person's matte is made from these frames (Depth word, outline, trail).
  const cut = keyOf(inputs.map((x) => x.key));
  // A cached shot's JSON: the Character intro's result when the shot carries it (its file has the cut-out drawn in).
  interface ShotMeta {
    intro?: Pick<IntroResult, "box" | "model">;
  }
  const kept: Array<ShotMeta | undefined> = [];
  const fresh: boolean[] = [];
  const segFiles = await Promise.all(
    shots.map((shot, i) =>
      run(async () => {
        const { asset, pulses, zooms, beatFx, key } = inputs[i]!;
        const hit = caching ? await fromCache(cacheDir, [`shot-${key}.json`, `shot-${key}.mp4`]) : null;
        const meta = hit ? await readCachedJson<ShotMeta>(hit[0]!) : null;
        if (hit && meta) {
          kept[i] = meta;
          reused++;
          shotDone();
          return hit[1]!;
        }
        const file = path.join(dir, `seg_${String(i).padStart(3, "0")}.mp4`);
        await renderShot(shot, asset, edl, file, pulses, zooms, beatFx);
        fresh[i] = true;
        shotDone();
        return file;
      }),
    ),
  ).catch((e: unknown) => {
    shotsStep.end(true);
    throw e;
  });
  const cutaways = (await Promise.all(brollJobs)).filter((x): x is { b: Broll; file: string } => Boolean(x));
  shotsStep.end();
  part("shots", 1);
  timings.shots = Math.round(performance.now() - shotsStart);
  if (caching) console.log(`[render] ${reused} of ${edl.shots.length + brolls.length} shots and cutaways from the cache`);

  // Character intro (engine/intro.ts): drawn over its shot once every shot is rendered, when the machine has the most
  // memory free for the subject model. Never fatal: without it the shot keeps a plain freeze.
  let intro: IntroResult | null = null;
  const keptIntro = introAt >= 0 ? kept[introAt]?.intro : undefined;
  if (keptIntro) intro = { ...keptIntro, ms: 0 };
  else if (introAt >= 0) {
    part("intro", 0, "Cutting you out for the intro");
    try {
      intro = await stage("intro", () => applyIntro(segFiles[introAt]!, edl.shots[introAt]!.intro!, edl, (m) => console.warn(`[intro] ${m}`)));
      console.log(`[intro] ${intro.model ? `${intro.model} cut-out` : "no subject found, held without a cut-out"} in ${(intro.ms / 1000).toFixed(1)}s`);
    } catch (e) {
      console.warn(`[intro] left as a plain freeze: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    }
  }
  part("intro", 1);
  // Fresh shots join the cache; the intro's only once its cut-out was drawn (a failure may not happen next time).
  if (caching) {
    await Promise.all(
      segFiles.map(async (f, i) => {
        if (!fresh[i] || (i === introAt && !intro)) return;
        const { key } = inputs[i]!;
        segFiles[i] = await fileIntoCache(cacheDir, `shot-${key}.mp4`, f);
        await jsonIntoCache(cacheDir, `shot-${key}.json`, i === introAt && intro ? { intro: { box: intro.box, model: intro.model } } : {});
      }),
    );
  }

  // Motion graphics (engine/graphics-layer.ts), drawn in Chrome while the look is prepared. A look's own graphics are
  // left to it. Never fatal: graphics that couldn't be drawn go to the libass layer instead.
  const gfxP: Promise<PreparedGraphics | null> = has.graphics
    ? stage("graphics", (tick) =>
        prepareGraphics(edl, gfxWanted, dir, { dir: cacheDir }, intro?.box ?? null, (d, n) => {
          tick(d, n);
          part("graphics", d / n, `Drawing the graphics (${d} of ${n})`);
        }),
      ).then(
        (g) => {
          console.log(`[graphics] ${g.layers.length} drawn in Chrome: ${g.made} drawn (${g.captured} frames), ${g.reused} from the cache, ${(g.ms / 1000).toFixed(1)}s`);
          part("graphics", 1);
          return g;
        },
        (e: unknown) => {
          console.warn(`[graphics] drawn by libass instead: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
          part("graphics", 1);
          return null;
        },
      )
    : Promise.resolve(null);
  // A designed look (engine/design.ts): the person's matte and the look's drawings. Never fatal: without them the edit
  // renders with the classic graphics.
  let look: PreparedLook | null = null;
  if (edl.design) {
    part("look", 0, "Getting the look ready");
    try {
      look = await stage("look", () => prepareLook(edl, segFiles, dir, { dir: cacheDir, cut }, { onStep: within(report.onStep, "look."), onProgress: (f, what) => part("look", f, what) }));
      console.log(`[look] ${edl.design}: ${Object.entries(look.timings).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)}s`).join(" · ")} · ${look.drawn} drawn (${look.captured} frames), ${look.reused} from the cache${look.matteReused ? ` · ${look.matteReused} cut-out frames reused` : ""}`);
    } catch (e) {
      console.warn(`[look] ${edl.design} left off: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    }
    part("look", 1);
  }
  // Beat outline and Clone trail (engine/cutfx.ts): the person's matte, cut where they show. Never fatal either.
  let cutfx: PreparedCutFx | null = null;
  if (has.cutfx) {
    part("cutfx", 0, "Finding the shots you're in");
    try {
      cutfx = await stage("cutfx", () => prepareCutFx(edl, segFiles, dir, { dir: cacheDir, cut }, { onStep: within(report.onStep, "cutfx."), onProgress: (f, what) => part("cutfx", f, what) }));
      const what = [cutfx.outline && `outline on ${cutfx.outline.length} beats`, cutfx.clones && `trail ${cutfx.clones.length}x`].filter(Boolean).join(", ");
      const took = Object.entries(cutfx.timings).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)}s`).join(" · ");
      console.log(`[cutfx] ${what}, ${cutfx.clean}/${cutfx.judged} shots clear enough${took ? `: ${took}` : ""}${cutfx.matteReused ? ` · ${cutfx.matteReused} cut-out frames reused` : ""}`);
    } catch (e) {
      console.warn(`[cutfx] left off: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    }
    part("cutfx", 1);
  }
  // Graphics the look or the Chrome layer drew stay out of the caption layer.
  const gfx = await gfxP;
  const assEdl = look || gfx ? { ...edl, graphics: (edl.graphics ?? []).filter((g) => !look?.handled.has(g.type) && !gfx?.drawn.has(g.type)) } : edl;
  // Captions in another language: the same timing, translated words (engine/translate.ts). Speech spans and sounds
  // still follow the words as spoken.
  const language = edl.captions.enabled ? edl.captions.language : undefined;
  const captionWords = language ? await stage("translate", () => translateWords(words, language, (m) => console.warn(`[captions] ${m}`))) : words;
  await writeFile(path.join(dir, "overlay.ass"), buildAss(assEdl, captionWords, { introBox: intro?.box ?? null }), "utf8");

  const n = segFiles.length;
  const T = edl.duration;
  // Sound design: an effect for each thing that happens on screen (cuts, zooms, B-roll, text, emojis, numbers) and
  // for the odd word worth underlining. A designed look brings a sound for every beat it draws.
  let hasSfx = false;
  if (edl.sfx !== false) {
    part("final", 0, "Adding the sound effects");
    await stage("sfx", async () => {
      const events = designSound({ edl, lookEvents: look?.sfx });
      const vibe = edl.vibe ?? (edl.talking ? "talking" : "hype");
      const mixed = await writeSfxTrack(events, T, path.join(dir, "sfx.wav"), {
        seed: Math.round(T * 1000) + edl.shots.length,
        speech: speechSpans(words),
        // Music-driven edits have no voice to sit under: effects come up to meet the music.
        busDb: PALETTES[vibe].bus + (edl.music && !edl.talking ? 2 : 0),
      });
      hasSfx = mixed.written;
      edl.sfxLog = mixed.placed;
      console.log(`[sfx] ${mixed.placed.length} effects`);
    });
  }
  // The final pass's inputs: the shots, then what only the picture uses (the look's matte and drawings, the outline's
  // matte, cutaways), then the rest (music, sound effects, Chrome graphics, emojis). The picture's inputs keep their
  // places whatever the sound and the text, so its graph reads the same from one version to the next. Shots, drawings
  // and mattes may sit in the project's render cache, outside this folder.
  const rel = (f: string) => path.relative(dir, f);
  const shotArgs = segFiles.flatMap((f) => ["-i", rel(f)]);
  const picArgs: string[] = [];
  let picInputs = n;
  const lookInputs = look
    ? {
        matte: look.matte ? (picArgs.push("-i", rel(look.matte)), `[${picInputs++}:v]`) : undefined,
        layers: look.layers.map((l) => (picArgs.push(...layerInputArgs(l, dir)), { ...l, label: `[${picInputs++}:v]` })),
      }
    : null;
  const cutfxMatte = cutfx ? (picArgs.push("-i", rel(cutfx.matte)), `[${picInputs++}:v]`) : null;
  const brollInputs = cutaways.map((c) => (picArgs.push("-i", rel(c.file)), { ...c, label: `[${picInputs++}:v]` }));
  // Emojis: each image looped for as long as it shows (absolute paths: the pass runs inside the render folder).
  const pops = (edl.emojis ?? []).filter((e) => e.end - e.start >= 0.3 && e.start < edl.duration && existsSync(emojiFile(e.emoji)));

  const fontsDir = config.fontsDir;
  const hasFonts = existsSync(fontsDir) && readdirSync(fontsDir).some((f) => /\.(ttf|otf)$/i.test(f));
  // From the render folder. With the work folder on another drive the path stays absolute: escaped, its colon (and a
  // space, comma or apostrophe in a folder name) can't break the graph.
  const fontsOpt = hasFonts ? `:fontsdir=${graphValue(path.relative(dir, fontsDir).replace(/\\/g, "/"))}` : "";

  // The picture: the shots joined, the cutaways, the grade, the look and the outline or trail.
  const frames = shotFrames(edl.shots, edl.fps);
  const picture: string[] = joinShots(frames, edl.fps);
  // B-roll cutaways over the speaker (graded with everything else, captions still on top).
  let cv = "[cv0]";
  brollInputs.forEach((c, i) => {
    // A card sits centred near the top (the speaker stays visible below it); full cutaways cover the frame.
    const card = c.b.layout === "card";
    const x = card ? Math.round((edl.width - Math.round((edl.width * 0.86) / 2) * 2) / 2) : 0;
    const y = card ? Math.round(edl.height * 0.08) : 0;
    picture.push(`${c.label}setpts=PTS-STARTPTS+${n3(c.b.start)}/TB${holdToEnd(c.b.end, edl)}[brl${i}]`, `${cv}[brl${i}]overlay=${x}:${y}:eof_action=pass[cvb${i}]`);
    cv = `[cvb${i}]`;
  });
  // Cinema bars (a template effect): black bands top and bottom, drawn with the grade so text still sits on top.
  const bars = edl.fx?.letterbox ? "drawbox=x=0:y=0:w=iw:h=ih*0.085:color=black:t=fill,drawbox=x=0:y=ih*0.915:w=iw:h=ih*0.09:color=black:t=fill" : "";
  // Colour grade first, then the look's layers around the person, then the outline and the trail (after the grade, so
  // the neon stays pure), then text and graphics on top (so captions stay pure white).
  picture.push(`${cv}${[modernGrade(edl.grade), bars].filter(Boolean).join(",") || "null"}[graded]`);
  let pic = "[graded]";
  if (look && lookInputs) {
    const lk = lookGraph({ video: pic, matte: lookInputs.matte, cards: look.cards, layers: lookInputs.layers, person: look.person, bgGrade: look.bgGrade, always: look.always, lock: look.lock, hide: look.hide, finish: look.finish, width: edl.width, height: edl.height, fps: edl.fps, duration: edl.duration });
    picture.push(...lk.graph);
    pic = lk.out;
    // Slam word: the picture jolts as each word lands (text drawn after stays steady).
    if (look.jolts.length) {
      picture.push(`${pic}${joltFilter(edl.width, edl.height, look.jolts)}[lk_jolt]`);
      pic = "[lk_jolt]";
    }
  }
  if (cutfx && cutfxMatte) {
    const cf = cutFxGraph({ video: pic, matte: cutfxMatte, width: edl.width, height: edl.height, fps: edl.fps, duration: edl.duration, neon: edl.fx?.neon ?? "#FFFFFF", fx: cutfx });
    picture.push(...cf.graph);
    pic = cf.out;
  }

  /**
   * The rest of the pass on top of the picture `over`: the Chrome graphics, captions and emojis; and the sound, from
   * [ca] (the shots' sound joined) with music and effects. Its inputs are numbered from `first`.
   */
  const finish = (over: string, first: number) => {
    const args: string[] = [];
    const graph: string[] = [];
    let next = first;
    const musicIn = edl.music ? (args.push("-stream_loop", "-1", "-ss", n3(edl.music.start), "-i", edl.music.file), next++) : -1;
    const sfxIn = hasSfx ? (args.push("-i", "sfx.wav"), next++) : -1;
    const gfxInputs = (gfx?.layers ?? []).map((l) => (args.push("-i", rel(l.file)), { ...l, label: `[${next++}:v]` }));
    const popInputs = pops.map((e) => (args.push("-loop", "1", "-framerate", String(edl.fps), "-t", n3(e.end - e.start), "-i", emojiFile(e.emoji)), { ...e, label: `[${next++}:v]` }));
    // Motion graphics, each from its start, under the captions (and the watermark, which the libass layer draws last).
    let vv = over;
    gfxInputs.forEach((l, i) => {
      graph.push(`${l.label}trim=duration=${n3(Math.max(0.05, l.end - l.start))},setpts=PTS-STARTPTS+${n3(l.start)}/TB,format=rgba${holdToEnd(l.end, edl)}[gfx${i}]`, `${vv}[gfx${i}]overlay=0:${l.y}:format=auto:eof_action=pass[gfo${i}]`);
      vv = `[gfo${i}]`;
    });
    graph.push(`${vv}ass=overlay.ass${fontsOpt}[vass]`);
    // Emojis spring up above the captions (overshoot, settle, a gentle float, shrink away).
    let vo = "[vass]";
    if (popInputs.length) {
      const place = emojiPlacement(edl);
      popInputs.forEach((e, i) => {
        const d = e.end - e.start;
        const P = emojiPop(d);
        const S = expr(`max(2,trunc(${place.size}*(${P})/2)*2)`);
        graph.push(
          `${e.label}format=rgba,scale=w=${S}:h=${S}:eval=frame,setpts=PTS-STARTPTS+${n3(e.start)}/TB[emj${i}]`,
          `${vo}[emj${i}]overlay=x=${expr("(W-w)/2")}:y=${expr(`${place.y}-h/2`)}:eval=frame:eof_action=pass:format=auto[vem${i}]`,
        );
        vo = `[vem${i}]`;
      });
    }
    // Talking videos: clean the voice like a podcast editor would (rumble out, light denoise, even level, a touch of
    // presence), then bring it to -16 LUFS so music and effects always sit at the same distance under it.
    const voice = edl.talking
      ? "highpass=f=80,afftdn=nf=-25,acompressor=threshold=-20dB:ratio=3:attack=5:release=120:makeup=2,equalizer=f=3200:t=q:w=1.2:g=2,deesser=i=0.3,loudnorm=I=-16:TP=-3:LRA=9,aresample=48000,"
      : "";
    graph.push(`[ca]${voice}volume=${n3(edl.originalAudioVolume)}[base]`);
    if (edl.music) {
      const m = edl.music;
      graph.push(
        `[${musicIn}:a]atrim=end=${n3(T)},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,` +
          `volume=${n3(m.volume)},afade=t=out:st=${n3(Math.max(0, T - 1.5))}:d=1.5[m]`,
      );
      if (m.duck) {
        graph.push(`[base]asplit=2[b1][b2]`);
        graph.push(`[m][b2]sidechaincompress=threshold=0.04:ratio=6:attack=15:release=350[md]`);
        graph.push(`[b1][md]amix=inputs=2:duration=first:normalize=0[mixed]`);
      } else {
        graph.push(`[base][m]amix=inputs=2:duration=first:normalize=0[mixed]`);
      }
    } else {
      graph.push(`[base]anull[mixed]`);
    }
    // Every export lands at the loudness social apps play at (-14 LUFS, peaks under -2 dBTP, room for the AAC encoder), so nothing is quiet or clipped.
    // The last limiter is a safety net: one-pass loudnorm can overshoot its peak target on sharp sounds (sound effects),
    // and the AAC encoder adds a little more. It runs at 4x the sample rate (loudnorm already works at 192 kHz), so it
    // also catches the peaks that form between samples, and holds them under -2 dBFS before the step down to 48 kHz.
    const master = "alimiter=limit=0.95,loudnorm=I=-14:TP=-2:LRA=11,aresample=192000,alimiter=limit=0.79:attack=1:release=50:level=disabled,aresample=48000";
    if (hasSfx) graph.push(`[mixed][${sfxIn}:a]amix=inputs=2:duration=first:normalize=0,${master}[aout]`);
    else graph.push(`[mixed]${master}[aout]`);
    return { args, graph, vo };
  };

  type Pass = { args: string[]; graph: string[]; vo: string };
  /** Everything from the inputs. */
  const fullPass = (): Pass => {
    const f = finish(pic, picInputs);
    return { args: [...shotArgs, ...picArgs, ...f.args], graph: [...picture, ...f.graph], vo: f.vo };
  };
  /** From a kept picture: the shots for their sound only, the picture, then the rest as in the full pass. */
  const picturePass = (file: string): Pass => {
    const f = finish(`[${n}:v]`, n + 1);
    const sound = joinShotsSound(frames, edl.fps);
    return { args: [...shotArgs, "-i", rel(file), ...f.args], graph: [...sound, ...f.graph], vo: f.vo };
  };

  // The picture is kept in the project's render cache when it's slow to make (a look, an outline or a trail): a new
  // version that keeps it (new captions, text, graphics, emojis, music or sound) starts from that file, about half the
  // pass, instead of compositing it all again. It's named by everything it's made from, so only files the cache names
  // by their content may go into it (a shot left out of the cache, say, means the picture isn't kept).
  const picFiles = [...segFiles, ...(look ? [...(look.matte ? [look.matte] : []), ...look.layers.map((l) => l.file)] : []), ...(cutfx ? [cutfx.matte] : []), ...cutaways.map((c) => c.file)];
  // About 4.4 MB a second at 1080x1920 (130 MB for 30 s): one that would take over a quarter of all projects' render
  // caches (RENDER_CACHE_GB, lib/retention.ts) isn't kept, it would push out everything else.
  const pictureBytes = T * 4.4e6 * ((edl.width * edl.height) / (1080 * 1920));
  const roomy = pictureBytes <= ((Number(process.env.RENDER_CACHE_GB) || 8) * 1024 ** 3) / 4;
  const keepable = caching && roomy && Boolean(look || cutfx) && picFiles.every((f) => path.dirname(path.resolve(f)) === path.resolve(cacheDir));
  // Inputs by name only: the picture's own pass runs inside the cache.
  const picInputArgs = [...shotArgs, ...picArgs].map((x, i, a) => (a[i - 1] === "-i" ? path.basename(x) : x));
  const picName = keepable ? `picture-${keyOf({ v: RENDER_VERSION, p: PICTURE_VERSION, inputs: picInputArgs, graph: picture, out: pic, size: [edl.width, edl.height, edl.fps], T: n3(T), enc: PICTURE_ENCODE })}.mp4` : null;
  const keptPicture = picName ? (await fromCache(cacheDir, [picName]))?.[0] : undefined;
  if (picName && !keptPicture) {
    // Made in the worker's spare time (engine/spare-time.ts), once this version is out: written in this pass, it would
    // add about a fifth to it, for a next version that may never come.
    const name = picName;
    laterInSpareTime({
      key: path.join(cacheDir, name),
      what: `kept the picture below the captions (${name})`,
      run: async (signal) => {
        const part = `${name}.part`;
        try {
          const graph = [...picture, "[ca]anullsink"].join(";");
          await ffmpeg(["-v", "error", ...picInputArgs, "-filter_complex", graph, "-map", pic, ...PICTURE_ENCODE, "-r", String(edl.fps), "-t", n3(T), "-an", "-f", "mp4", part], { cwd: cacheDir, signal, lowPriority: true });
          await rename(path.join(cacheDir, part), path.join(cacheDir, name));
        } finally {
          await rm(path.join(cacheDir, part), { force: true });
        }
      },
    });
  }

  const encode = [
    "-map",
    "[vout]",
    "-map",
    "[aout]",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "21",
    "-pix_fmt",
    "yuv420p",
    "-r",
    String(edl.fps),
    "-c:a",
    "aac",
    "-b:a",
    "160k",
    "-movflags",
    "+faststart",
    "-t",
    n3(T),
    path.resolve(output),
  ];
  // The quality check's picture half and the version's stills ride along: the finished frames are measured as they are
  // encoded, instead of decoding the file again afterwards (a full-size H.264 decode, the slow part of the check).
  const tap = opts.qc ? qcGraph("[vqc]", null, opts.qc.stills, true) : null;
  /** A pass's FFmpeg arguments, plain or with the quality tap. */
  const argsOf = (p: Pass, tapped: boolean): string[] =>
    tapped && tap
      ? [...p.args, "-filter_complex", [...p.graph, `${p.vo}${LIMITED_RANGE},split=2[vout][vqc0]`, `[vqc0]trim=duration=${n3(T)}[vqc]`, ...tap.graph].join(";"), ...encode, ...tap.outputs]
      : [...p.args, "-filter_complex", [...p.graph, `${p.vo}${LIMITED_RANGE}[vout]`].join(";"), ...encode];
  const stopped = (e: unknown) => !(e instanceof CommandError) || / (stopped|not started|failed to start): /.test(e.message);
  const why = (e: unknown) => (e instanceof Error ? e.message : String(e)).trim().split(/\r?\n/).slice(-2).join(" ").slice(0, 300);

  part("final", 0, "Putting it all together");
  const qcLog = await stage("final", async (tick): Promise<string | undefined> => {
    // The status counts the seconds of video written, from FFmpeg's frame count (its own clock is the slowest of the
    // pass's outputs, and steps back near the end). Each attempt counts from zero.
    const counter = () => {
      let at = 0;
      return ({ frame, time }: FfmpegProgress) => {
        const sec = frame !== null ? frame / edl.fps : time;
        if (sec === null) return;
        at = Math.min(T, Math.max(at, sec));
        tick(Math.round(at * 10) / 10, Math.round(T * 10) / 10);
        part("final", at / T, `Putting it all together (${Math.floor(at)} of ${Math.round(T)} s)`);
      };
    };
    /** Run a pass, with the quality tap when asked; if the tap fails, plainly (the video matters more than measuring it here, and the quality check then decodes the file as before). Kept with the job's files, so a slow or broken pass can be run again by hand. */
    const go = async (p: Pass): Promise<string | undefined> => {
      const run = async (tapped: boolean) => {
        const a = argsOf(p, tapped);
        await writeFile(path.join(dir, "final-args.json"), JSON.stringify(a));
        return ffmpeg(a, { cwd: dir, onProgress: counter() });
      };
      if (!tap) {
        await run(false);
        return undefined;
      }
      try {
        return (await run(true)).stderr;
      } catch (e) {
        if (stopped(e)) throw e;
        console.warn(`[render] final pass failed with the quality tap, rendering without it: ${why(e)}`);
        await run(false);
        return undefined;
      }
    };
    if (keptPicture) {
      try {
        const log = await go(picturePass(keptPicture));
        console.log(`[render] the picture below the captions came from the cache`);
        return log;
      } catch (e) {
        // A stopped job stays stopped. Else the kept picture is suspect: it goes, and the picture is made again.
        if (stopped(e)) throw e;
        console.warn(`[render] the kept picture didn't work, compositing it again: ${why(e)}`);
        await rm(keptPicture, { force: true });
      }
    }
    return go(fullPass());
  });
  part("final", 1);
  return { output: path.resolve(output), duration: T, timings, qcLog };
}
