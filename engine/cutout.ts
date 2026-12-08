import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { ffmpeg } from "./ffmpeg";
import { cleanMatte, matteAvailable, personSession } from "./segment";

/**
 * Subject cut-out for one frame (a Character intro freezes on one).
 *
 * People come out of MODNet (the person model the looks use, engine/segment.ts) run at 512 px instead of its usual
 * 224: a third of a second and a clean edge. Anything else (a car, a product, a pet) needs BiRefNet_lite (MIT;
 * dichotomous image segmentation: whatever the picture is about), which `npm run models:fetch` downloads into
 * assets/models/birefnet-lite.onnx. It is heavy for a CPU: about 6 GB at its peak and 10 to 60 s for one frame, so it
 * suits a worker with 16 GB or more, not the standard 8 GB server (the Docker image leaves it out). It runs in a child
 * process that exits when done, only when the machine has the memory free, and with a time limit. When neither model
 * finds a subject the intro still freezes, without the cut-out.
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
  model: "birefnet" | "modnet";
  box: SubjectBox;
  /** Share of the frame the subject covers (0..1). */
  area: number;
  /** Time the cut-out took (ms). */
  ms: number;
}

const SIDE = 1024;
/** The person model counts as having found someone when their outline covers this much of the frame. */
const PERSON_MIN = 0.02;

export function subjectModelPath() {
  return process.env.SUBJECT_MODEL || path.resolve(/*turbopackIgnore: true*/ "assets/models/birefnet-lite.onnx");
}

/** BiRefNet is installed and not switched off (SUBJECT_MODEL=off). */
export function subjectModelAvailable() {
  return process.env.SUBJECT_MODEL !== "off" && existsSync(subjectModelPath());
}

/** Either model can cut out a frame (BiRefNet: any subject; MODNet: people). */
export function cutoutAvailable() {
  return subjectModelAvailable() || matteAvailable();
}

/** BiRefNet only starts when this much memory is free (it peaks at about 6 GB). */
function memoryForSubject() {
  const need = Number(process.env.SUBJECT_MIN_FREE_MB) || 6500;
  return os.freemem() / 1e6 >= need;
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

/** BiRefNet in a child process (engine/subject-child.mjs), killed if it runs past the time limit. */
async function subjectCutout(frame: string, tmp: string): Promise<Matted> {
  const raw = path.join(tmp, "subject.rgb");
  const out = path.join(tmp, "subject.gray");
  // The model wants a square: the frame is stretched to it and the matte stretched back (how BiRefNet was trained).
  await ffmpeg(["-v", "error", "-y", "-i", frame, "-frames:v", "1", "-vf", `scale=${SIDE}:${SIDE}:flags=bicubic`, "-f", "rawvideo", "-pix_fmt", "rgb24", raw]);
  const limit = (Number(process.env.SUBJECT_TIMEOUT_S) || 150) * 1000;
  const child = path.resolve(/*turbopackIgnore: true*/ "engine/subject-child.mjs");
  await new Promise<void>((resolve, reject) => {
    const p = spawn(process.execPath, [child, subjectModelPath(), raw, out], { stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
    let err = "";
    p.stderr.on("data", (d: Buffer) => (err = (err + d.toString()).slice(-2000)));
    const timer = setTimeout(() => {
      p.kill("SIGKILL");
      reject(new Error(`the subject model took longer than ${limit / 1000} s`));
    }, limit);
    p.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    p.on("exit", (code, signal) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(err.trim().split("\n").pop() || `the subject model stopped (${signal ?? `exit ${code}`})`));
    });
  });
  return { alpha: new Uint8Array(await readFile(out)), w: SIDE, h: SIDE };
}

/**
 * Cut the subject out of one frame (any image FFmpeg reads) into a grey PNG mask the size of the frame. Returns null
 * when no subject stands out. `people` = only a person will do (the person model alone).
 */
export async function cutoutFrame(frame: string, outMask: string, opts: { width: number; height: number; people?: boolean; log?: (m: string) => void }): Promise<Cutout | null> {
  const t0 = performance.now();
  const tmp = await mkdtemp(path.join(path.dirname(path.resolve(outMask)), "cutout-"));
  try {
    type Found = { m: Matted; model: Cutout["model"]; clean: ReturnType<typeof cleanMatte> };
    let found: Found | null = null;
    let person: Found | null = null;
    if (matteAvailable()) {
      const m = await personCutout(frame, tmp, opts.width, opts.height);
      person = { m, model: "modnet", clean: cleanMatte(m.alpha, m.w, m.h) };
      if (person.clean.largest >= PERSON_MIN) found = person;
    }
    if (!found && !opts.people && subjectModelAvailable()) {
      if (!memoryForSubject()) opts.log?.(`not enough free memory for the subject model (${Math.round(os.freemem() / 1e6)} MB free)`);
      else {
        try {
          const m = await subjectCutout(frame, tmp);
          const clean = cleanMatte(m.alpha, m.w, m.h);
          if (clean.area >= 0.006 && clean.area <= 0.9) found = { m, model: "birefnet", clean };
        } catch (e) {
          opts.log?.(`subject model failed: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    }
    // A small person is better than nothing.
    if (!found && person && person.clean.largest >= 0.008) found = person;
    if (!found) return null;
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
