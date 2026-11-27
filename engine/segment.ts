import { closeSync, existsSync, openSync, readSync, writeSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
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
function getSession() {
  session ??= (async () => {
    const ort = createRequire(import.meta.url)("onnxruntime-node") as OrtModule;
    const s = await ort.InferenceSession.create(modelPath(), { intraOpNumThreads: Number(process.env.MATTE_THREADS) || 4, executionMode: "sequential", graphOptimizationLevel: "all" });
    return { ort, s };
  })();
  return session;
}

/** Model input size for a frame shape: short side 224, both sides multiples of 32 (what MODNet expects). */
export function matteSize(width: number, height: number) {
  const short = Math.min(width, height);
  const long = Math.max(width, height);
  const s = MODEL_SHORT_SIDE;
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

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
};

/**
 * Matte `video` into `outFile` (lossless grey FFV1, the size the model ran at, `fps` frames a second).
 *
 * Frames are decoded a few seconds at a time to a small temporary file and run through the model one by one with
 * nothing else competing (streaming them from a live FFmpeg pipe ran the model at a third of its speed). `ranges`
 * (seconds) limits the work to where a look needs the cut-out; frames outside get an empty matte without running the
 * model.
 */
export async function personMatte(
  video: string,
  outFile: string,
  opts: { width: number; height: number; duration: number; fps?: number; ranges?: Array<[number, number]> },
): Promise<Matte> {
  const { ort, s } = await getSession();
  const { w, h } = matteSize(opts.width, opts.height);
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
  let ran = 0;
  let withPerson = 0;
  let runMs = 0;

  const infer = async (rgb: Buffer) => {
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
    const alpha = new Uint8Array(plane);
    let on = 0;
    for (let i = 0; i < plane; i++) {
      const v = m[i]! <= 0 ? 0 : m[i]! >= 1 ? 255 : Math.round(m[i]! * 255);
      alpha[i] = v;
      if (v > 128) on++;
    }
    if (on > plane * 0.02) withPerson++;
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
          else writeSync(out, await infer(frame));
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
  if (process.env.MATTE_DEBUG) console.log(`[matte] ${ran}/${total} frames through the model, ${(runMs / Math.max(1, ran)).toFixed(1)} ms each`);

  const head = heads.length ? { x: median(heads.map((b) => b.x)), y: median(heads.map((b) => b.y)), w: median(heads.map((b) => b.w)), top: median(heads.map((b) => b.top ?? b.y)) } : null;
  return { file: outFile, fps, width: w, height: h, head, coverage: ran ? withPerson / ran : 0 };
}
