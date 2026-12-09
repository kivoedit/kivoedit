import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { ffmpeg } from "./ffmpeg";
import { cleanMatte, matteAvailable, personSession } from "./segment";

/**
 * Subject cut-out for one frame (a Character intro freezes on one). People come out of MODNet (the person model the
 * looks use, engine/segment.ts) run at 512 px instead of its usual 224: a third of a second and a clean edge. When no
 * person stands out (a car, a product), the intro still freezes and lands, without the cut-out.
 */

/** The subject's bounding box, as fractions of the frame. */
export interface SubjectBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Cutout {
  /** Grey PNG the size of the frame: white = subject. */
  mask: string;
  model: "modnet";
  box: SubjectBox;
  /** Share of the frame the subject covers (0..1). */
  area: number;
  /** Time the cut-out took (ms). */
  ms: number;
}

/** Box from a matte (0..255): the middle 99% of the subject's pixels, so a stray edge pixel doesn't widen it. */
export function boxOf(alpha: Uint8Array, w: number, h: number): SubjectBox | null {
  const cols = new Float64Array(w);
  const rows = new Float64Array(h);
  let total = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (alpha[y * w + x]! >= 128) {
        cols[x]!++;
        rows[y]!++;
        total++;
      }
    }
  }
  if (!total) return null;
  const span = (hist: Float64Array) => {
    let acc = 0;
    let lo = 0;
    let hi = hist.length - 1;
    for (let i = 0; i < hist.length; i++) if ((acc += hist[i]!) >= total * 0.005) {
      lo = i;
      break;
    }
    acc = 0;
    for (let i = hist.length - 1; i >= 0; i--) if ((acc += hist[i]!) >= total * 0.005) {
      hi = i;
      break;
    }
    return [lo / hist.length, (hi + 1) / hist.length] as const;
  };
  const [x0, x1] = span(cols);
  const [y0, y1] = span(rows);
  return { x0, y0, x1, y1 };
}

interface Matted {
  alpha: Uint8Array;
  w: number;
  h: number;
}

/** MODNet at 512 px on the short side (both sides multiples of 32). */
async function personCutout(frame: string, tmp: string, width: number, height: number): Promise<Matted> {
  const { ort, s } = await personSession();
  const short = 512;
  const long = Math.max(32, Math.round((short * Math.max(width, height)) / Math.min(width, height) / 32) * 32);
  const w = width <= height ? short : long;
  const h = width <= height ? long : short;
  const raw = path.join(tmp, "person.rgb");
  await ffmpeg(["-v", "error", "-y", "-i", frame, "-frames:v", "1", "-vf", `scale=${w}:${h}:flags=bicubic`, "-f", "rawvideo", "-pix_fmt", "rgb24", raw]);
  const rgb = await readFile(raw);
  const plane = w * h;
  const input = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    input[i] = rgb[i * 3]! / 127.5 - 1;
    input[plane + i] = rgb[i * 3 + 1]! / 127.5 - 1;
    input[2 * plane + i] = rgb[i * 3 + 2]! / 127.5 - 1;
  }
  const res = await s.run({ [s.inputNames[0]!]: new ort.Tensor("float32", input, [1, 3, h, w]) });
  const m = res[s.outputNames[0]!]!.data as Float32Array;
  const alpha = new Uint8Array(plane);
  for (let i = 0; i < plane; i++) alpha[i] = m[i]! <= 0 ? 0 : m[i]! >= 1 ? 255 : Math.round(m[i]! * 255);
  return { alpha, w, h };
}

/**
 * Cut the person out of one frame (any image FFmpeg reads) into a grey PNG mask the size of the frame. Returns null
 * when nobody stands out.
 */
export async function cutoutFrame(frame: string, outMask: string, opts: { width: number; height: number; log?: (m: string) => void }): Promise<Cutout | null> {
  const t0 = performance.now();
  const tmp = await mkdtemp(path.join(path.dirname(path.resolve(outMask)), "cutout-"));
  try {
    if (!matteAvailable()) return null;
    const m = await personCutout(frame, tmp, opts.width, opts.height);
    const clean = cleanMatte(m.alpha, m.w, m.h);
    // A small person is better than nothing; less than that is a stray blob.
    if (clean.largest < 0.008) return null;
    const found = { m, model: "modnet" as const, clean };
    const box = boxOf(found.clean.alpha, found.m.w, found.m.h);
    if (!box) return null;
    const gray = path.join(tmp, "matte.gray");
    await writeFile(gray, found.clean.alpha);
    await ffmpeg(["-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "gray", "-s", `${found.m.w}x${found.m.h}`, "-i", gray, "-vf", `scale=${opts.width}:${opts.height}:flags=bicubic`, "-frames:v", "1", outMask]);
    return { mask: outMask, model: found.model, box, area: found.clean.area, ms: Math.round(performance.now() - t0) };
  } finally {
    await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
  }
}
