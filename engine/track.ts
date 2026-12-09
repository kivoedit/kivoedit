import { closeSync, existsSync, openSync, readSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { ffmpeg } from "./ffmpeg";
import { round3 } from "./num";
import { cleanMatte, matteAvailable, matteSize, personSession } from "./segment";
import type { Asset, EDL, Shot } from "./types";

/**
 * Follow the speaker: when a clip is wider (or taller) than the frame it's cut to, the crop follows the person instead
 * of staying where they were at the start. The cut-out model looks at two frames a second of the footage the edit uses
 * (cached by the clip's content hash, so later versions only look at footage they add); each frame gives the centre of
 * the biggest person's head and shoulders, and the path is smoothed the way a camera operator moves: still while the
 * person sways, a calm pan when they really move. Each shot keeps its piece of the path (Shot.track) so the export and
 * the editor's preview move the crop the same way (engine/motion.ts: shotFraming). Shots with nobody clear in them,
 * or two people about as big (a two-person podcast), keep the framing the planner gave them.
 */

/** Frames a second the model looks at. */
export const TRACK_FPS = 2;
/** The crop has to lose at least this share of the picture before following anyone is worth it. */
const MIN_CROP_LOSS = 0.15;
/** Footage looked at either side of a shot (seconds), so the path eases into it. */
const MARGIN = 0.5;
/** The next person counts as "as big" from this share of the biggest one's size. */
const CROWD = 0.5;

/** One look at a frame: the biggest person's head and shoulders (x, y: 0..1) and the next person's size next to theirs (0 = alone). */
export type Sample = [x: number, y: number, second: number] | null;

/** The biggest person in one matte frame: the centre of their head and shoulders, and the next person's size next to theirs. */
export function subjectCentre(alpha: Uint8Array, w: number, h: number): Sample {
  // The top of anyone in the frame, then the band below it (head and shoulders lead; arms and props lower down count less).
  let top = -1;
  for (let y = 0; y < h && top < 0; y++) {
    let n = 0;
    for (let x = 0; x < w; x++) if (alpha[y * w + x]! > 128) n++;
    if (n >= Math.max(2, w * 0.015)) top = y;
  }
  if (top < 0) return null;
  const band = Math.max(4, Math.round(h * 0.3));
  const cols = new Float64Array(w);
  const colsY = new Float64Array(w);
  let total = 0;
  for (let y = top; y < Math.min(h, top + band); y++) {
    for (let x = 0; x < w; x++) {
      const a = alpha[y * w + x]!;
      if (a > 64) {
        cols[x]! += a;
        colsY[x]! += a * y;
        total += a;
      }
    }
  }
  if (total < w * h * 0.004 * 255) return null;
  // People are runs of busy columns; the biggest run is the one to follow, the next one says whether it's a group.
  let peak = 0;
  for (let x = 0; x < w; x++) peak = Math.max(peak, cols[x]!);
  const runs: Array<{ mass: number; sx: number; sy: number }> = [];
  let run = { mass: 0, sx: 0, sy: 0 };
  for (let x = 0; x <= w; x++) {
    const c = x < w ? cols[x]! : 0;
    if (c > peak * 0.12) {
      run.mass += c;
      run.sx += c * x;
      run.sy += colsY[x]!;
    } else if (run.mass) {
      runs.push(run);
      run = { mass: 0, sx: 0, sy: 0 };
    }
  }
  runs.sort((a, b) => b.mass - a.mass);
  const best = runs[0];
  if (!best) return null;
  return [round3(best.sx / best.mass / w), round3(best.sy / best.mass / h), round3(runs[1] ? runs[1].mass / best.mass : 0)];
}

/**
 * A camera path from raw places (seconds, 0..1, null where nobody was clear): gaps held, outliers out (a median over
 * two seconds), then still while the person stays within `deadZone` of where the camera points and a move toward them
 * when they leave it (at most `maxSpeed` a second), eased. Null when nobody was ever found.
 */
export function cameraPath(samples: Array<[number, number | null]>, deadZone = 0.04, maxSpeed = 0.28): Array<[number, number]> | null {
  const known = samples.filter((s): s is [number, number] => s[1] !== null);
  if (!known.length) return null;
  // Gaps: the last place seen (the first one, before anyone is seen).
  let last = known[0]![1];
  const filled = samples.map(([t, v]) => [t, v === null ? last : (last = v)] as [number, number]);
  // Outliers (a wave, someone walking past): the median of five, two seconds at two samples a second.
  const med = filled.map(([t], i) => {
    const win = filled
      .slice(Math.max(0, i - 2), i + 3)
      .map((s) => s[1])
      .sort((a, b) => a - b);
    return [t, win[Math.floor(win.length / 2)]!] as [number, number];
  });
  // The operator: still inside the dead zone; when the person leaves it, a move until they're well inside again.
  // It starts in the middle of where the person is over the first two seconds (not on one end of a sway).
  const first = med.slice(0, 4);
  const cam: Array<[number, number]> = [];
  let c = first.reduce((sum, p) => sum + p[1], 0) / first.length;
  med.forEach(([t, v], i) => {
    const dt = i ? t - med[i - 1]![0] : 0;
    const off = v - c;
    if (Math.abs(off) > deadZone) {
      const want = v - Math.sign(off) * deadZone * 0.4;
      c += Math.max(-maxSpeed * dt, Math.min(maxSpeed * dt, want - c));
    }
    cam.push([t, c]);
  });
  // Eased: two passes of a 1-2-1 blur, so moves start and stop softly (engine/motion.ts: trackAt draws the curve).
  let out = cam;
  for (let pass = 0; pass < 2; pass++) {
    const prev = out;
    out = prev.map(([t], i) => [t, (prev[Math.max(0, i - 1)]![1] + 2 * prev[i]![1] + prev[Math.min(prev.length - 1, i + 1)]![1]) / 4] as [number, number]);
  }
  return out.map(([t, v]) => [round3(t), round3(Math.min(1, Math.max(0, v)))] as [number, number]);
}

/**
 * A shot's piece of a camera path: the points across its footage and the margin either side, without the ones that lie
 * on the line between their neighbours (at most 120). A camera that stays put gives two points at the same place, so
 * the shot still records that it was looked at.
 */
export function shotPath(camera: Array<[number, number]>, shot: Pick<Shot, "in" | "out">): Array<[number, number]> | null {
  const inside = camera.filter(([t]) => t >= shot.in - MARGIN - 1e-6 && t <= shot.out + MARGIN + 1e-6);
  if (!inside.length) return null;
  const vals = inside.map(([, v]) => v);
  if (Math.max(...vals) - Math.min(...vals) < 0.004) {
    const v = round3(vals.reduce((s, x) => s + x, 0) / vals.length);
    return [
      [inside[0]![0], v],
      [Math.max(inside[inside.length - 1]![0], inside[0]![0] + 0.001), v],
    ];
  }
  let keep = inside.filter((p, i) => {
    if (i === 0 || i === inside.length - 1) return true;
    const [t0, v0] = inside[i - 1]!;
    const [t2, v2] = inside[i + 1]!;
    return Math.abs(v0 + ((v2 - v0) * (p[0] - t0)) / Math.max(1e-6, t2 - t0) - p[1]) > 0.002;
  });
  if (keep.length > 120) {
    const all = keep;
    keep = Array.from({ length: 120 }, (_, k) => all[Math.round((k * (all.length - 1)) / 119)]!);
  }
  return keep;
}

/** Which way the crop moves for a clip in a W×H frame ("x": a wide clip in a tall frame), or null when it hardly crops. */
export function cropAxis(source: { width: number; height: number }, W: number, H: number): "x" | "y" | null {
  if (!source.width || !source.height) return null;
  const r = W / H;
  const a = source.width / source.height;
  const loss = a > r ? 1 - r / a : 1 - a / r;
  if (loss < MIN_CROP_LOSS) return null;
  return a > r ? "x" : "y";
}

/** Has this shot been looked at for the frame it's in? (A track covering its footage; trims inside it keep it.) */
export function tracked(shot: Pick<Shot, "in" | "out" | "track">): boolean {
  const t = shot.track;
  const a = Math.min(shot.in, shot.out);
  const b = Math.max(shot.in, shot.out);
  // Within a sample step of either end (the clip's last half second has no sample of its own).
  return Boolean(t?.length && t[0]![0] <= a + 0.55 && t[t.length - 1]![0] >= b - 0.55);
}

const msKey = (t: number) => String(Math.round(t * 1000));
const cacheFile = (asset: Asset, cacheDir: string) => path.join(cacheDir, `track-v1-${asset.sha256}.json`);

async function readSamples(asset: Asset, cacheDir: string): Promise<Record<string, Sample>> {
  const file = cacheFile(asset, cacheDir);
  return existsSync(file) ? ((await readFile(file, "utf8").then(JSON.parse, () => ({}))) as Record<string, Sample>) : {};
}

/**
 * The model's look at a clip at the given moments (seconds on the TRACK_FPS grid): cached ones from the clip's file,
 * the rest decoded a stretch at a time (only the footage needed, to a temporary file first: decoding while the model
 * runs slows it to a third) and looked at one frame after another. Also returns how many frames it looked at.
 */
async function samplesFor(asset: Asset, times: number[], cacheDir: string, tmpDir: string, video: string): Promise<{ samples: Record<string, Sample>; looked: number }> {
  const cached = await readSamples(asset, cacheDir);
  const missing = times.filter((t) => !(msKey(t) in cached));
  if (!missing.length) return { samples: cached, looked: 0 };
  // Stretches of moments next to each other on the grid: one decode each.
  const stretches: number[][] = [];
  for (const t of missing) {
    const cur = stretches[stretches.length - 1];
    if (cur && t - cur[cur.length - 1]! <= 1.01 / TRACK_FPS) cur.push(t);
    else stretches.push([t]);
  }
  const { ort, s } = await personSession();
  const { w, h } = matteSize(asset.width, asset.height);
  const plane = w * h;
  const frameBytes = plane * 3;
  const input = new Float32Array(3 * plane);
  const frame = Buffer.alloc(frameBytes);
  await mkdir(tmpDir, { recursive: true });
  const tmp = await mkdtemp(path.join(tmpDir, "track-"));
  const rgbFile = path.join(tmp, "frames.rgb");
  try {
    for (const st of stretches) {
      // Only reference frames are decoded (a frame or two off at most, which a two-a-second path never notices).
      await ffmpeg(["-v", "error", "-y", "-skip_frame:v", "noref", "-ss", st[0]!.toFixed(3), "-i", video, "-frames:v", String(st.length), "-vf", `fps=${TRACK_FPS},scale=${w}:${h}:flags=bilinear`, "-an", "-f", "rawvideo", "-pix_fmt", "rgb24", rgbFile]);
      const fd = openSync(rgbFile, "r");
      try {
        for (const t of st) {
          if (readSync(fd, frame, 0, frameBytes, null) !== frameBytes) {
            cached[msKey(t)] = null;
            continue;
          }
          // MODNet input: RGB scaled to [-1, 1], channels first (as in engine/segment.ts).
          for (let i = 0; i < plane; i++) {
            input[i] = frame[i * 3]! / 127.5 - 1;
            input[plane + i] = frame[i * 3 + 1]! / 127.5 - 1;
            input[2 * plane + i] = frame[i * 3 + 2]! / 127.5 - 1;
          }
          const res = await s.run({ [s.inputNames[0]!]: new ort.Tensor("float32", input, [1, 3, h, w]) });
          const m = res[s.outputNames[0]!]!.data as Float32Array;
          const alpha = new Uint8Array(plane);
          for (let i = 0; i < plane; i++) alpha[i] = m[i]! <= 0 ? 0 : m[i]! >= 1 ? 255 : Math.round(m[i]! * 255);
          const c = cleanMatte(alpha, w, h);
          cached[msKey(t)] = c.largest >= 0.015 ? subjectCentre(c.alpha, w, h) : null;
        }
      } finally {
        closeSync(fd);
      }
    }
  } finally {
    await rm(tmp, { recursive: true, force: true }).catch(() => undefined);
  }
  await writeFile(cacheFile(asset, cacheDir), JSON.stringify(cached)).catch(() => undefined);
  return { samples: cached, looked: missing.length };
}

/**
 * Gives the shots of clips wider (or taller) than the frame a path that follows the person (Shot.track), and puts
 * cx/cy where the person is on average (the framing if the track is ever dropped). Changes `edl.shots` in place. `redo`
 * picks the shots to look at (all by default; a hand edit only looks at shots without a track that covers them).
 * `proxy`: a small copy of a clip to decode instead (the analysis proxy: 640 px at 10 fps decodes far faster, and the
 * model looks at 224 px anyway). Returns how many shots follow someone, and how many frames the model had to look at.
 */
export async function followSpeakers(
  edl: Pick<EDL, "shots" | "width" | "height">,
  assets: Asset[],
  o: { cacheDir: string; tmpDir: string; redo?: (s: Shot) => boolean; proxy?: (asset: Asset) => string | null },
): Promise<{ following: number; looked: number }> {
  let following = 0;
  let looked = 0;
  if (!matteAvailable()) return { following, looked };
  const grid = (t: number) => Math.round(t * TRACK_FPS) / TRACK_FPS;
  for (const asset of assets) {
    const axis = cropAxis(asset, edl.width, edl.height);
    if (!axis || !asset.duration) continue;
    const shots = edl.shots.filter((s) => s.assetId === asset.id && s.fit !== "blur" && (o.redo ? o.redo(s) : true));
    if (!shots.length) continue;
    // How much of the clip the crop keeps along its axis: the dead zone and the speed are shares of it.
    const r = edl.width / edl.height;
    const win = axis === "x" ? (asset.height * r) / asset.width : asset.width / r / asset.height;
    const want = new Set<number>();
    for (const s of shots) {
      const a = Math.min(s.in, s.out);
      const b = Math.max(s.in, s.out);
      for (let t = grid(Math.max(0, a - MARGIN)); t <= Math.min(asset.duration - 0.05, b + MARGIN) + 1e-6; t += 1 / TRACK_FPS) want.add(round3(t));
    }
    const times = [...want].sort((x, y) => x - y);
    const got = await samplesFor(asset, times, o.cacheDir, o.tmpDir, o.proxy?.(asset) ?? asset.path);
    const samples = got.samples;
    looked += got.looked;
    // Where the camera should point for each sample: the head and shoulders across, or a little below the middle of
    // the frame for a tall clip in a wide frame (the face sits in the upper part).
    const place = (smp: Sample) => (smp ? Math.min(1, Math.max(0, axis === "x" ? smp[0] : smp[1] + 0.1 * win)) : null);
    // One path per stretch of footage the edit uses, broken where it skips more than two seconds.
    const pieces: Array<Array<[number, number | null]>> = [];
    for (const t of times) {
      const v = place(samples[msKey(t)] ?? null);
      const cur = pieces[pieces.length - 1];
      if (cur && t - cur[cur.length - 1]![0] <= 2) cur.push([t, v]);
      else pieces.push([[t, v]]);
    }
    const paths = pieces.map((p) => cameraPath(p, 0.1 * win, 0.9 * win)).filter((p): p is Array<[number, number]> => Boolean(p));
    for (const s of shots) {
      const a = Math.min(s.in, s.out);
      const b = Math.max(s.in, s.out);
      const seen = times.filter((t) => t >= a - 0.01 && t <= b + 0.01).map((t) => samples[msKey(t)] ?? null);
      const people = seen.filter((x): x is NonNullable<Sample> => Boolean(x));
      // A path from an earlier look (a shot trimmed longer since) never outlives this one.
      delete s.track;
      // Nobody clear for most of it, or a group (two people about as big for half of it): the planner's framing stays.
      if (!people.length || people.length < seen.length * 0.4 || people.filter((p) => p[2] >= CROWD).length >= people.length * 0.5) continue;
      // The path has to cover the shot (to the last frame looked at, for a shot that runs to the end of the clip).
      const end = Math.min(b, times[times.length - 1]!);
      const piece = paths.find((p) => p[0]![0] <= a + 0.01 && p[p.length - 1]![0] >= end - 0.01);
      const track = piece ? shotPath(piece, { in: a, out: b }) : null;
      if (!track) continue;
      s.track = track;
      const mean = round3(track.reduce((sum, [, v]) => sum + v, 0) / track.length);
      if (axis === "x") s.cx = mean;
      else s.cy = mean;
      if (track.length > 2 || track[0]![1] !== track[1]![1]) following++;
    }
  }
  return { following, looked };
}
