import { createHash } from "node:crypto";
import { closeSync, openSync, readSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { throwIfJobAborted } from "./abort";
import { BACKDROP, BEAT_TAIL, DESIGN_INFO, FULL_SCREEN, SCENE_FADE, designData, designSfx, isDesign, joltTimes, matteRanges, medianHead, ribbonText, type Beat, type Design, type DesignData, type HeadSample } from "./design";
import { designPage } from "./design-page";
import { ffSum, quote } from "./ffexpr";
import { ffmpeg } from "./ffmpeg";
import { headLock, type HeadLock } from "./head-lock";
import { zoomCrop } from "./motion";
import { fileIntoCache, fromCache, jsonIntoCache, keyOf, readCachedJson } from "./render-cache";
import { renderLayers, type LayerJob } from "./html-layer";
import { notebookCards, type CardShot } from "./looks/notebook";
import { cleanMatte, frameSelect, matteAvailable, MatteMemo, matteSize, personAlpha, personMatte, type HeadBox, type Matte } from "./segment";
import type { SfxEvent } from "./sfx";
import { Shares, stepTimer, type Report } from "./steps";
import { cutTimes, shotJoinList } from "./timeline";
import type { EDL, Graphic } from "./types";

/**
 * Everything a designed look needs before the final render pass: the person's matte (the whole video, or only while a
 * word is behind them), and the look's drawings: each beat on its own (Headline's giant word and thin line apart), the
 * shade under the words (one small drawing for the whole edit), each section's background and loop. renderEdl calls
 * this once the shots are rendered; if anything here fails, the edit renders without the look.
 *
 * Drawings and mattes are kept in the project's render cache, named by what they're drawn from: a new version that
 * only changes text redraws just the beats that changed, and one that changes music or sounds redraws nothing.
 */

/** The model's input for looks that cut the person out for the whole video: a finer edge than the default 224. */
const ALWAYS_SIDE = 256;

export interface LookLayer {
  /**
   * set = a section's background (opaque), glow = a section's still glow under its loop, loop = a cycle repeated behind
   * the person, shade = the shade under the words (drawn at a quarter of the size), beat = one beat's drawing,
   * backdrop = a still under one beat (Chrome's full-screen scenes: their lit glass, held under their words).
   */
  kind: "set" | "glow" | "loop" | "shade" | "beat" | "backdrop";
  z: "bg" | "behind" | "front";
  /** The drawing (in the render folder or the project's cache). */
  file: string;
  /** Where its rows start in the frame (drawings capture only the rows they use). */
  y: number;
  /** When it shows (seconds on the edit's timeline). */
  start: number;
  end: number;
  /** Fade in at the start (sections crossfade). */
  fadeIn?: number;
  /** Fade out at the end. */
  fadeOut?: number;
}

export interface PreparedLook {
  look: Design;
  /**
   * The person's cut-out; null for a look with no one cut out: its footage sits in a card (cards), or no one is on
   * screen (DesignInfo.matte "none": its drawings are the whole picture).
   */
  matte: string | null;
  /** The footage in a card (DESIGN_INFO.cards): how it moves, for lookGraph (null when it never shows). */
  cards?: CardShot | null;
  layers: LookLayer[];
  /** Graphics the look drew itself (left out of the caption layer). */
  handled: Set<Graphic["type"]>;
  sfx: SfxEvent[];
  person: { shadow?: boolean; outline?: boolean };
  bgGrade?: string;
  /** Matte mode: "always" looks get a firmer edge (their person sits on a new background). */
  always: boolean;
  /** Slam word: when the camera jolts (seconds). */
  jolts: number[];
  /** Headline: the camera locked to the head (the crop lookGraph applies to the picture and the cut-out together). */
  lock?: HeadLock;
  timings: Record<string, number>;
  /** Frames actually captured (the rest repeated the frame before or came from the cache). */
  captured: number;
  /** Drawings made this time, and drawings taken from the cache. */
  drawn: number;
  reused: number;
  /** Cut-out frames whose picture an earlier version had already been through the model (MatteMemo). */
  matteReused: number;
  /** When the person is hidden (seconds): a look whose full-screen scenes show its set alone (DesignInfo.alone). */
  hide?: Array<[number, number]>;
  /** FFmpeg filters over the finished look (DesignInfo.finish). */
  finish?: string;
}

const r3 = (v: number) => Math.round(v * 1000) / 1000;
const quantHead = (h: HeadBox): HeadBox => ({ x: r3(h.x), y: r3(h.y), w: r3(h.w), ...(h.top !== undefined && h.top !== null ? { top: r3(h.top) } : {}) });

/**
 * The head in one probe frame (as segment.ts measures it for Matte.head): the top of the person, and the rows about one
 * head-height below it. Specks and stray blobs are cleared first, so a bright spot on the wall isn't taken for a head.
 */
export function headIn(raw: Uint8Array, w: number, h: number): HeadBox | null {
  const { alpha, largest } = cleanMatte(raw, w, h);
  if (largest < 0.015) return null;
  let top = -1;
  for (let y = 0; y < h && top < 0; y++) {
    let n = 0;
    for (let x = 0; x < w; x++) if (alpha[y * w + x]! > 128) n++;
    if (n >= Math.max(2, w * 0.02)) top = y;
  }
  if (top < 0) return null;
  const band = Math.max(4, Math.round(h * 0.16));
  let sumX = 0;
  let n = 0;
  let minX = w;
  let maxX = 0;
  for (let y = top; y < Math.min(h, top + band); y++) {
    for (let x = 0; x < w; x++) {
      if (alpha[y * w + x]! <= 128) continue;
      sumX += x;
      n++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
  }
  if (!n) return null;
  return { x: sumX / n / w, y: (top + band * 0.55) / h, w: Math.min(0.6, (maxX - minX + 1) / w), top: top / h };
}

/**
 * The head as headIn finds it, measured finer for the camera that locks onto it: the top between rows (where the share
 * of the row the cut-out covers crosses headIn's line), the centre weighted by the cut-out's soft edge. A head drifting
 * slowly then moves the camera smoothly, not a whole matte pixel (five of the picture's) at a time. On average the same
 * place headIn measures, so it holds the head where the words were laid out around it.
 */
export function lockPoint(raw: Uint8Array, w: number, h: number): HeadBox | null {
  const { alpha, largest } = cleanMatte(raw, w, h);
  if (largest < 0.015) return null;
  const line = Math.max(2, w * 0.02);
  const cover = (y: number) => {
    let s = 0;
    for (let x = 0; x < w; x++) s += alpha[y * w + x]!;
    return s / 255;
  };
  let top = -1;
  let before = 0;
  for (let y = 0; y < h && top < 0; y++) {
    const c = cover(y);
    // headIn's top is the first whole row past the line: on average half a row below where the line is crossed.
    if (c >= line) top = y === 0 ? 0 : y - 0.5 + (line - before) / Math.max(1e-6, c - before);
    before = c;
  }
  if (top < 0) return null;
  const band = Math.max(4, Math.round(h * 0.16));
  let sx = 0;
  let sw = 0;
  let minX = w;
  let maxX = 0;
  for (let y = Math.max(0, Math.round(top)); y < Math.min(h, Math.round(top) + band); y++) {
    for (let x = 0; x < w; x++) {
      const a = alpha[y * w + x]!;
      if (!a) continue;
      sx += a * x;
      sw += a;
      if (a > 128) {
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
      }
    }
  }
  if (!sw) return null;
  return { x: sx / sw / w, y: (top + band * 0.55) / h, w: Math.min(0.6, Math.max(1, maxX - minX + 1) / w), top: top / h };
}

/** The head in every frame of a cut-out, null where nobody is in it (for the camera that locks onto the head). */
async function matteHeads(m: Matte, dir: string): Promise<Array<HeadBox | null>> {
  const raw = path.join(dir, "look-matte-heads.gray");
  await ffmpeg(["-v", "error", "-y", "-i", m.file, "-f", "rawvideo", "-pix_fmt", "gray", raw]);
  const buf = await readFile(raw);
  await rm(raw, { force: true });
  const plane = m.width * m.height;
  const out: Array<HeadBox | null> = [];
  for (let i = 0; i + plane <= buf.length; i += plane) out.push(lockPoint(buf.subarray(i, i + plane), m.width, m.height));
  return out;
}

/** One beat on its own, its times moved to start at 0 (a beat that only moved reuses its drawing). */
function beatData(d: DesignData, b: Beat): { data: DesignData; len: number } {
  const s = b.start;
  const len = Math.min(d.duration - s + BEAT_TAIL, b.end - s + BEAT_TAIL);
  const beat: Beat = { ...b, id: b.id, start: 0, end: r3(b.end - s), ...(b.items ? { items: b.items.map((it) => ({ text: it.text, at: r3(it.at - s), ...(it.key ? { key: true } : {}) })) } : {}) };
  const icons: Record<string, string> = {};
  for (const k of ["check", "arrow", ...(b.icon ? [b.icon] : [])]) if (d.icons[k]) icons[k] = d.icons[k]!;
  // The shade is drawn on its own (lookDrawings), not in every frame of every word.
  return { data: { ...d, part: "beats", duration: r3(Math.max(0.2, len)), head: b.head ?? d.head, beats: [beat], scenes: [], icons, shade: false }, len: Math.max(0.2, len) };
}

export interface LookDrawing {
  /** Its cache name: a hash of everything it's drawn from. */
  name: string;
  job: Omit<LayerJob, "out">;
  ext: "mov" | "png";
}

/** Frames a second for the head probe: about 16 over the video, at most 2 a second and at least one every 2 s. */
const probeFps = (duration: number) => (duration <= 12 ? 2 : duration <= 24 ? 1 : 0.5);

/**
 * The frames the head probe looks at (frame numbers in the joined edit): each shot's first frame, then one every `step`
 * seconds of the shot. They depend only on the shot, never on where it sits in the edit, so a trim that moves a shot
 * moves its frames with it, exactly as it moves the shot's beats.
 */
export function probeFrames(duration: number, fps: number, cuts: number[], step: number): number[] {
  const frames = Math.max(1, Math.round(duration * fps));
  const starts = [...new Set([0, ...cuts.map((c) => Math.round(c * fps))])].filter((f) => f >= 0 && f < frames).sort((a, b) => a - b);
  const every = Math.max(1, Math.round(step * fps));
  return starts.flatMap((s, i) => {
    const end = starts[i + 1] ?? frames;
    return Array.from({ length: Math.ceil((end - s) / every) }, (_, k) => s + k * every);
  });
}

/**
 * Where the head is over the edit, for laying out the beats: the person model on the probe's frames (probeFrames), each
 * known by its own time. The memo has every frame of a shot an earlier version saw, so after a trim only the changed
 * shot goes through the model, and the beats of the shots that moved are laid out as before (their drawings reused).
 */
async function probeHeads(
  video: string,
  o: { width: number; height: number; duration: number; fps: number; cuts: number[]; step: number; memo: MatteMemo; dir: string; onFrame?: (done: number, total: number) => void },
): Promise<{ heads: HeadSample[]; coverage: number; pictures: string[] }> {
  const { w, h } = matteSize(o.width, o.height);
  const picks = probeFrames(o.duration, o.fps, o.cuts, o.step);
  const raw = path.join(o.dir, "look-probe.rgb");
  await ffmpeg(["-v", "error", "-y", "-i", video, "-vf", `${frameSelect(picks)},scale=${w}:${h}:flags=bilinear`, "-fps_mode", "passthrough", "-f", "rawvideo", "-pix_fmt", "rgb24", raw]);
  const rgb = Buffer.alloc(w * h * 3);
  const heads: HeadSample[] = [];
  const pictures: string[] = [];
  let withPerson = 0;
  let ran = 0;
  const fd = openSync(raw, "r");
  try {
    for (let k = 0; k < picks.length; k++) {
      if (readSync(fd, rgb, 0, rgb.length, null) !== rgb.length) break;
      throwIfJobAborted();
      const picture = createHash("md5").update(rgb).digest("hex");
      let got = o.memo.get(picture);
      if (!got) {
        const alpha = await personAlpha(rgb, w, h);
        ran++;
        let on = 0;
        for (let i = 0; i < alpha.length; i++) if (alpha[i]! > 128) on++;
        got = { alpha, on };
        o.memo.add(picture, got);
      }
      pictures.push(picture);
      if (got.on > w * h * 0.02) withPerson++;
      const head = got.on ? headIn(got.alpha, w, h) : null;
      if (head) heads.push({ t: picks[k]! / o.fps, head: quantHead(head) });
      o.onFrame?.(k + 1, picks.length);
    }
  } finally {
    closeSync(fd);
    await rm(raw, { force: true });
  }
  if (process.env.MATTE_DEBUG) console.log(`[probe] ${ran} of ${pictures.length} frames through the model (${pictures.length - ran} from the memo)`);
  return { heads, coverage: pictures.length ? withPerson / pictures.length : 0, pictures };
}

/**
 * A section's head for its loop, on a coarse grid (about 30 px across, 40 px down): a ring a third of the frame wide
 * doesn't show a shift that small, and sections of the same colour whose speaker barely moved (a locked-off camera, no
 * punch-ins) then share one loop instead of each drawing its own.
 */
function loopHead(h: HeadBox): HeadBox {
  const snap = (v: number, step: number) => Math.round(v / step) * step;
  return { ...h, x: snap(h.x, 0.028), y: snap(h.y, 0.02), w: snap(h.w, 0.04), ...(h.top != null ? { top: snap(h.top, 0.02) } : {}) };
}

/**
 * Every drawing a look needs for this plan (pure): each beat on its own (its times starting at 0), each colour's set,
 * each section's loop, named by what they're drawn from so a new version finds the ones that didn't change.
 */
export function lookDrawings(plan: DesignData, look: Design, size: { width: number; height: number; fps: number }) {
  const info = DESIGN_INFO[look];
  // Named by the page itself too (and by the renderer): a change to how the look is drawn draws everything again.
  // chrome-2: the first capture waits for the page to paint (a still drawn before could have see-through squares).
  const v = keyOf({ page: designPage((file) => file, look), renderer: "chrome-2" });
  const content = (data: DesignData) => ({ comp: "design" as const, look, data });
  const { width: W, height: H, fps } = size;
  const drawings: LookDrawing[] = [];
  const add = (d: LookDrawing) => {
    if (!drawings.some((x) => x.name === d.name)) drawings.push(d);
  };
  const beats = plan.beats.flatMap((b) => {
    const { data, len } = beatData(plan, b);
    // Headline's giant word and thin line are drawn apart (DesignData.only), the line stacked over the word.
    const parts: Array<DesignData["only"]> = look === "headline" && b.items?.length ? ["big", "thin"] : [undefined];
    return parts.map((only) => {
      const part = only ? { ...data, only } : data;
      const name = `look-beat-${keyOf({ v, data: part, fps })}`;
      add({ name, ext: "mov", job: { content: content(part), width: W, height: H, fps, duration: part.duration, band: true } });
      return { beat: b, name, len };
    });
  });
  // The shade under the words, for the whole edit: a soft gradient, so a quarter of the size scaled back up loses
  // nothing, and only the frames where it fades are captured. In the words' own drawings it made every frame big (a
  // soft shadow over most of the picture) and nearly halved how fast they were drawn.
  let shade: string | null = null;
  if (plan.shade && plan.beats.length) {
    const q = { width: Math.max(2, Math.round(W / SHADE_SCALE)), height: Math.max(2, Math.round(H / SHADE_SCALE)) };
    const data: DesignData = { ...plan, part: "shade", W: q.width, H: q.height, scenes: [], captions: null, icons: {} };
    shade = `look-shade-${keyOf({ v, data, fps })}`;
    add({ name: shade, ext: "mov", job: { content: content(data), ...q, fps, duration: data.duration } });
  }
  const setName = (variant: number) => `look-set-${keyOf({ v, look, variant, W, H, head: plan.head })}`;
  if (info.set) {
    for (const variant of [...new Set(plan.scenes.map((s) => s.variant))]) {
      const data: DesignData = { ...plan, part: "set", variant, duration: 1, beats: [], scenes: [], captions: null, icons: {} };
      add({ name: setName(variant), ext: "png", job: { content: content(data), width: W, height: H, fps: 1, duration: 1, still: true } });
    }
  }
  // Full-screen scenes (Chrome's, Gilded's, Velvet's): each colour's lit backdrop, a still drawn once (the scene's own
  // drawing has its words and its way in).
  const backdropName = (variant: number) => `look-backdrop-${keyOf({ v, look, variant: variant % 2, W, H })}`;
  for (const b of plan.beats) {
    if (!FULL_SCREEN.has(b.kind) || info.alone) continue;
    const data: DesignData = { ...plan, part: "backdrop", variant: b.variant % 2, duration: 1, beats: [], scenes: [], captions: null, icons: {} };
    add({ name: backdropName(b.variant), ext: "png", job: { content: content(data), width: W, height: H, fps: 1, duration: 1, still: true } });
  }
  const loops: string[] = [];
  const glows: string[] = [];
  if (info.loop) {
    const { fps: lfps, seconds } = info.loop;
    plan.scenes.forEach((s, i) => {
      const loopText = look === "ribbon" ? ribbonText(plan.beats, s, i) : undefined;
      const data: DesignData = { ...plan, part: "loop", variant: s.variant, duration: seconds, head: loopHead(s.head ?? plan.head), beats: [], scenes: [], captions: null, icons: {}, loopSeconds: seconds, ...(loopText ? { loopText } : {}) };
      const name = `look-loop-${keyOf({ v, data, lfps })}`;
      loops.push(name);
      add({ name, ext: "mov", job: { content: content(data), width: W, height: H, fps: lfps, duration: seconds, band: true } });
      if (info.glow) {
        const still: DesignData = { ...data, part: "glow", duration: 1, loopSeconds: undefined, loopText: undefined };
        const glow = `look-glow-${keyOf({ v, data: still })}`;
        glows.push(glow);
        add({ name: glow, ext: "png", job: { content: content(still), width: W, height: H, fps: 1, duration: 1, still: true, band: true } });
      }
    });
  }
  return { drawings, beats, shade, setName, backdropName, loops, glows };
}

/** How much smaller the shade is drawn than the frame. */
const SHADE_SCALE = 4;

/**
 * `cache`: where mattes and drawings are kept between versions, and the key of the cut they were made from
 * (renderEdl: a hash of every shot's render inputs). `report`: the look's steps (join, probe, matte, draw) and how far
 * along it is.
 */
export async function prepareLook(edl: EDL, segFiles: string[], dir: string, cache: { dir: string; cut: string }, report: Report = {}): Promise<PreparedLook> {
  const look = edl.design;
  if (!look) throw new Error("no look on this edit");
  // Edits saved before a look was retired keep their name; they render with the classic graphics.
  if (!isDesign(look)) throw new Error(`the ${String(look)} look is no longer available`);
  if (DESIGN_INFO[look].matte === "none") return prepareDrawnLook(edl, look, dir, cache, report);
  if (!matteAvailable()) throw new Error("the cut-out model isn't installed (assets/models/modnet.onnx)");
  const info = DESIGN_INFO[look];
  const always = info.matte === "always";
  const timings: Record<string, number> = {};
  const t = stepTimer(timings, report.onStep);
  // How far along the look is: the quick look for the head, then the cut-out with the drawings alongside it. What the
  // cache already has counts as done. While the cut-out runs, the drawings move the bar but not the words.
  const shares = new Shares<"join" | "probe" | "matte" | "draw">({ join: 1, probe: 12, matte: 60, draw: 27 });
  let doing = "Getting the look ready";
  let cutting = false;
  let drawing = false;
  const moved = (part: "join" | "probe" | "matte" | "draw", f: number, what?: string) => {
    if (what) doing = what;
    report.onProgress?.(shares.set(part, f), doing);
  };
  const pct = (done: number, total: number) => `${Math.round((done / Math.max(1, total)) * 100)}%`;

  // 1. The edit without captions or graphics, as one file (the shots share codec settings, so they join without a re-encode).
  const list = path.join(dir, "look-list.txt");
  await writeFile(list, shotJoinList(segFiles, edl.shots, edl.fps, (f) => path.relative(dir, f).replace(/\\/g, "/")), "utf8");
  const clean = path.join(dir, "look-clean.mp4");
  await t("join", () => ffmpeg(["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.basename(list), "-c", "copy", "-an", path.basename(clean)], { cwd: dir }));
  moved("join", 1, "Finding you in the frame");

  const plan0 = designData(edl, look, null);
  if (!plan0.beats.length && !info.set && !info.loop) throw new Error("no key phrases to put behind the person");
  const size = { width: edl.width, height: edl.height, duration: edl.duration };
  const cuts = cutTimes(edl.shots, edl.fps);

  // The model's answers are kept by picture between versions (MatteMemo): after a trim or a reorder, only the shots
  // that changed go through the model again, and the head is found in the same frames, so the drawings are reused too.
  const memoTmp = await mkdtemp(path.join(dir, "memo-"));
  const openMemo = async (name: string, side: number | undefined, clean: boolean) => {
    const hit = await fromCache(cache.dir, [`${name}.json`, `${name}.mkv`]);
    return MatteMemo.open(hit ? [hit[0]!.slice(0, -".json".length)] : [], { ...matteSize(edl.width, edl.height, side), clean, tmp: memoTmp });
  };
  const keepMemo = async (memo: MatteMemo, name: string, pictures: Array<string | null> | undefined) => {
    const base = path.join(memoTmp, name);
    if (!pictures || !memo.added || !(await memo.save(base, pictures))) return;
    await fileIntoCache(cache.dir, `${name}.mkv`, `${base}.mkv`);
    await fileIntoCache(cache.dir, `${name}.json`, `${base}.json`);
  };

  // 2. Where the head is over time (and whether anyone is there): a quick look at a frame or two a second, kept per cut
  //    so every version places its graphics the same way (and so reuses their drawings). Each beat is laid out around
  //    the head while it's up, so someone who leans in doesn't cover the words behind them. The frames are taken at the
  //    same places in each shot (probeFrames) and known by their own times: after a trim, the samples of a shot that
  //    moved move with it, as its beats do, so those beats are laid out the same and their drawings reused.
  const probeName = `look-probe-${keyOf({ v: 3, cut: cache.cut })}`;
  const probeHit = await fromCache(cache.dir, [`${probeName}.json`]);
  let probe = probeHit ? await readCachedJson<{ head: HeadBox | null; coverage: number; heads?: HeadSample[] }>(probeHit[0]!) : null;
  if (!probe) {
    const memo = await openMemo("look-memo-probe", undefined, false);
    try {
      const got = await t("probe", (tick) =>
        probeHeads(clean, {
          ...size,
          fps: edl.fps,
          cuts,
          step: 1 / probeFps(edl.duration),
          memo,
          dir,
          onFrame: (d, n) => {
            tick(d, n);
            moved("probe", d / n, `Finding you in the frame (${pct(d, n)})`);
          },
        }),
      );
      await keepMemo(memo, "look-memo-probe", got.pictures);
      probe = { head: got.heads.length ? quantHead(medianHead(got.heads)) : null, coverage: got.coverage, heads: got.heads };
    } finally {
      memo.close();
    }
    await jsonIntoCache(cache.dir, `${probeName}.json`, probe);
  }
  moved("probe", 1);
  if (probe.coverage < 0.3) throw new Error("no person in most of the frames, so the look was left off");

  // 3. The cut-out: the whole video (a new background goes behind the person), or only while a word is behind them.
  //    The same cut gives the same matte, so a new version that only changes text, music or graphics reuses it.
  const plan = designData(edl, look, probe.head, probe.heads ?? [], 1 / probeFps(edl.duration));
  const fps = 15;
  const ranges = always ? undefined : matteRanges(plan.beats);
  const matteOpts = always ? { side: ALWAYS_SIDE, clean: true, fill: true } : {};
  const matteName = `look-matte-${keyOf({ v: 6, cut: cache.cut, fps, ranges: ranges ?? "all", ...matteOpts })}`;
  const memoName = always ? "look-memo-scene" : "look-memo-word";
  let matteReused = 0;
  const hit = await fromCache(cache.dir, [`${matteName}.json`, `${matteName}.mkv`]);
  const saved = hit ? await readCachedJson<Matte>(hit[0]!) : null;
  const cached = hit && saved ? { ...saved, file: hit[1]! } : null;
  // A look whose footage sits in a card cuts nobody out.
  const matteP: Promise<Matte | null> = info.cards
    ? Promise.resolve(null)
    : cached
    ? Promise.resolve(cached)
    : t("matte", async (tick) => {
        const memo = await openMemo(memoName, matteOpts.side, Boolean(matteOpts.clean));
        cutting = true;
        try {
          const { pictures, ...m } = await personMatte(clean, path.join(dir, "look-matte.mkv"), {
            ...size,
            fps,
            ...(ranges ? { ranges } : {}),
            ...matteOpts,
            steady: true,
            cuts,
            memo,
            srcFps: edl.fps,
            onFrame: (d, n) => {
              tick(d, n);
              moved("matte", d / n, `Cutting you out (${pct(d, n)})`);
            },
          });
          await keepMemo(memo, memoName, pictures);
          matteReused = memo.hits;
          const file = await fileIntoCache(cache.dir, `${matteName}.mkv`, m.file);
          await jsonIntoCache(cache.dir, `${matteName}.json`, { ...m, file });
          return { ...m, file };
        } finally {
          cutting = false;
          memo.close();
        }
      });
  matteP.catch(() => undefined);
  void matteP.then(() => moved("matte", 1, drawing ? "Drawing the look" : undefined), () => undefined);

  // 4. The drawings, in Chrome on a transparent background while the cut-out runs. Any already in the cache are reused.
  const { drawings, beats: beatAt, shade: shadeName, setName, backdropName, loops: loopNames, glows: glowNames } = lookDrawings(plan, look, { width: edl.width, height: edl.height, fps: edl.fps });
  const scenes = plan.scenes;

  const found = new Map<string, { file: string; y: number }>();
  await Promise.all(
    drawings.map(async (d) => {
      const got = await fromCache(cache.dir, [`${d.name}.json`, `${d.name}.${d.ext}`]);
      const meta = got ? await readCachedJson<{ y: number }>(got[0]!) : null;
      if (got && meta) found.set(d.name, { file: got[1]!, y: meta.y });
    }),
  );
  const missing = drawings.filter((d) => !found.has(d.name));
  const jobs: LayerJob[] = missing.map((d) => ({ ...d.job, out: path.join(dir, `${d.name}.${d.ext}`) }));
  if (!jobs.length) moved("draw", 1);
  drawing = jobs.length > 0;
  const drawn = jobs.length
    ? t("draw", (tick) =>
        renderLayers(jobs, (d, n) => {
          tick(d, n);
          drawing = d < n;
          moved("draw", d / n, cutting ? undefined : `Drawing the look (${d} of ${n})`);
        }),
      )
    : Promise.resolve([]);
  const [matte, stats] = await Promise.all([matteP, drawn]);
  await rm(memoTmp, { recursive: true, force: true }).catch(() => undefined);
  await Promise.all(
    missing.map(async (d, i) => {
      const y = stats[i]?.y ?? 0;
      const file = await fileIntoCache(cache.dir, `${d.name}.${d.ext}`, jobs[i]!.out);
      await jsonIntoCache(cache.dir, `${d.name}.json`, { y });
      found.set(d.name, { file, y });
    }),
  );
  if (matte && matte.coverage < 0.3) throw new Error("no person in most of the frames, so the look was left off");

  // 5. Headline's camera, locked to the head in every frame of the cut-out. The words were laid out around where the
  //    head usually is (the probe's median head, at the zoom's size): the lock holds it there.
  let lock: HeadLock | undefined;
  if (info.lock && probe.head && matte) {
    const at = Date.now();
    lock = headLock(await matteHeads(matte, dir), { fps: matte.fps, width: edl.width, height: edl.height, zoom: info.lock.zoom, head: probe.head, cuts });
    timings.lock = Date.now() - at;
  }

  // 6. Where each drawing goes on the timeline.
  const D = edl.duration;
  const F = info.fade ?? SCENE_FADE;
  const layers: LookLayer[] = [];
  const span = (i: number) => ({ start: i === 0 ? 0 : Math.max(0, scenes[i]!.start - F / 2), end: i === scenes.length - 1 ? D : Math.min(D, scenes[i]!.end + F / 2) });
  if (info.set) {
    scenes.forEach((s, i) => {
      const d = found.get(setName(s.variant))!;
      const w = span(i);
      layers.push({ kind: "set", z: "bg", file: d.file, y: 0, start: w.start, end: w.end, ...(i ? { fadeIn: F } : {}) });
    });
  }
  if (info.loop) {
    scenes.forEach((s, i) => {
      const w = span(i);
      const shown = { z: "behind" as const, start: w.start, end: w.end, fadeIn: i ? F : 0.5, ...(w.end < D - 0.01 ? { fadeOut: F } : {}) };
      const g = glowNames[i] ? found.get(glowNames[i]!)! : null;
      if (g) layers.push({ kind: "glow", file: g.file, y: g.y, ...shown });
      const d = found.get(loopNames[i]!)!;
      layers.push({ kind: "loop", file: d.file, y: d.y, ...shown });
    });
  }
  if (shadeName) layers.push({ kind: "shade", z: "behind", file: found.get(shadeName)!.file, y: 0, start: 0, end: D });
  for (const { beat, name, len } of beatAt) {
    const d = found.get(name)!;
    if (FULL_SCREEN.has(beat.kind) && !info.alone) {
      // Its lit backdrop under it, from when its blinds are open until they start to close.
      const bd = found.get(backdropName(beat.variant))!;
      const start = Math.min(D, beat.start + BACKDROP.in);
      layers.push({ kind: "backdrop", z: "front", file: bd.file, y: 0, start, end: Math.min(D, Math.max(start + 0.2, beat.end + BACKDROP.out)), fadeIn: BACKDROP.fadeIn });
    }
    layers.push({ kind: "beat", z: beat.z, file: d.file, y: d.y, start: beat.start, end: Math.min(D, beat.start + len) });
  }
  // A look whose full-screen scenes show its set alone hides the person while one is up (two close together as one).
  const hide: Array<[number, number]> = [];
  for (const b of info.alone ? plan.beats.filter((x) => x.kind === "scene").sort((x, y) => x.start - y.start) : []) {
    const last = hide[hide.length - 1];
    if (last && b.start - last[1] < 0.25) last[1] = Math.max(last[1], Math.min(D, b.end));
    else hide.push([b.start, Math.min(D, b.end)]);
  }
  return {
    look,
    matte: matte?.file ?? null,
    ...(info.cards ? { cards: notebookCards(edl, plan.beats, plan.head, probe.heads ?? []) } : {}),
    layers,
    handled: new Set(info.handles),
    sfx: designSfx(plan.beats, scenes, look),
    person: info.person ?? {},
    bgGrade: info.bgGrade,
    always,
    jolts: joltTimes(look, plan.beats),
    ...(lock ? { lock } : {}),
    timings,
    captured: stats.reduce((s, x) => s + x.captured, 0),
    drawn: missing.length,
    reused: drawings.length - missing.length,
    matteReused,
    ...(hide.length ? { hide } : {}),
    ...(info.finish ? { finish: info.finish } : {}),
  };
}

/**
 * A look with no one on screen (DesignInfo.matte "none": Archive, a story film from a voiceover). There's no one to cut
 * out and no head to find: its drawings are the whole picture, the stages (sets) under everything and the beats over
 * them, and lookGraph leaves the edit's own picture out (an audio file comes in as a plain picture, engine/ingest.ts).
 */
async function prepareDrawnLook(edl: EDL, look: Design, dir: string, cache: { dir: string; cut: string }, report: Report): Promise<PreparedLook> {
  const info = DESIGN_INFO[look];
  const timings: Record<string, number> = {};
  const t = stepTimer(timings, report.onStep);
  const plan = designData(edl, look, null);
  if (!plan.beats.length && !info.set) throw new Error("nothing to draw for this look");
  const { drawings, beats: beatAt, setName } = lookDrawings(plan, look, { width: edl.width, height: edl.height, fps: edl.fps });
  const found = new Map<string, { file: string; y: number }>();
  await Promise.all(
    drawings.map(async (d) => {
      const got = await fromCache(cache.dir, [`${d.name}.json`, `${d.name}.${d.ext}`]);
      const meta = got ? await readCachedJson<{ y: number }>(got[0]!) : null;
      if (got && meta) found.set(d.name, { file: got[1]!, y: meta.y });
    }),
  );
  const missing = drawings.filter((d) => !found.has(d.name));
  const jobs: LayerJob[] = missing.map((d) => ({ ...d.job, out: path.join(dir, `${d.name}.${d.ext}`) }));
  report.onProgress?.(jobs.length ? 0 : 1, "Drawing the look");
  const stats = jobs.length
    ? await t("draw", (tick) =>
        renderLayers(jobs, (d, n) => {
          tick(d, n);
          report.onProgress?.(d / n, `Drawing the look (${d} of ${n})`);
        }),
      )
    : [];
  await Promise.all(
    missing.map(async (d, i) => {
      const y = stats[i]?.y ?? 0;
      const file = await fileIntoCache(cache.dir, `${d.name}.${d.ext}`, jobs[i]!.out);
      await jsonIntoCache(cache.dir, `${d.name}.json`, { y });
      found.set(d.name, { file, y });
    }),
  );
  const D = edl.duration;
  const F = SCENE_FADE;
  const scenes = plan.scenes;
  const layers: LookLayer[] = [];
  const span = (i: number) => ({ start: i === 0 ? 0 : Math.max(0, scenes[i]!.start - F / 2), end: i === scenes.length - 1 ? D : Math.min(D, scenes[i]!.end + F / 2) });
  if (info.set) {
    scenes.forEach((s, i) => {
      const w = span(i);
      layers.push({ kind: "set", z: "bg", file: found.get(setName(s.variant))!.file, y: 0, start: w.start, end: w.end, ...(i ? { fadeIn: F } : {}) });
    });
  }
  for (const { beat, name, len } of beatAt) {
    const d = found.get(name)!;
    layers.push({ kind: "beat", z: beat.z, file: d.file, y: d.y, start: beat.start, end: Math.min(D, beat.start + len) });
  }
  return {
    look,
    matte: null,
    layers,
    handled: new Set(info.handles),
    sfx: designSfx(plan.beats, scenes, look),
    person: {},
    always: false,
    jolts: [],
    timings,
    captured: stats.reduce((s, x) => s + x.captured, 0),
    drawn: missing.length,
    reused: drawings.length - missing.length,
    matteReused: 0,
  };
}

/** FFmpeg input options for a look layer (paths relative to the render folder): sets and glows are one image, loops repeat. */
export function layerInputArgs(l: LookLayer, dir: string): string[] {
  const file = path.relative(dir, l.file);
  if (l.kind === "loop") return ["-stream_loop", "-1", "-i", file];
  return ["-i", file];
}

const n3 = (v: number) => v.toFixed(3);

/**
 * FFmpeg's time base for frames at `fps`. A still looped into a stream takes its timestamps from it, so they land on
 * the edit's frames: in a picture's own time base (1/25) they fell on 40 ms steps, two frames in six shared one, and a
 * set look's person (timed by the set under them) showed one frame twice and skipped the next, five times a second.
 */
const frameTb = (fps: number) => (Number.isInteger(fps) ? `1/${fps}` : `1001/${Math.round(fps * 1001)}`);
/** `fps` as FFmpeg reads a frame rate, exact for whole and NTSC rates. */
const frameRate = (fps: number) => (Number.isInteger(fps) ? String(fps) : `${Math.round(fps * 1001)}/1001`);

/**
 * The filter-graph part that stacks a look, bottom to top: the background (the edit, graded down for looks that glow,
 * or the sections' sets crossfading into each other with film grain), the person's shadow and sticker outline, the
 * loops and beats behind the person, the person (feathered matte), then the beats in front. Every layer runs only
 * while it shows. Input labels are passed in; returns the result's label.
 */
export function lookGraph(o: {
  video: string;
  /**
   * The cut-out. None for a look whose footage sits in a card (cards), or with no one on screen: its sets replace the
   * picture, and no one is laid over them.
   */
  matte?: string | null;
  /** The footage in a card on the sets (Notebook): no cut-out; cardGraph places the picture (null: it never shows). */
  cards?: CardShot | null;
  layers: Array<LookLayer & { label: string }>;
  person?: { shadow?: boolean; outline?: boolean };
  bgGrade?: string;
  always?: boolean;
  /** The camera locked to the head: this crop of the picture, scaled back up to the frame (no sets, shadow or outline). */
  lock?: HeadLock;
  /** When the person (and their shadow and outline) is hidden, seconds: a set alone under a full-screen scene. */
  hide?: Array<[number, number]>;
  /** Filters over the finished look (grain, vignette, bars). */
  finish?: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
}): { graph: string[]; out: string } {
  const g: string[] = [];
  const { width: W, height: H, fps, duration: D } = o;
  const u = Math.min(W, H) / 1080;
  // The person's overlays switched off while hidden (nothing added when nothing is hidden).
  const personOn = o.hide?.length ? `:enable=${quote(`not(${ffSum(o.hide.map(([a, b]) => `between(t,${n3(a)},${n3(b)})`))})`)}` : "";
  const sets = o.layers.filter((l) => l.z === "bg");
  const behind = o.layers.filter((l) => l.z === "behind");
  const front = o.layers.filter((l) => l.z === "front");
  const person = o.person ?? {};
  // A still made a stream: decoded once, held, one frame per frame of the edit (and saying so: the picture's own rate
  // is 25, and an output that keeps its input's rate would have dropped frames to match).
  const held = `loop=loop=-1:size=1:start=0,settb=${frameTb(fps)},setpts=N,fps=${frameRate(fps)}`;
  // A layer that runs to the edit's end is kept a second past it. FFmpeg's overlay lets go of an input as soon as that
  // input ends, so a layer whose last frame came before the edit's last frame dropped out early: the last section's
  // ring and its closing beat were gone from the final frame. Every overlay here ends with its main input, so the
  // picture still ends with the edit.
  const until = (end: number) => (end >= D - 0.5 / fps ? end + 1 : end);

  const lock = o.lock && !sets.length && !person.shadow && !person.outline ? o.lock : null;

  // The person, and the background: the edit itself (graded down for looks that glow), unless sets replace it. With the
  // camera locked to the head, the background is the person's picture (below) with the cut-out dropped.
  // The footage in a card: the picture goes in the card, laid on the sets where the person would be (cardGraph).
  const card = o.cards !== undefined ? (o.cards ? cardGraph(o.video, o.cards, { width: W, height: H, fps, duration: D, held }) : null) : undefined;
  // No one on screen (Archive): no card and no cut-out. The sets are the whole picture; the edit's own isn't used.
  const faceless = card === undefined && !o.matte;
  // Every other look: the person cut out of the footage and laid over the background.
  const cut = card === undefined && !faceless;
  if (card !== undefined) g.push(...(card ? card.graph : [`${o.video}nullsink`]), ...(sets.length ? [] : [`color=c=0xF3EDE2:s=${W}x${H}:r=${frameRate(fps)}:d=${n3(D)},format=yuv420p[lk_bg]`]));
  else if (faceless) g.push(sets.length ? `${o.video}nullsink` : `${o.video}null[lk_bg]`);
  else if (lock?.pad) g.push(`${o.video}format=yuv420p[lk_fg]`);
  else if (lock || sets.length) g.push(`${o.video}format=yuva420p[lk_fg]`);
  else if (o.bgGrade) g.push(`${o.video}split=2[lk_bg0][lk_fg0]`, `[lk_bg0]${o.bgGrade}[lk_bg]`, `[lk_fg0]format=yuva420p[lk_fg]`);
  else g.push(`${o.video}split=2[lk_bg][lk_fg0]`, `[lk_fg0]format=yuva420p[lk_fg]`);
  // The matte, split for the shadow and the outline (cut from it at its own small size, which is cheap).
  const ownShadow = Boolean(person.shadow && !person.outline);
  const extra = (ownShadow ? 1 : 0) + (person.outline ? 1 : 0);
  if (cut) g.push(`${o.matte}format=gray${extra ? `,split=${extra + 1}[lk_m0]${ownShadow ? "[lk_m1]" : ""}${person.outline ? "[lk_m2]" : ""}` : "[lk_m0]"}`);
  // Feathered, scaled up, then tightened so no rim of the old background shows (firmer for a person on a new
  // background). Tightened after scaling: the curve follows the smooth upscaled edge instead of the matte's pixels.
  const tighten = o.always ? "lut=y='clip((val-46)*1.3,0,255)'" : "lut=y='clip((val-28)*1.14,0,255)'";
  if (cut) g.push(`[lk_m0]gblur=sigma=${o.always ? 0.7 : 0.6},scale=${W}:${H}:flags=bicubic,${tighten},fps=${fps}[lk_m]`);
  if (lock) {
    // The cut-out goes into the picture's alpha first, so the crop that follows the head moves both as one. The alpha
    // is pinned before the split: a split hands every branch one format, and the background's (no alpha) would win,
    // making the person a solid picture over everything drawn behind it.
    const crop = `crop=w=${lock.w}:h=${lock.h}:x=${quote(lock.x)}:y=${quote(lock.y)}:exact=1,scale=${W}:${H}:flags=bicubic,format=yuva420p`;
    const bg = `format=yuv420p${o.bgGrade ? `,${o.bgGrade}` : ""}[lk_bg]`;
    if (!lock.pad) g.push(`[lk_fg][lk_m]alphamerge,${crop},split=2[lk_bg0][lk_person]`, `[lk_bg0]${bg}`);
    else {
      // Held lower than it was shot: rows of fill above the picture, the colour of its top corners (6 times a second,
      // so it follows the light); the cut-out gets as many empty rows. Then, as without them, the cut-out goes into
      // the alpha and one crop moves both (a crop each would scale two pictures a frame). The fill fades into the
      // picture's top on the background alone, after the crop (placed by the crop's own expressions), so the person,
      // drawn from the same crop, keeps a clean head where it reaches into the fade.
      const P = lock.pad;
      const F = Math.max(2, Math.round((H * 0.1) / 2) * 2);
      const T = Math.max(2, Math.round((H * 0.05) / 2) * 2);
      const sx = W / lock.w;
      const sy = H / lock.h;
      // The fade at the size it's shown: as wide as the whole fill (a little more, as the overlay places it on even
      // pixels), solid for a few rows over the fill's last ones (no gap at the seam), then easing to nothing.
      const lip = 6;
      const FW = Math.ceil((W * sx) / 2) * 2 + 4;
      const FH = Math.ceil((F * sy) / 2) * 2 + lip;
      g.push(
        `[lk_fg]split=2[lk_pa][lk_cs]`,
        `[lk_cs]fps=6,split=2[lk_c0][lk_c1]`,
        `[lk_c0]crop=iw/4:${T}:0:0,scale=2:2:flags=area[lk_cl]`,
        `[lk_c1]crop=iw/4:${T}:iw*3/4:0,scale=2:2:flags=area[lk_cr]`,
        `[lk_cl][lk_cr]hstack=2,split=3[lk_c2][lk_c3][lk_c4]`,
        `[lk_c2]scale=${W}:${P}:flags=bilinear[lk_fill]`,
        `[lk_c3]scale=${FW}:${FH}:flags=bilinear,format=yuva420p[lk_fc]`,
        // The fade's alpha made from the same stream, frame for frame with it: a source of its own outlasting the
        // picture would hold the picture's last frame past the end.
        `[lk_c4]scale=2:${FH},format=gray,geq=lum=${quote(`255*clip((${FH}-Y)/${FH - lip},0,1)`)},scale=${FW}:${FH}:flags=bilinear[lk_ramp]`,
        `[lk_fc][lk_ramp]alphamerge[lk_fade]`,
        `[lk_pa]pad=${W}:${H + P}:0:${P}[lk_va]`,
        `[lk_va][lk_fill]overlay=0:0,format=yuva420p[lk_vb]`,
        `[lk_m]pad=${W}:${H + P}:0:${P}:color=black[lk_mp]`,
        `[lk_vb][lk_mp]alphamerge,${crop},split=2[lk_bg0][lk_person]`,
        `[lk_bg0]format=yuv420p[lk_bg1]`,
        `[lk_bg1][lk_fade]overlay=x=${quote(`-(${lock.x})*${sx.toFixed(5)}`)}:y=${quote(`(${P}-(${lock.y}))*${sy.toFixed(5)}-${lip}`)}:eval=frame${o.bgGrade ? `,${o.bgGrade}` : ""}[lk_bg]`,
      );
    }
  } else if (cut) g.push(`[lk_fg][lk_m]alphamerge[lk_person]`);

  let base = "[lk_bg]";
  if (sets.length) {
    // One input per drawn set: decoded once, held, and cut into each section that uses it.
    const byFile = new Map<string, Array<LookLayer & { label: string; i: number }>>();
    sets.forEach((l, i) => byFile.set(l.file, [...(byFile.get(l.file) ?? []), { ...l, i }]));
    for (const group of byFile.values()) {
      const n = group.length;
      const outs = group.map((l) => `[lk_sr${l.i}]`).join("");
      g.push(`${group[0]!.label}scale=${W}:${H},format=rgba,${held}${n > 1 ? `,split=${n}${outs}` : outs}`);
      for (const l of group) {
        // The first set is the picture everything else lies on: it ends with the edit.
        const end = l.i === 0 ? D : until(l.end);
        g.push(`[lk_sr${l.i}]trim=start=${n3(l.i === 0 ? 0 : l.start)}:end=${n3(end)}${l.fadeIn ? `,fade=t=in:st=${n3(l.start)}:d=${n3(l.fadeIn)}:alpha=1` : ""}[lk_s${l.i}]`);
      }
    }
    let cur = "[lk_s0]";
    for (let i = 1; i < sets.length; i++) {
      g.push(`${cur}[lk_s${i}]overlay=0:0:format=auto:eof_action=pass[lk_sx${i}]`);
      cur = `[lk_sx${i}]`;
    }
    // A still per section: moving film grain keeps it alive.
    g.push(`${cur}format=yuv420p${faceless ? "" : ",noise=alls=8:allf=t+u"}[lk_set]`);
    base = "[lk_set]";
  }

  // Around the person: a sticker outline (the matte grown a few pixels) and a soft shadow down and to the right.
  if (person.outline) {
    g.push(`[lk_m2]dilation,dilation,dilation,gblur=sigma=0.7,lut=y='if(gt(val,96),255,0)',split=2[lk_om0][lk_om1]`);
    g.push(`[lk_om0]gblur=sigma=0.5,scale=${W}:${H}:flags=bicubic,fps=${fps}[lk_om]`);
    if (person.shadow) g.push(`[lk_om1]gblur=sigma=4,scale=${W}:${H}:flags=bicubic,fps=${fps}[lk_shm]`);
    else g.push(`[lk_om1]nullsink`);
  } else if (person.shadow) {
    g.push(`[lk_m1]gblur=sigma=5,scale=${W}:${H}:flags=bicubic,fps=${fps}[lk_shm]`);
  }
  if (person.shadow) {
    g.push(`color=c=black:s=${W}x${H}:r=${fps}:d=${n3(D)},format=rgba[lk_blk]`);
    g.push(`[lk_blk][lk_shm]alphamerge,colorchannelmixer=aa=${person.outline ? 0.4 : 0.32}[lk_sh]`);
    g.push(`${base}[lk_sh]overlay=${Math.round((person.outline ? 12 : 18) * u)}:${Math.round((person.outline ? 16 : 26) * u)}:format=auto:eof_action=pass${personOn}[lk_bsh]`);
    base = "[lk_bsh]";
  }
  if (person.outline) {
    g.push(`color=c=white:s=${W}x${H}:r=${fps}:d=${n3(D)},format=rgba[lk_wht]`);
    g.push(`[lk_wht][lk_om]alphamerge[lk_ol]`);
    g.push(`${base}[lk_ol]overlay=0:0:format=auto:eof_action=pass${personOn}[lk_bol]`);
    base = "[lk_bol]";
  }

  // A drawing placed on the timeline: loops cut to their section and faded at its edges, glows (one picture, converted
  // once and held) likewise, beats moved to their start.
  const place = (l: LookLayer & { label: string }, tag: string) => {
    if (l.kind === "loop" || l.kind === "glow" || l.kind === "backdrop") {
      const shown = Math.max(0.05, l.end - l.start);
      const len = Math.max(0.05, until(l.end) - l.start);
      const fin = l.fadeIn ? `,fade=t=in:st=0:d=${n3(l.fadeIn)}:alpha=1` : "";
      const fout = l.fadeOut ? `,fade=t=out:st=${n3(Math.max(0, shown - l.fadeOut))}:d=${n3(l.fadeOut)}:alpha=1` : "";
      const src = l.kind !== "loop" ? `format=yuva420p,${held},trim=duration=${n3(len)}` : `trim=duration=${n3(len)},setpts=PTS-STARTPTS,format=rgba`;
      return `${l.label}${src}${fin}${fout},setpts=PTS+${n3(l.start)}/TB[${tag}]`;
    }
    // The shade, drawn small, scaled back up to the frame (in the overlay's own format, so it's converted while small).
    if (l.kind === "shade") return `${l.label}trim=duration=${n3(Math.max(0.05, until(l.end) - l.start))},setpts=PTS-STARTPTS+${n3(l.start)}/TB,format=yuva420p,scale=${W}:${H}:flags=bilinear[${tag}]`;
    // A beat's drawing runs on past its end (BEAT_TAIL), so one cut off by the edit's end has frames past it to keep.
    return `${l.label}trim=duration=${n3(Math.max(0.05, until(l.end) - l.start))},setpts=PTS-STARTPTS+${n3(l.start)}/TB,format=rgba[${tag}]`;
  };
  behind.forEach((l, i) => {
    g.push(place(l, `lk_b${i}`), `${base}[lk_b${i}]overlay=0:${l.y}:format=auto:eof_action=pass[lk_bb${i}]`);
    base = `[lk_bb${i}]`;
  });
  if (card) g.push(`${base}[lk_card]overlay=x=${quote(card.x)}:y=${quote(card.y)}:eval=frame:format=auto:eof_action=pass${card.enable ? `:enable=${quote(card.enable)}` : ""}[lk_comp]`);
  else if (card === null) g.push(`${base}null[lk_comp]`);
  else if (cut) g.push(`${base}[lk_person]overlay=0:0:format=auto:eof_action=pass${personOn}[lk_comp]`);
  let out = faceless ? base : "[lk_comp]";
  front.forEach((l, i) => {
    g.push(place(l, `lk_f${i}`), `${out}[lk_f${i}]overlay=0:${l.y}:format=auto:eof_action=pass[lk_ff${i}]`);
    out = `[lk_ff${i}]`;
  });
  if (o.finish) {
    g.push(`${out}${o.finish}[lk_fin]`);
    out = "[lk_fin]";
  }
  // A drawn picture: one moving grain over all of it, so its stills and what moves over them are the same paper.
  if (faceless) {
    g.push(`${out}format=yuv420p,noise=alls=7:allf=t+u[lk_grain]`);
    out = "[lk_grain]";
  }
  return { graph: g, out };
}

/**
 * The footage in a card (Notebook): the window of the picture the card shows (moved at each cut, to where the head
 * is), scaled to the card, its corners rounded and a soft shadow put under it (each drawn once, as one frame, and
 * held), then turned by its tilt and faded out while it's off the page. Every move is an expression of t, so the
 * card glides between layouts in the same pass. Returns the graph (ending in [lk_card]) and where to lay it on the
 * page (overlay x and y), and when it shows (overlay enable: nothing is blended while it's away).
 */
export function cardGraph(video: string, c: CardShot, o: { width: number; height: number; fps: number; duration: number; held: string }): { graph: string[]; x: string; y: string; enable: string } {
  const even = (v: number) => Math.ceil(v / 2) * 2;
  const { w, h, radius: R } = c;
  const P = even(c.shadow.pad);
  const PW = w + 2 * P;
  const PH = h + 2 * P;
  const m = c.maxAngle;
  const RW = even(PW * Math.cos(m) + PH * Math.sin(m) + 2);
  const RH = even(PW * Math.sin(m) + PH * Math.cos(m) + 2);
  // A rounded rectangle's alpha, edges smoothed over a pixel: its centre (cx, cy), half its size less half a pixel.
  const round = (cx: number, cy: number, hw: number, hh: number) =>
    quote(`255*clip(${R}+0.5-hypot(max(0,abs(X-${n3(cx)})-${n3(hw - R)}),max(0,abs(Y-${n3(cy)})-${n3(hh - R)})),0,1)`);
  const D = o.duration;
  const fades = c.away.flatMap((a) => {
    const back = Number.isFinite(a.back) ? a.back : null;
    const out = a.out >= 0 ? [`fade=t=out:st=${n3(a.out)}:d=${FADE.out}:alpha=1:enable=${quote(`between(t,${n3(a.out)},${n3(back ?? D + 2)})`)}`] : [];
    const inn = back !== null ? [`fade=t=in:st=${n3(back)}:d=${FADE.in}:alpha=1:enable=${quote(`between(t,${n3(a.out >= 0 ? back : -1)},${n3(back + FADE.in)})`)}`] : [];
    return [...out, ...inn];
  });
  // Nothing to blend while it's away.
  const enable = c.away
    .map((a) => [a.out >= 0 ? a.out + FADE.out + 0.02 : -1, Number.isFinite(a.back) ? a.back - 0.02 : D + 2] as const)
    .filter(([a, b]) => b > a)
    .map(([a, b]) => `not(between(t,${n3(a)},${n3(b)}))`)
    .join("*");
  const graph = [
    `${video}crop=w=${c.crop.w}:h=${c.crop.h}:x=${quote(c.crop.x)}:y=${quote(c.crop.y)}:exact=1,scale=${w}:${h}:flags=bicubic,format=yuva420p[lk_cv]`,
    `color=c=black:s=${w}x${h}:r=1:d=1,format=gray,geq=lum=${round((w - 1) / 2, (h - 1) / 2, (w - 1) / 2, (h - 1) / 2)}[lk_cm]`,
    `[lk_cv][lk_cm]alphamerge,pad=${PW}:${PH}:${P}:${P}:color=black@0[lk_cp]`,
    `color=c=black:s=${PW}x${PH}:r=1:d=1,format=gray,geq=lum=${round((PW - 1) / 2, (PH - 1) / 2 + c.shadow.y, (w - 1) / 2, (h - 1) / 2)},gblur=sigma=${c.shadow.blur}[lk_csa]`,
    `color=c=0x3A2A1A:s=${PW}x${PH}:r=1:d=1,format=rgba[lk_csc]`,
    `[lk_csc][lk_csa]alphamerge,colorchannelmixer=aa=${c.shadow.alpha},format=yuva420p,${o.held},trim=duration=${n3(D + 1)}[lk_csh]`,
    `[lk_csh][lk_cp]overlay=0:0:format=auto:shortest=1,format=yuva420p,rotate=a=${quote(c.angle)}:ow=${RW}:oh=${RH}:c=black@0:bilinear=1${fades.length ? `,${fades.join(",")}` : ""}[lk_card]`,
  ];
  return { graph, x: `${c.x}-${RW / 2}`, y: `${c.y}-${RH / 2}`, enable };
}
const FADE = { out: 0.3, in: 0.35 };

/**
 * Slam word's camera jolt: a quick push-in that settles at each landing, as a zoom expression of `t` (1 = no zoom;
 * engine/motion.ts zoomCrop turns it into the filter).
 */
export function joltZoom(times: number[]): string {
  if (!times.length) return "1";
  // max(…, 0) keeps every exponent finite: exp() of a large positive number is inf, and 0 x inf would be NaN.
  const bumps = times.map((tj) => `between(t,${n3(tj)},${n3(tj + 0.5)})*(1-exp(-50*max(t-${n3(tj)},0)))*exp(-9*max(t-${n3(tj)},0))`);
  return `1+0.06*(${ffSum(bumps)})`;
}

/** The jolt as a filter on the finished W x H picture. */
export function joltFilter(W: number, H: number, times: number[]): string {
  return zoomCrop(W, H, joltZoom(times));
}
