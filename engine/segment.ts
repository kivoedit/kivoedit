import { createHash } from "node:crypto";
import { closeSync, existsSync, openSync, readSync, writeSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { Worker } from "node:worker_threads";
import { throwIfJobAborted } from "./abort";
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
  /** With `memo`: each frame's picture (MatteMemo), null where the frame was left empty. */
  pictures?: Array<string | null>;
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

/**
 * The model runs in a worker thread with its own ONNX Runtime session (loaded on first use, ~0.5 s, so the web app never
 * pays for it). The runtime's run() is synchronous in Node: on the main thread each frame (half a second on a small
 * server) held up everything else in the process, Chrome drawing the look alongside most of all (every reply it sent
 * waited for the frame to finish). The worker also turns the picture into the model's input and its answer into a
 * matte, so the main thread only sends pictures and gets mattes back.
 */
const MODEL_WORKER = `
const { parentPort, workerData } = require("node:worker_threads");
const ort = require(workerData.ort);
const ready = ort.InferenceSession.create(workerData.model, workerData.options);
parentPort.on("message", async ({ id, rgb, w, h }) => {
  try {
    const s = await ready;
    const plane = w * h;
    // MODNet input: RGB scaled to [-1, 1], channels first.
    const input = new Float32Array(3 * plane);
    for (let i = 0; i < plane; i++) {
      input[i] = rgb[i * 3] / 127.5 - 1;
      input[plane + i] = rgb[i * 3 + 1] / 127.5 - 1;
      input[2 * plane + i] = rgb[i * 3 + 2] / 127.5 - 1;
    }
    const res = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, h, w]) });
    const m = res[s.outputNames[0]].data;
    const alpha = new Uint8Array(plane);
    for (let i = 0; i < plane; i++) alpha[i] = m[i] <= 0 ? 0 : m[i] >= 1 ? 255 : Math.round(m[i] * 255);
    parentPort.postMessage({ id, alpha }, [alpha.buffer]);
  } catch (e) {
    parentPort.postMessage({ id, error: (e && e.stack) || String(e) });
  }
});
`;

interface ModelWorker {
  worker: Worker;
  pending: Map<number, { resolve: (alpha: Uint8Array) => void; reject: (e: Error) => void }>;
  next: number;
}
const pool: ModelWorker[] = [];

/**
 * Model workers, and threads each. MATTE_THREADS = the CPUs the model may use (default all the worker's), MATTE_WORKERS
 * = how many workers share them (default 1). On two cores one worker's two threads ran a frame in 289 ms (496 on one
 * thread) and two one-thread workers took 311 ms; on two hyperthreads of one core all three took the same, with Chrome
 * drawing alongside too. More workers are for a bigger server, where one model's threads stop scaling.
 */
function modelLayout(): { workers: number; threads: number } {
  const cpus = Number(process.env.MATTE_THREADS) || Math.min(8, config.cpus);
  const workers = Math.max(1, Math.min(cpus, Number(process.env.MATTE_WORKERS) || 1));
  return { workers, threads: Math.max(1, Math.floor(cpus / workers)) };
}

/** How many frames the model can work on at once (callers that keep this many in flight use every worker). */
export function modelWorkers(): number {
  return modelLayout().workers;
}

function startModelWorker(threads: number): ModelWorker {
  // Between steps the pool's threads sleep instead of spinning (no slower, and it leaves the CPU to Chrome, drawing the
  // look at the same time). MATTE_SPIN=1 brings spinning back.
  const spin = process.env.MATTE_SPIN === "1" ? "1" : "0";
  const worker = new Worker(MODEL_WORKER, {
    eval: true,
    execArgv: [],
    workerData: {
      ort: createRequire(import.meta.url).resolve("onnxruntime-node"),
      model: modelPath(),
      options: { intraOpNumThreads: threads, executionMode: "sequential", graphOptimizationLevel: "all", extra: { "session.intra_op.allow_spinning": spin, "session.inter_op.allow_spinning": spin } },
    },
  });
  const mw: ModelWorker = { worker, pending: new Map(), next: 0 };
  // A worker that fails or stops takes its frames with it; a new one starts when needed.
  const fail = (e: Error) => {
    const i = pool.indexOf(mw);
    if (i >= 0) pool.splice(i, 1);
    for (const p of mw.pending.values()) p.reject(e);
    mw.pending.clear();
  };
  worker.on("message", (m: { id: number; alpha?: Uint8Array; error?: string }) => {
    const p = mw.pending.get(m.id);
    if (!p) return;
    mw.pending.delete(m.id);
    if (m.alpha) p.resolve(m.alpha);
    else p.reject(new Error(`the cut-out model failed: ${m.error ?? "no answer"}`));
    // An idle worker doesn't keep the process alive.
    if (!mw.pending.size) worker.unref();
  });
  worker.on("error", (e) => fail(e instanceof Error ? e : new Error(String(e))));
  worker.on("exit", (code) => fail(new Error(`the cut-out model's worker stopped (exit code ${code})`)));
  worker.unref();
  pool.push(mw);
  return mw;
}

/**
 * The person model on one picture: `rgb` is rgb24 at w×h (both multiples of 32, see matteSize); the answer is its
 * matte, 0–255 a pixel (white = person). It goes to an idle worker (one more starts while there's room for it), else
 * to the one with the fewest frames waiting. The picture is copied as it's sent: the caller may reuse its buffer.
 */
export function personAlpha(rgb: Uint8Array, w: number, h: number): Promise<Uint8Array> {
  const { workers, threads } = modelLayout();
  const mw =
    pool.find((x) => x.pending.size === 0) ??
    (pool.length < workers ? startModelWorker(threads) : pool.reduce((a, b) => (b.pending.size < a.pending.size ? b : a)));
  const id = mw.next++;
  return new Promise((resolve, reject) => {
    mw.pending.set(id, { resolve, reject });
    mw.worker.ref();
    mw.worker.postMessage({ id, rgb, w, h });
  });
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

/** How many frames either side are weighed when mending a dropout (seconds: 3 frames at 15 a second). */
const STEADY_SECONDS = 0.2;
/**
 * A cut inside a clip: the picture changes by more than this from one frame to the next (mean, per channel, of 255),
 * and by STEADY_JUMP times more than it did the frame before (handheld footage moves by 20-30 a frame, steadily).
 */
const STEADY_CUT = 30;
const STEADY_JUMP = 2.5;

/**
 * Brief dropouts mended. MODNet sometimes loses part of a person for a frame or a few (the lit top of a light headscarf
 * against a light wall, mostly as they move), which a new background shows as a bite out of them. Each pixel is put
 * back to the median of the frames around it (`radius` either side, in the same shot), when the person had it both
 * before and after this frame: a lapse shorter than that comes back, while anything that lasts (a fold of cloth,
 * someone leaning in) stays as the model saw it, and an edge moving one way keeps exactly its place (also where the
 * window can't be centred, at the ends of a shot). It only ever adds: a hand waving quickly is never taken out. Frames go in in order and come out `2 * radius` frames later (a window starts
 * with the shot at its first frames); `fix` reshapes each frame it changed (filling holes).
 */
export class SteadyMatte {
  private frames: Array<{ alpha: Uint8Array; shot: number; real: boolean }> = [];
  /** Stream index of frames[0], and of the next frame to come out. */
  private first = 0;
  private next = 0;
  private shot = 0;
  private lastRgb: Uint8Array | null = null;
  private lastChange = 0;
  /** Frames it changed. */
  mended = 0;

  constructor(
    private readonly plane: number,
    private readonly radius: number,
    private readonly fix?: (alpha: Uint8Array) => Uint8Array,
  ) {}

  /**
   * The next frame in: its matte, and its picture (rgb24 at the matte's size, to see cuts), or null for a frame left
   * empty on purpose (never mended, and never mends another). `cut`: it starts a new shot (a sudden jump in the picture
   * counts as one too). Out: the frames now final, in order.
   */
  push(alpha: Uint8Array, rgb: Uint8Array | null, cut = false): Uint8Array[] {
    const change = rgb && this.lastRgb ? meanChange(this.lastRgb, rgb) : 0;
    if (cut || (change > STEADY_CUT && change > STEADY_JUMP * this.lastChange)) this.shot++;
    this.lastChange = change;
    if (rgb) (this.lastRgb ??= new Uint8Array(rgb.length)).set(rgb);
    else this.lastRgb = null;
    this.frames.push({ alpha, shot: this.shot, real: Boolean(rgb) });
    const out: Uint8Array[] = [];
    while (this.first + this.frames.length - 1 - this.next >= 2 * this.radius) out.push(this.emit());
    return out;
  }

  /** The frames still held, at the end. */
  flush(): Uint8Array[] {
    const out: Uint8Array[] = [];
    while (this.next < this.first + this.frames.length) out.push(this.emit());
    return out;
  }

  private emit(): Uint8Array {
    const got = this.mend(this.next - this.first);
    this.next++;
    const drop = this.next - 2 * this.radius - this.first;
    if (drop > 0) {
      this.frames.splice(0, drop);
      this.first += drop;
    }
    return got;
  }

  private mend(i: number): Uint8Array {
    const f = this.frames[i]!;
    if (!f.real) return f.alpha;
    const r = this.radius;
    // The frames of this shot around it: centred, or starting (ending) with the shot near its first (last) frames.
    const same = (j: number) => j >= 0 && j < this.frames.length && this.frames[j]!.real && this.frames[j]!.shot === f.shot;
    let lo = i;
    let hi = i;
    while (i - lo < 2 * r && same(lo - 1)) lo--;
    while (hi - i < 2 * r && same(hi + 1)) hi++;
    let size = Math.min(2 * r + 1, hi - lo + 1);
    if (size % 2 === 0) size--;
    if (size < 3) return f.alpha;
    const start = Math.max(lo, Math.min(i - (size >> 1), hi - size + 1));
    const win = this.frames.slice(start, start + size).map((g) => g.alpha);
    const mid = size >> 1;
    const self = i - start;
    const a = f.alpha;
    const vals = new Uint8Array(size);
    let out: Uint8Array | null = null;
    for (let p = 0; p < this.plane; p++) {
      const v = a[p]!;
      if (v >= 250) continue;
      // Only a pixel most of the others have more of, before this frame and after it, can rise.
      let above = 0;
      let early = false;
      let late = false;
      for (let k = 0; k < size; k++)
        if (win[k]![p]! > v + 4) {
          above++;
          if (k < self) early = true;
          else if (k > self) late = true;
        }
      if (above <= mid || !early || !late) continue;
      for (let k = 0; k < size; k++) {
        // Insertion sort: a handful of values.
        const x = win[k]![p]!;
        let j = k;
        while (j > 0 && vals[j - 1]! > x) (vals[j] = vals[j - 1]!), j--;
        vals[j] = x;
      }
      const m = vals[mid]!;
      if (m > v + 4) (out ??= new Uint8Array(a))[p] = m;
    }
    if (!out) return a;
    this.mended++;
    return this.fix ? this.fix(out) : out;
  }
}

/**
 * An FFmpeg select filter for the frames numbered `ns` (counted from the first frame it sees). The terms are nested in
 * halves: FFmpeg refuses a long flat sum (120 terms fail to parse, as "Cannot allocate memory").
 */
export function frameSelect(ns: number[]): string {
  const anyOf = (xs: number[]): string => (xs.length === 1 ? `eq(n,${xs[0]})` : `(${anyOf(xs.slice(0, xs.length >> 1))}+${anyOf(xs.slice(xs.length >> 1))})`);
  return ns.length ? `select='${anyOf(ns)}'` : "select=0";
}

/** Mean change between two rgb24 pictures, per channel (of 255), from every seventh pixel. */
function meanChange(a: Uint8Array, b: Uint8Array): number {
  let sum = 0;
  let n = 0;
  for (let q = 0; q + 2 < a.length; q += 21) {
    sum += Math.abs(a[q]! - b[q]!) + Math.abs(a[q + 1]! - b[q + 1]!) + Math.abs(a[q + 2]! - b[q + 2]!);
    n += 3;
  }
  return n ? sum / n : 0;
}

interface MemoIndex {
  v: 1;
  w: number;
  h: number;
  clean: boolean;
  /** Each saved frame: its picture's hash and how many pixels the model put inside the person. */
  frames: Array<[string, number]>;
}

/**
 * The model's answers kept by picture, across versions of a project: a frame whose picture (the model's input, byte for
 * byte) was seen by an earlier pass skips the model. Shots are rendered one by one and only joined, so a trim or a
 * reorder keeps the pictures of every shot it didn't touch, and the next version runs the model on the changed shot only
 * (personMatte also takes its frames at the same place in every shot, so they line up after the cut moves).
 * Saved as an FFV1 file of the raw answers plus a JSON list of their pictures; answers found in this job are spilled
 * to a raw file in `tmp`, so memory doesn't grow with the video. close() before deleting `tmp`.
 */
export class MatteMemo {
  private readonly at = new Map<string, { fd: number; i: number; on: number }>();
  private readonly fds: number[] = [];
  private spill: { fd: number; n: number } | null = null;
  /** Answers taken from the memo, and pictures seen for the first time. */
  hits = 0;
  added = 0;

  private constructor(
    private readonly w: number,
    private readonly h: number,
    private readonly clean: boolean,
    private readonly tmp: string,
  ) {}

  private get plane() {
    return this.w * this.h;
  }

  /** The saved memos at `bases` (paths without .mkv/.json) for model inputs of w x h; any that don't match are skipped. */
  static async open(bases: string[], o: { w: number; h: number; clean: boolean; tmp: string }): Promise<MatteMemo> {
    const memo = new MatteMemo(o.w, o.h, o.clean, o.tmp);
    for (const [k, base] of bases.entries()) {
      const idx = await readFile(`${base}.json`, "utf8")
        .then((x) => JSON.parse(x) as MemoIndex)
        .catch(() => null);
      if (!idx || idx.v !== 1 || idx.w !== o.w || idx.h !== o.h || idx.clean !== o.clean || !idx.frames?.length) continue;
      const raw = path.join(o.tmp, `memo-in-${k}.gray`);
      try {
        await ffmpeg(["-v", "error", "-y", "-i", `${base}.mkv`, "-f", "rawvideo", "-pix_fmt", "gray", raw]);
      } catch {
        continue;
      }
      const fd = openSync(raw, "r");
      memo.fds.push(fd);
      idx.frames.forEach(([hash, on], i) => {
        if (!memo.at.has(hash)) memo.at.set(hash, { fd, i, on });
      });
    }
    return memo;
  }

  get(hash: string): { alpha: Uint8Array; on: number } | undefined {
    const e = this.at.get(hash);
    if (!e) return undefined;
    const alpha = new Uint8Array(this.plane);
    if (readSync(e.fd, alpha, 0, this.plane, e.i * this.plane) !== this.plane) return undefined;
    this.hits++;
    return { alpha, on: e.on };
  }

  add(hash: string, got: { alpha: Uint8Array; on: number }): void {
    if (this.at.has(hash)) return;
    if (!this.spill) {
      const fd = openSync(path.join(this.tmp, "memo-new.gray"), "w+");
      this.fds.push(fd);
      this.spill = { fd, n: 0 };
    }
    writeSync(this.spill.fd, got.alpha, 0, this.plane, this.spill.n * this.plane);
    this.at.set(hash, { fd: this.spill.fd, i: this.spill.n++, on: got.on });
    this.added++;
  }

  /** Save the answers for `pictures` (a pass's Matte.pictures), in order, as `base`.mkv and `base`.json. */
  async save(base: string, pictures: Array<string | null>): Promise<boolean> {
    const order = [...new Set(pictures.filter((x): x is string => x !== null && this.at.has(x)))];
    if (!order.length) return false;
    const raw = path.join(this.tmp, "memo-out.gray");
    const fd = openSync(raw, "w");
    const buf = new Uint8Array(this.plane);
    const frames: Array<[string, number]> = [];
    try {
      for (const hash of order) {
        const e = this.at.get(hash)!;
        if (readSync(e.fd, buf, 0, this.plane, e.i * this.plane) !== this.plane) continue;
        writeSync(fd, buf);
        frames.push([hash, e.on]);
      }
    } finally {
      closeSync(fd);
    }
    if (!frames.length) return false;
    await ffmpeg(["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray", "-s", `${this.w}x${this.h}`, "-r", "1", "-i", raw, "-c:v", "ffv1", `${base}.mkv`]);
    await writeFile(`${base}.json`, JSON.stringify({ v: 1, w: this.w, h: this.h, clean: this.clean, frames } satisfies MemoIndex));
    await rm(raw, { force: true });
    return true;
  }

  close(): void {
    for (const fd of this.fds.splice(0)) closeSync(fd);
    this.spill = null;
  }
}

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
 * pass over the same video with the same `clean`, instead of running the model on them again. `steady` = brief
 * dropouts mended from the frames either side (SteadyMatte), never across `cuts` (seconds where the picture cuts).
 * `memo` = answers kept by picture across versions (MatteMemo, opened for this size and `clean`); with the video's
 * frame rate (`srcFps`, a whole multiple of `fps`) each matte frame is then taken at the same place in its shot (the
 * shot's first frame, then every few), so a shot that moved brings the same pictures, and `keep` and `stats` know each
 * by the time of the video frame it is. Matte.pictures lists them.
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
    steady?: boolean;
    cuts?: number[];
    memo?: MatteMemo;
    srcFps?: number;
    /** After each frame: how many of the matte's frames are done. */
    onFrame?: (done: number, total: number) => void;
  },
): Promise<Matte> {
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
  const empty = new Uint8Array(plane);
  const frame = Buffer.alloc(frameBytes);
  const heads: HeadBox[] = [];
  const shapes: MatteShape[] = [];
  let ran = 0;
  let reused = 0;
  let withPerson = 0;
  // Every frame goes out through `put`, in order (the mending holds a few back to see what comes after them).
  const steady = opts.steady ? new SteadyMatte(plane, Math.max(1, Math.round(STEADY_SECONDS * fps)), opts.fill ? (a) => fillHoles(a, w, h) : undefined) : null;
  const cutAt = new Set((opts.cuts ?? []).map((c) => Math.round(c * fps)));
  let index = 0;
  const put = (alpha: Uint8Array, rgb: Uint8Array | null) => {
    if (!steady) writeSync(out, alpha);
    else for (const a of steady.push(alpha, rgb, cutAt.has(index))) writeSync(out, a);
    index++;
    opts.onFrame?.(index, total);
  };
  // With a memo: each matte frame from the first video frame in its stretch that lies a whole number of stretches into
  // its shot, so the frames picked from a shot don't depend on where the shot sits in the video.
  const ratio = opts.srcFps ? opts.srcFps / fps : 0;
  const align = opts.memo && Number.isInteger(ratio) && ratio >= 2 ? ratio : 0;
  const cutFrames = align ? [...new Set((opts.cuts ?? []).map((c) => Math.round(c * opts.srcFps!)))].sort((a, b) => a - b) : [];
  const shotStart = (j: number) => {
    let start = 0;
    for (const c of cutFrames) {
      if (c > j) break;
      start = c;
    }
    return start;
  };
  const lastFrame = Math.max(0, Math.round(opts.duration * (opts.srcFps ?? 0)) - 1);
  const pick = (k: number) => {
    for (let j = k * align; j < (k + 1) * align && j <= lastFrame; j++) if ((j - shotStart(j)) % align === 0) return j;
    return Math.min(k * align, lastFrame);
  };
  const pictures: Array<string | null> = [];

  type Got = { alpha: Uint8Array; on: number };
  const model = async (rgb: Buffer): Promise<Got> => {
    let alpha = await personAlpha(rgb, w, h);
    let on = 0;
    for (let i = 0; i < plane; i++) if (alpha[i]! > 128) on++;
    if (opts.clean) {
      const c = cleanMatte(alpha, w, h);
      alpha = c.largest >= 0.015 ? c.alpha : empty;
      on = c.largest >= 0.015 ? Math.round(c.area * plane) : 0;
    }
    return { alpha, on };
  };

  // Frames in flight: one per model worker and one more, so no worker waits while this thread cleans and writes the
  // frames already back. They come back out in order (null = a frame left empty), so the result is the same as one
  // frame at a time. A picture already on its way (the same frame twice) waits for that answer instead.
  const depth = modelWorkers() + 1;
  const flight: Array<{ got: Promise<Got>; rgb: Buffer; t: number; picture: string | null } | null> = [];
  const onTheWay = new Map<string, Promise<Got>>();
  const send = (rgb: Buffer, t: number) => {
    const picture = opts.memo ? createHash("md5").update(rgb).digest("hex") : null;
    // Frames kept by time stand for the same picture only when frames aren't picked per shot.
    const known = (align ? undefined : opts.known?.get(MatteFrames.at(t))) ?? (picture ? opts.memo!.get(picture) : undefined);
    let got: Promise<Got>;
    if (known) {
      reused++;
      got = Promise.resolve(known);
    } else if (picture && onTheWay.has(picture)) {
      reused++;
      opts.memo!.hits++;
      got = onTheWay.get(picture)!;
    } else {
      got = model(rgb);
      if (picture) onTheWay.set(picture, got);
    }
    // Awaited in order by land(); a frame behind one that failed must not fail on its own.
    got.catch(() => undefined);
    flight.push({ got, rgb, t, picture });
  };
  const land = async () => {
    const f = flight.shift();
    if (!f) {
      put(empty, null);
      pictures.push(null);
      return;
    }
    const got = await f.got;
    if (f.picture) {
      onTheWay.delete(f.picture);
      opts.memo!.add(f.picture, got);
    }
    opts.keep?.set(MatteFrames.at(f.t), got);
    let { alpha } = got;
    const { on } = got;
    if (on > plane * 0.02) withPerson++;
    if (opts.stats) shapes.push({ t: f.t, ...shapeOf(alpha, w, h) });
    if (opts.fill && on) alpha = fillHoles(alpha, w, h);
    if (ran % 5 === 0) {
      const hb = headOf(alpha, w, h);
      if (hb) heads.push(hb);
    }
    ran++;
    put(alpha, f.rgb);
    pictures.push(f.picture);
  };

  const t0 = performance.now();
  try {
    const CHUNK = Math.round(8 * fps); // frames per decode (8 s)
    for (let first = 0; first < total; first += CHUNK) {
      const count = Math.min(CHUNK, total - first);
      const times = Array.from({ length: count }, (_, k) => (first + k) / fps);
      // A frame picked per shot is known by the time of the video frame it is (up to a stretch after its slot), so what's
      // found in it (the head, its shape) moves with its shot when a trim moves the shot.
      const at = (k: number) => (align ? pick(first + k) / opts.srcFps! : times[k]!);
      if (!times.some(wanted)) {
        for (let k = 0; k < count; k++) {
          flight.push(null);
          while (flight.length >= depth) await land();
        }
        continue;
      }
      // Chunks start on whole seconds (8 s each), so the seek lands exactly on a frame and `n` counts from it. The
      // frames still in flight carry their own copies, so the model keeps working while the next chunk decodes.
      const frames = align ? `${frameSelect(times.map((_, k) => pick(first + k) - first * align))},` : `fps=${fps},`;
      await ffmpeg(["-v", "error", "-y", "-ss", (first / fps).toFixed(3), "-i", video, "-frames:v", String(count), "-vf", `${frames}scale=${w}:${h}:flags=bilinear`, ...(align ? ["-fps_mode", "passthrough"] : []), "-f", "rawvideo", "-pix_fmt", "rgb24", rgbFile]);
      const fd = openSync(rgbFile, "r");
      try {
        for (let k = 0; k < count; k++) {
          const got = readSync(fd, frame, 0, frameBytes, null);
          // Past the last decoded frame (rounding at the very end): hold an empty matte.
          if (got !== frameBytes || !wanted(times[k]!)) flight.push(null);
          else {
            // Stop (or a deadline) lands within a frame or two, not at the end of the chunk.
            throwIfJobAborted();
            send(Buffer.from(frame), at(k));
          }
          while (flight.length >= depth) await land();
        }
      } finally {
        closeSync(fd);
      }
    }
    while (flight.length) await land();
    for (const a of steady?.flush() ?? []) writeSync(out, a);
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
  if (process.env.MATTE_DEBUG) console.log(`[matte] ${ran - reused}/${total} frames through the model (${reused} reused) on ${depth - 1} worker(s), ${((performance.now() - t0) / Math.max(1, ran - reused)).toFixed(1)} ms each${steady ? `, ${steady.mended} mended` : ""}`);

  const head = heads.length ? { x: median(heads.map((b) => b.x)), y: median(heads.map((b) => b.y)), w: median(heads.map((b) => b.w)), top: median(heads.map((b) => b.top ?? b.y)) } : null;
  return { file: outFile, fps, width: w, height: h, head, coverage: ran ? withPerson / ran : 0, ...(opts.stats ? { frames: shapes } : {}), ...(opts.memo ? { pictures } : {}) };
}
