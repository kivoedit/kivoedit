import { closeSync, existsSync, openSync, readSync, writeSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { config } from "./config";
import { ffmpeg } from "./ffmpeg";

/**
 * Person cut-out: a matte (white = person) for every frame of a video, from MODNet (trimap-free portrait matting,
 * Apache-2.0; the ONNX build in assets/models/modnet.onnx) run with ONNX Runtime on the worker's CPU. The designed
 * looks use it to put graphics behind the speaker, or a new studio behind them.
 *
 * It runs small (224 px wide for a vertical video) and at up to 15 fps (~80 ms a frame on an 8-core PC), because
 * talking heads move slowly and the matte is scaled up, feathered and held to the video's frame rate when composited.
 */

/** Head centre, width and top as fractions of the frame (for placing a ring or a word behind the head). */
export interface HeadBox {
  x: number;
  y: number;
  w: number;
  /** Top of the head (hair or headscarf included). */
  top?: number;
}

export interface Matte {
  /** Lossless grey video (FFV1), the size the model ran at. */
  file: string;
  fps: number;
  width: number;
  height: number;
  /** Where the head usually is; null when no person was found. */
  head: HeadBox | null;
  /** Share of frames with a person in them (0..1). */
  coverage: number;
  /** With `stats`: the shape of the matte in every frame the model ran on. */
  frames?: MatteShape[];
}

/** How a matte is shaped in one frame, to tell a clean cut-out from a broken one (see shapeOf). */
export interface MatteShape {
  /** Seconds into the video. */
  t: number;
  /** Share of the frame inside the cut-out (alpha at least half). */
  area: number;
  /** How much of the frame's height the cut-out spans, top to bottom. */
  height: number;
  /** Background enclosed by the cut-out (gaps between arms, holes the model left), as a share of the cut-out. */
  holes: number;
  /** Outline length over the square root of the area: about 3.5 for a disc, 4 to 6 for a person, more when ragged. */
  ragged: number;
}

/** The shape of one matte frame (no `t`; personMatte adds it). Empty frames measure 0 everywhere. */
export function shapeOf(alpha: Uint8Array, w: number, h: number): Omit<MatteShape, "t"> {
  const n = w * h;
  const inside = new Uint8Array(n);
  let on = 0;
  let y0 = h;
  let y1 = -1;
  for (let i = 0; i < n; i++) {
    if (alpha[i]! < 128) continue;
    inside[i] = 1;
    on++;
    const y = (i / w) | 0;
    if (y < y0) y0 = y;
    y1 = y;
  }
  if (!on) return { area: 0, height: 0, holes: 0, ragged: 0 };
  let edge = 0;
  for (let i = 0; i < n; i++) {
    if (!inside[i]) continue;
    const x = i % w;
    if ((x > 0 && !inside[i - 1]) || (x < w - 1 && !inside[i + 1]) || (i >= w && !inside[i - w]) || (i < n - w && !inside[i + w])) edge++;
  }
  // The background's pieces (4-connected): all but the largest are enclosed by the cut-out.
  const seen = new Uint8Array(n);
  const stack = new Int32Array(n);
  let largest = 0;
  for (let i = 0; i < n; i++) {
    if (inside[i] || seen[i]) continue;
    let top = 0;
    let size = 0;
    stack[top++] = i;
    seen[i] = 1;
    while (top) {
      const j = stack[--top]!;
      size++;
      const x = j % w;
      if (x > 0 && !inside[j - 1] && !seen[j - 1]) (seen[j - 1] = 1), (stack[top++] = j - 1);
      if (x < w - 1 && !inside[j + 1] && !seen[j + 1]) (seen[j + 1] = 1), (stack[top++] = j + 1);
      if (j >= w && !inside[j - w] && !seen[j - w]) (seen[j - w] = 1), (stack[top++] = j - w);
      if (j < n - w && !inside[j + w] && !seen[j + w]) (seen[j + w] = 1), (stack[top++] = j + w);
    }
    if (size > largest) largest = size;
  }
  return { area: on / n, height: (y1 - y0 + 1) / h, holes: (n - on - largest) / on, ragged: edge / Math.sqrt(on) };
}

const MODEL_SHORT_SIDE = 224;

export function modelPath() {
  return process.env.MATTE_MODEL || path.resolve(/*turbopackIgnore: true*/ "assets/models/modnet.onnx");
}

export function matteAvailable() {
  return existsSync(modelPath());
}

type OrtModule = typeof import("onnxruntime-node");
type Session = import("onnxruntime-node").InferenceSession;
let session: Promise<{ ort: OrtModule; s: Session }> | null = null;

/** One model session per process (loading takes ~0.5 s). Loaded lazily so the web app never pays for it. */
export function personSession() {
  return getSession();
}

function getSession() {
  session ??= (async () => {
    const ort = createRequire(import.meta.url)("onnxruntime-node") as OrtModule;
    // One thread per CPU: more only queue behind each other (on 2 CPUs: 131 ms a frame with 2 threads, 266 with 4).
    const threads = Number(process.env.MATTE_THREADS) || Math.min(8, config.cpus);
    const s = await ort.InferenceSession.create(modelPath(), { intraOpNumThreads: threads, executionMode: "sequential", graphOptimizationLevel: "all" });
    return { ort, s };
  })();
  return session;
}

/**
 * Model input size for a frame shape: short side 224 (or `side`, a multiple of 32), both sides multiples of 32 (what
 * MODNet expects).
 */
export function matteSize(width: number, height: number, side = MODEL_SHORT_SIDE) {
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  const s = Math.max(32, Math.round(side / 32) * 32);
  const l = Math.max(32, Math.round((s * long) / short / 32) * 32);
  return width <= height ? { w: s, h: l } : { w: l, h: s };
}

/** Head estimate from one matte: the top of the person, and the width of the rows just below it. */
function headOf(alpha: Uint8Array, w: number, h: number): HeadBox | null {
  const rowCount = (y: number) => {
    let n = 0;
    for (let x = 0; x < w; x++) if (alpha[y * w + x]! > 128) n++;
    return n;
  };
  let top = -1;
  for (let y = 0; y < h; y++) {
    if (rowCount(y) >= Math.max(2, w * 0.02)) {
      top = y;
      break;
    }
  }
  if (top < 0) return null;
  // The head: rows from the top of the person down about one head-height (estimated from the widest row near the top).
  const band = Math.max(4, Math.round(h * 0.16));
  let sumX = 0;
  let n = 0;
  let minX = w;
  let maxX = 0;
  for (let y = top; y < Math.min(h, top + band); y++) {
    for (let x = 0; x < w; x++) {
      if (alpha[y * w + x]! > 128) {
        sumX += x;
        n++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
  }
  if (!n) return null;
  const headW = (maxX - minX + 1) / w;
  return { x: sumX / n / w, y: (top + band * 0.55) / h, w: Math.min(0.6, headW), top: top / h };
}

/**
 * Specks and stray blobs out: keeps the largest shape and any other at least 15% of its size (two skaters stay two
 * skaters), and clears the faint haze more than a few pixels from them.
 */
export function cleanMatte(alpha: Uint8Array, w: number, h: number): { alpha: Uint8Array; largest: number; area: number } {
  const n = w * h;
  const label = new Int32Array(n);
  const sizes: number[] = [0];
  const stack = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    if (label[i] || alpha[i]! < 128) continue;
    const id = sizes.length;
    let top = 0;
    let size = 0;
    stack[top++] = i;
    label[i] = id;
    while (top) {
      const p = stack[--top]!;
      size++;
      const x = p % w;
      if (x > 0 && !label[p - 1] && alpha[p - 1]! >= 128) (label[p - 1] = id), (stack[top++] = p - 1);
      if (x < w - 1 && !label[p + 1] && alpha[p + 1]! >= 128) (label[p + 1] = id), (stack[top++] = p + 1);
      if (p >= w && !label[p - w] && alpha[p - w]! >= 128) (label[p - w] = id), (stack[top++] = p - w);
      if (p < n - w && !label[p + w] && alpha[p + w]! >= 128) (label[p + w] = id), (stack[top++] = p + w);
    }
    sizes.push(size);
  }
  const largest = Math.max(0, ...sizes);
  if (!largest) return { alpha: new Uint8Array(n), largest: 0, area: 0 };
  const keepId = sizes.map((s) => s >= Math.max(largest * 0.15, n * 0.002));
  // Kept pixels, grown by a few pixels (rows then columns), decide where any soft edge may stay.
  const r = Math.max(2, Math.round(Math.min(w, h) / 120));
  const near = new Uint8Array(n);
  for (let y = 0; y < h; y++) {
    let last = -1e9;
    for (let x = 0; x < w; x++) {
      if (keepId[label[y * w + x]!] && label[y * w + x]) last = x;
      if (x - last <= r) near[y * w + x] = 1;
    }
    last = 1e9;
    for (let x = w - 1; x >= 0; x--) {
      if (keepId[label[y * w + x]!] && label[y * w + x]) last = x;
      if (last - x <= r) near[y * w + x] = 1;
    }
  }
  const grown = new Uint8Array(n);
  for (let x = 0; x < w; x++) {
    let last = -1e9;
    for (let y = 0; y < h; y++) {
      if (near[y * w + x]) last = y;
      if (y - last <= r) grown[y * w + x] = 1;
    }
    last = 1e9;
    for (let y = h - 1; y >= 0; y--) {
      if (near[y * w + x]) last = y;
      if (last - y <= r) grown[y * w + x] = 1;
    }
  }
  const out = new Uint8Array(n);
  let on = 0;
  for (let i = 0; i < n; i++) {
    const kept = label[i] ? keepId[label[i]!] : false;
    if (label[i] && !kept) continue;
    if (!label[i] && !grown[i]) continue;
    out[i] = alpha[i]!;
    if (kept) on++;
  }
  return { alpha: out, largest: largest / n, area: on / n };
}

/**
 * Small holes the model left inside a person filled in (background enclosed by the cut-out and under `maxShare` of
 * the frame), so an outline follows the silhouette instead of tracing every gap in a dark top. Big gaps, an arm on a
 * hip, stay open.
 */
export function fillHoles(alpha: Uint8Array, w: number, h: number, maxShare = 0.02): Uint8Array {
  const n = w * h;
  const out = new Uint8Array(alpha);
  const seen = new Uint8Array(n);
  const stack = new Int32Array(n);
  const piece: number[] = [];
  const bg = (i: number) => alpha[i]! < 128;
  for (let i = 0; i < n; i++) {
    if (!bg(i) || seen[i]) continue;
    let top = 0;
    let border = false;
    piece.length = 0;
    stack[top++] = i;
    seen[i] = 1;
    while (top) {
      const j = stack[--top]!;
      piece.push(j);
      const x = j % w;
      if (x === 0 || x === w - 1 || j < w || j >= n - w) border = true;
      if (x > 0 && bg(j - 1) && !seen[j - 1]) (seen[j - 1] = 1), (stack[top++] = j - 1);
      if (x < w - 1 && bg(j + 1) && !seen[j + 1]) (seen[j + 1] = 1), (stack[top++] = j + 1);
      if (j >= w && bg(j - w) && !seen[j - w]) (seen[j - w] = 1), (stack[top++] = j - w);
      if (j < n - w && bg(j + w) && !seen[j + w]) (seen[j + w] = 1), (stack[top++] = j + w);
    }
    if (!border && piece.length < n * maxShare) for (const j of piece) out[j] = 255;
  }
  return out;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
};

/** Matte frames by time (MatteFrames.at), with how many pixels are inside the cut-out. */
export type MatteFrames = Map<number, { alpha: Uint8Array; on: number }>;
export const MatteFrames = {
  /** The key for a frame `t` seconds in: whole milliseconds, so 3 fps and 15 fps passes meet on the same frames. */
  at: (t: number) => Math.round(t * 1000),
};

/**
 * Matte `video` into `outFile` (lossless grey FFV1, the size the model ran at, `fps` frames a second).
 *
 * Frames are decoded a few seconds at a time to a small temporary file and run through the model one by one with
 * nothing else competing (streaming them from a live FFmpeg pipe ran the model at a third of its speed). `ranges`
 * (seconds) limits the work to where a look needs the cut-out; frames outside get an empty matte without running the
 * model. `clean` = specks and stray blobs out of every frame, and frames with no one clear in them left empty (footage
 * that isn't of people, where the model would otherwise outline odd shapes). `stats` = the shape of every matte
 * (Matte.frames, measured before `fill`); `fill` = small holes inside the person filled in (fillHoles). `keep` collects
 * every frame's matte as the model and `clean` left it (by MatteFrames.at); `known` reuses such frames from an earlier
 * pass over the same video with the same `clean`, instead of running the model on them again.
 */
export async function personMatte(
  video: string,
  outFile: string,
  opts: {
    width: number;
    height: number;
    duration: number;
    fps?: number;
    ranges?: Array<[number, number]>;
    clean?: boolean;
    stats?: boolean;
    fill?: boolean;
    keep?: MatteFrames;
    known?: MatteFrames;
    /** The model's input, short side (default 224): larger draws a finer edge and costs about as much more as its pixels. */
    side?: number;
  },
): Promise<Matte> {
  const { ort, s } = await getSession();
  const { w, h } = matteSize(opts.width, opts.height, opts.side);
  // Long talking videos get fewer matte frames: the cut-out is held between them and still lines up.
  const fps = Math.min(opts.fps ?? (opts.duration > 40 ? 10 : 15), 15);
  const plane = w * h;
  const frameBytes = plane * 3;
  const total = Math.max(1, Math.round(opts.duration * fps));
  const wanted = (t: number) => !opts.ranges || opts.ranges.some(([a, b]) => t >= a - 0.25 && t <= b + 0.25);

  const tmp = await mkdtemp(path.join(path.dirname(outFile), "matte-"));
  const rgbFile = path.join(tmp, "chunk.rgb");
  const grayFile = path.join(tmp, "matte.gray");
  const out = openSync(grayFile, "w");
  const input = new Float32Array(3 * plane);
  const empty = new Uint8Array(plane);
  const frame = Buffer.alloc(frameBytes);
  const heads: HeadBox[] = [];
  const shapes: MatteShape[] = [];
  let ran = 0;
  let reused = 0;
  let withPerson = 0;
  let runMs = 0;

  const model = async (rgb: Buffer) => {
    // MODNet input: RGB scaled to [-1, 1], channels first.
    for (let i = 0; i < plane; i++) {
      input[i] = rgb[i * 3]! / 127.5 - 1;
      input[plane + i] = rgb[i * 3 + 1]! / 127.5 - 1;
      input[2 * plane + i] = rgb[i * 3 + 2]! / 127.5 - 1;
    }
    const t0 = performance.now();
    const res = await s.run({ [s.inputNames[0]!]: new ort.Tensor("float32", input, [1, 3, h, w]) });
    runMs += performance.now() - t0;
    const m = res[s.outputNames[0]!]!.data as Float32Array;
    let alpha: Uint8Array = new Uint8Array(plane);
    let on = 0;
    for (let i = 0; i < plane; i++) {
      const v = m[i]! <= 0 ? 0 : m[i]! >= 1 ? 255 : Math.round(m[i]! * 255);
      alpha[i] = v;
      if (v > 128) on++;
    }
    if (opts.clean) {
      const c = cleanMatte(alpha, w, h);
      alpha = c.largest >= 0.015 ? c.alpha : empty;
      on = c.largest >= 0.015 ? Math.round(c.area * plane) : 0;
    }
    return { alpha, on };
  };

  const infer = async (rgb: Buffer, t: number) => {
    const known = opts.known?.get(MatteFrames.at(t));
    if (known) reused++;
    const got = known ?? (await model(rgb));
    opts.keep?.set(MatteFrames.at(t), got);
    let { alpha } = got;
    const { on } = got;
    if (on > plane * 0.02) withPerson++;
    if (opts.stats) shapes.push({ t, ...shapeOf(alpha, w, h) });
    if (opts.fill && on) alpha = fillHoles(alpha, w, h);
    if (ran % 5 === 0) {
      const hb = headOf(alpha, w, h);
      if (hb) heads.push(hb);
    }
    ran++;
    return alpha;
  };

  try {
    const CHUNK = Math.round(8 * fps); // frames per decode (8 s)
    for (let first = 0; first < total; first += CHUNK) {
      const count = Math.min(CHUNK, total - first);
      const times = Array.from({ length: count }, (_, k) => (first + k) / fps);
      if (!times.some(wanted)) {
        for (let k = 0; k < count; k++) writeSync(out, empty);
        continue;
      }
      await ffmpeg(["-v", "error", "-y", "-ss", (first / fps).toFixed(3), "-i", video, "-frames:v", String(count), "-vf", `fps=${fps},scale=${w}:${h}:flags=bilinear`, "-f", "rawvideo", "-pix_fmt", "rgb24", rgbFile]);
      const fd = openSync(rgbFile, "r");
      try {
        for (let k = 0; k < count; k++) {
          const got = readSync(fd, frame, 0, frameBytes, null);
          // Past the last decoded frame (rounding at the very end): hold an empty matte.
          if (got !== frameBytes || !wanted(times[k]!)) writeSync(out, empty);
          else writeSync(out, await infer(frame, times[k]!));
        }
      } finally {
        closeSync(fd);
      }
    }
    closeSync(out);
    await ffmpeg(["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray", "-s", `${w}x${h}`, "-r", String(fps), "-i", grayFile, "-c:v", "ffv1", outFile]);
  } finally {
    try {
      closeSync(out);
    } catch {
      /* already closed */
    }
    await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
  }
  if (process.env.MATTE_DEBUG) console.log(`[matte] ${ran - reused}/${total} frames through the model (${reused} reused), ${(runMs / Math.max(1, ran - reused)).toFixed(1)} ms each`);

  const head = heads.length ? { x: median(heads.map((b) => b.x)), y: median(heads.map((b) => b.y)), w: median(heads.map((b) => b.w)), top: median(heads.map((b) => b.top ?? b.y)) } : null;
  return { file: outFile, fps, width: w, height: h, head, coverage: ran ? withPerson / ran : 0, ...(opts.stats ? { frames: shapes } : {}) };
}
