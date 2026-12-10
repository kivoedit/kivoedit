import { mkdtemp, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { expr, ffmpeg } from "./ffmpeg";
import { introWindow } from "./intro";
import { fileIntoCache, fromCache, jsonIntoCache, keyOf, readCachedJson } from "./render-cache";
import { matteAvailable, MatteMemo, matteSize, personMatte, type Matte, type MatteFrames, type MatteShape } from "./segment";
import { Shares, stepTimer, type Report } from "./steps";
import { cutTimes, shotJoinList } from "./timeline";
import { shotDuration, type EDL } from "./types";

/**
 * The cut-out effects drawn over the whole edit (template effects), from the person's matte (MODNet,
 * engine/segment.ts):
 *  - Beat outline: a glowing outline around the person flashes on every beat and fades before the next.
 *  - Clone trail: on the drop, and every four bars after it, copies of the person trail behind them and fade out.
 * People only, and only on shots where the cut-out is clean: a neon line round a broken matte (legs alone, a rope
 * taken for an arm) looks like a glitch, so each shot is judged on a quick look first (judgeShots) and the matte
 * proper is made only for the shots that pass. renderEdl calls prepareCutFx once the shots are rendered and puts
 * cutFxGraph into the final pass (after the grade, so the neon stays pure); if anything fails, the edit renders
 * without them.
 */

export interface PreparedCutFx {
  matte: string;
  /** Where the cut-out is clean enough to draw on: shots (or their parts outside an intro's hold), merged. */
  ranges: Array<[number, number]>;
  /** Beats the outline flashes on (null: no outline). */
  outline: number[] | null;
  /** The music's beat grid when it is an even one (library tracks): the flash is then one expression, however long the edit. */
  grid: { b0: number; bi: number } | null;
  /** When the trail shows (null: no trail). */
  clones: Array<[number, number]> | null;
  /** Shots with a clean cut-out, of the shots judged. */
  clean: number;
  judged: number;
  timings: Record<string, number>;
  /** Cut-out frames whose picture an earlier version had already been through the model (MatteMemo). */
  matteReused: number;
}

/** The trail: how far behind each copy is (seconds) and how strongly it shows. */
export const TRAIL = [
  { d: 0.1, a: 0.62 },
  { d: 0.2, a: 0.4 },
  { d: 0.3, a: 0.24 },
] as const;

/**
 * A clean cut-out, as the middle of a shot's sampled frames: the person is big, stands tall in the frame, is solid
 * and has a smooth edge. Measured on real gym footage: clean shots ran area 0.29-0.62, height 0.87-1, holes 0.04-0.19,
 * ragged 3.8-5.5; broken ones (legs only, a rope in the matte, a ragged half-person seen from behind) each failed at
 * least one of these.
 */
export const CLEAN = { area: 0.12, height: 0.6, holes: 0.2, ragged: 7 } as const;

const n3 = (v: number) => v.toFixed(3);

/** Where each shot starts and ends on the timeline. */
function shotBounds(edl: Pick<EDL, "shots" | "duration">): number[] {
  const out = [0];
  for (const s of edl.shots) out.push(out[out.length - 1]! + shotDuration(s));
  out[out.length - 1] = Math.max(out[out.length - 1]!, edl.duration);
  return out;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)]! : 0;
};
const medianGap = (xs: number[]) => median(xs.slice(1).map((b, i) => b - xs[i]!)) || 0.5;

/** Sorted ranges with touching ones joined. */
function merge(rs: Array<[number, number]>): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const [a, b] of [...rs].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + 0.02) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** Each shot as a stretch of the timeline, without an intro's hold (the cut-out is drawn there already). */
export function shotPieces(edl: Pick<EDL, "shots" | "duration">): Array<[number, number]> {
  const hold = introWindow(edl);
  const bounds = shotBounds(edl);
  const out: Array<[number, number]> = [];
  for (let k = 0; k + 1 < bounds.length; k++) {
    const [a, b] = [bounds[k]!, bounds[k + 1]!];
    const parts: Array<[number, number]> = hold && hold.start < b && hold.end > a ? [[a, hold.start], [hold.end, b]] : [[a, b]];
    for (const [s, e] of parts) if (e - s >= 0.3) out.push([s, e]);
  }
  return out;
}

/** The beats the outline flashes on: every beat (every cut when there's no music), none during an intro's hold. */
export function outlineBeats(edl: Pick<EDL, "shots" | "duration" | "beats">): number[] {
  const hold = introWindow(edl);
  const src = edl.beats?.length ? edl.beats : shotBounds(edl).slice(0, -1);
  return src.filter((b) => b >= 0.1 && b <= edl.duration - 0.15 && !(hold && b > hold.start - 0.1 && b < hold.end - 0.05));
}

/** A beat list that is an even grid, as its first beat and spacing; null if it isn't one. */
export function evenGrid(beats: number[] | undefined): { b0: number; bi: number } | null {
  if (!beats || beats.length < 4) return null;
  const bi = (beats[beats.length - 1]! - beats[0]!) / (beats.length - 1);
  return bi > 0.15 && beats.every((b, i) => Math.abs(b - (beats[0]! + i * bi)) < 0.004) ? { b0: beats[0]!, bi } : null;
}

/**
 * When the trail shows: a bar from the drop (the beat an intro plays on from, else the first strong beat after the
 * opening), then a bar every four bars. Each stays inside its shot: a trail across a cut would drag the last shot's
 * person into the next.
 */
export function cloneWindows(edl: Pick<EDL, "shots" | "duration" | "beats">): Array<[number, number]> {
  const D = edl.duration;
  const hold = introWindow(edl);
  const beats = edl.beats ?? [];
  const raw: Array<[number, number]> = [];
  if (beats.length >= 8) {
    const bi = medianGap(beats);
    const drop = hold ? hold.end : (beats.find((b) => b >= 1.8 && b <= 4.5) ?? beats[Math.min(4, beats.length - 1)]!);
    const k0 = beats.findIndex((b) => b >= drop - 0.02);
    for (let k = k0; k >= 0 && k < beats.length; k += 16) raw.push([beats[k]!, beats[k + 4] ?? beats[k]! + 4 * bi]);
  } else {
    for (const f of [0.3, 0.66]) raw.push([D * f, D * f + 1.4]);
  }
  const bounds = shotBounds(edl);
  const out: Array<[number, number]> = [];
  for (const [a0, b0] of raw) {
    const i = Math.max(0, bounds.findIndex((t, k) => k < bounds.length - 1 && a0 >= t - 0.02 && a0 < bounds[k + 1]! - 0.02));
    const a = Math.max(a0, bounds[i]!, hold && a0 < hold.end ? hold.end : a0);
    const b = Math.min(b0, bounds[i + 1]!, D);
    if (b - a >= 0.4) out.push([a, b]);
  }
  return out;
}

/** The pieces whose sampled frames show a clean cut-out (see CLEAN), merged into ranges. */
export function judgeShots(frames: MatteShape[], pieces: Array<[number, number]>): { ranges: Array<[number, number]>; clean: number } {
  const good = pieces.filter(([a, b]) => {
    const fs = frames.filter((f) => f.t >= a - 0.01 && f.t < b);
    if (!fs.length) return false;
    const m = (k: "area" | "height" | "holes" | "ragged") => median(fs.map((f) => f[k]));
    return m("area") >= CLEAN.area && m("height") >= CLEAN.height && m("holes") <= CLEAN.holes && m("ragged") <= CLEAN.ragged;
  });
  return { ranges: merge(good), clean: good.length };
}

/** The windows' parts inside the ranges, kept when long enough for the trail to show. */
function within(windows: Array<[number, number]>, ranges: Array<[number, number]>): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const [a, b] of windows) {
    for (const [s, e] of ranges) {
      const [x, y] = [Math.max(a, s), Math.min(b, e)];
      if (y - x >= 0.4) out.push([x, y]);
    }
  }
  return out;
}

/** Join the rendered shots (they share codec settings, so no re-encode) into one clean file for the matte, each cut
 * to its frame count as the final pass cuts it. */
async function joinShots(edl: EDL, segFiles: string[], dir: string): Promise<string> {
  const list = path.join(dir, "cutfx-list.txt");
  await writeFile(list, shotJoinList(segFiles, edl.shots, edl.fps, (f) => path.relative(dir, f).replace(/\\/g, "/")), "utf8");
  const clean = path.join(dir, "cutfx-clean.mp4");
  await ffmpeg(["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.basename(list), "-c", "copy", "-an", path.basename(clean)], { cwd: dir });
  return clean;
}

interface Saved {
  matte: Matte;
  ranges: Array<[number, number]>;
  clean: number;
  judged: number;
}

/**
 * `cache`: where the matte is kept between versions, and the key of the cut it was made from (see prepareLook).
 * `report`: the steps (join, judge, matte) and how far along it is.
 */
export async function prepareCutFx(edl: EDL, segFiles: string[], dir: string, cache: { dir: string; cut: string }, report: Report = {}): Promise<PreparedCutFx> {
  if (!matteAvailable()) throw new Error("the person model isn't installed (assets/models/modnet.onnx)");
  const wantOutline = Boolean(edl.fx?.outline) && outlineBeats(edl).length > 0;
  const windows = edl.fx?.clones ? cloneWindows(edl) : [];
  if (!wantOutline && !windows.length) throw new Error("no beat or drop to put them on");
  const pieces = shotPieces(edl).filter(([a, b]) => wantOutline || windows.some(([wa, wb]) => wa < b && wb > a));
  const timings: Record<string, number> = {};
  const t = stepTimer(timings, report.onStep);
  const shares = new Shares<"join" | "judge" | "matte">({ join: 1, judge: 25, matte: 74 });
  const moved = (part: "join" | "judge" | "matte", done: number, total: number, what: string) =>
    report.onProgress?.(shares.set(part, done / Math.max(1, total)), `${what} (${Math.round((done / Math.max(1, total)) * 100)}%)`);
  const forWhat = wantOutline && windows.length ? "the outline and trail" : wantOutline ? "the outline" : "the trail";
  const D = edl.duration;
  const clean = await t("join", () => joinShots(edl, segFiles, dir));
  // The same cut gives the same matte: a new version that only changes text, music or graphics reuses it.
  const key = keyOf({ v: 7, cut: cache.cut, pieces, windows, outline: wantOutline });
  const name = `cutfx-matte-${key}`;
  const hit = await fromCache(cache.dir, [`${name}.json`, `${name}.mkv`]);
  const kept = hit ? await readCachedJson<Saved>(hit[0]!) : null;
  let saved: Saved;
  let matteReused = 0;
  if (hit && kept) {
    saved = { ...kept, matte: { ...kept.matte, file: hit[1]! } };
  } else {
    const size = { width: edl.width, height: edl.height, duration: D, clean: true };
    const cuts = cutTimes(edl.shots, edl.fps);
    // The model's answers kept by picture between versions (MatteMemo): a trim runs the model on the changed shot only.
    // The quick look's frames are among the matte proper's (both are taken at the same places in each shot), which
    // finds them in the memo instead of running the model on them again.
    const memoTmp = await mkdtemp(path.join(dir, "memo-"));
    const memoHit = await fromCache(cache.dir, ["cutfx-memo.json", "cutfx-memo.mkv"]);
    const memo = await MatteMemo.open(memoHit ? [memoHit[0]!.slice(0, -".json".length)] : [], { ...matteSize(edl.width, edl.height), clean: true, tmp: memoTmp });
    try {
      // 1. A quick look, three frames a second, to judge every shot.
      const seen: MatteFrames = new Map();
      const look = await t("judge", (tick) =>
        personMatte(clean, path.join(dir, `cutfx-look-${key}.mkv`), {
          ...size,
          fps: 3,
          ranges: pieces,
          stats: true,
          keep: seen,
          memo,
          srcFps: edl.fps,
          cuts,
          onFrame: (d, n) => {
            tick(d, n);
            moved("judge", d, n, "Finding the shots you're in");
          },
        }),
      );
      const verdict = judgeShots(look.frames ?? [], pieces);
      if (!verdict.ranges.length) throw new Error(`no shot with a clear person in it (${pieces.length} judged)`);
      // 2. The matte proper, only where something will be drawn.
      const draw = wantOutline ? verdict.ranges : within(windows, verdict.ranges);
      if (!draw.length) throw new Error("the trail's shots have no clear person in them");
      const { pictures, ...made } = await t("matte", (tick) =>
        personMatte(clean, path.join(dir, "cutfx-matte.mkv"), {
          ...size,
          fps: 15,
          ranges: draw,
          fill: true,
          known: seen,
          steady: true,
          cuts,
          memo,
          srcFps: edl.fps,
          onFrame: (d, n) => {
            tick(d, n);
            moved("matte", d, n, `Cutting you out for ${forWhat}`);
          },
        }),
      );
      matteReused = memo.hits;
      if (memo.added) {
        const base = path.join(memoTmp, "cutfx-memo");
        if (await memo.save(base, [...(look.pictures ?? []), ...(pictures ?? [])])) {
          await fileIntoCache(cache.dir, "cutfx-memo.mkv", `${base}.mkv`);
          await fileIntoCache(cache.dir, "cutfx-memo.json", `${base}.json`);
        }
      }
      const matte = { ...made, file: await fileIntoCache(cache.dir, `${name}.mkv`, made.file) };
      saved = { matte, ranges: verdict.ranges, clean: verdict.clean, judged: pieces.length };
      await jsonIntoCache(cache.dir, `${name}.json`, saved);
    } finally {
      memo.close();
      await rm(memoTmp, { recursive: true, force: true }).catch(() => undefined);
    }
  }
  const inside = (b: number) => saved.ranges.some(([s, e]) => b >= s + 0.03 && b <= e - 0.1);
  const outline = wantOutline ? outlineBeats(edl).filter(inside) : [];
  const clones = within(windows, saved.ranges);
  if (!outline.length && !clones.length) throw new Error("no beat or drop falls on a shot with a clear person");
  return {
    matte: saved.matte.file,
    ranges: saved.ranges,
    outline: outline.length ? outline : null,
    grid: evenGrid(edl.beats),
    clones: clones.length ? clones : null,
    clean: saved.clean,
    judged: saved.judged,
    timings,
    matteReused,
  };
}

/** The neon colour in YUV (BT.601, full range) and how strongly it tints: none for white or grey. */
function neonYuv(hex: string) {
  const h = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const u = 128 - 0.1687 * r - 0.3313 * g + 0.5 * b;
  const v = 128 + 0.5 * r - 0.4187 * g - 0.0813 * b;
  const sat = Math.min(1, Math.hypot(u - 128, v - 128) / 128);
  return { y, u, v, sat };
}

/**
 * The filter-graph part for the outline and the trail. Input labels are passed in (`video`: the graded edit;
 * `matte`: the matte video); returns the result's label. The outline is worked out at half size as one grey picture
 * (ring and glow) and laid on once; the trail's copies are tinted in YUV. Both are switched off outside the clean shots.
 */
export function cutFxGraph(o: { video: string; matte: string; width: number; height: number; fps: number; duration: number; neon: string; fx: PreparedCutFx }): { graph: string[]; out: string } {
  const { width: W, height: H, fps, duration: D, fx } = o;
  const hw = Math.max(2, Math.round(W / 4) * 2);
  const hh = Math.max(2, Math.round(H / 4) * 2);
  // One pixel of a 1080 p frame, at half size.
  const hu = Math.min(hw, hh) / 1080;
  // Ranges end at cuts, and a cut can fall half a frame either side of where the timeline puts it: pulled in by a
  // frame, the outline or a copy never lands on the first frame of the next shot.
  const f = 1 / fps;
  const span = (a: number, b: number, v = "t") => `between(${v},${n3(a + 0.5 * f)},${n3(b - f)})`;
  const anyOf = (rs: Array<[number, number]>, v = "t") => rs.map(([a, b]) => span(a, b, v)).join("+") || "0";
  const graph: string[] = [];
  const both = Boolean(fx.outline && fx.clones);
  // The matte at half size, soft-edged, on the edit's clock.
  graph.push(
    `${o.matte}format=gray,scale=${hw}:${hh}:flags=bicubic,gblur=sigma=${n3(0.8 * hu)},lut=y='clip((val-24)*1.12,0,255)',fps=${fps},trim=duration=${n3(D)},setpts=PTS-STARTPTS${both ? ",split=2[cf_mo][cf_mc]" : fx.outline ? "[cf_mo]" : "[cf_mc]"}`,
  );
  let v = o.video;
  if (fx.outline) {
    // The flash: full on the beat, gone in about half a second, a faint glow left between beats. Worked out on a
    // 16 px picture and scaled up, so the per-frame maths costs nothing.
    const flash = fx.grid
      ? `exp(-6*mod(T-${fx.grid.b0.toFixed(6)},${fx.grid.bi.toFixed(6)}))`
      : `min(1,${fx.outline.map((b) => `between(T,${n3(b)},${n3(b + 0.9)})*exp(-6*(T-${n3(b)}))`).join("+")})`;
    graph.push(
      `[cf_mo]split=2[cf_ma][cf_mb]`,
      // The ring: the person grown by ~11 px (round corners), minus the person; then a wide glow under it.
      `[cf_ma]gblur=sigma=${n3(4.5 * hu)},lut=y='clip((val-12)*20,0,255)',gblur=sigma=${n3(hu)}[cf_grow]`,
      `[cf_grow][cf_mb]blend=all_mode=subtract,split=2[cf_r1][cf_r2]`,
      `[cf_r2]gblur=sigma=${n3(14 * hu)}[cf_glow]`,
      `[cf_r1][cf_glow]blend=all_mode=screen[cf_ring]`,
      `color=c=black:s=16x16:r=${fps}:d=${n3(D)},format=gray,geq=lum=${expr(`255*min(1,${anyOf(fx.ranges, "T")})*(0.12+0.88*${flash})`)},scale=${hw}:${hh}:flags=neighbor[cf_env]`,
      `[cf_ring][cf_env]blend=all_mode=multiply[cf_alpha]`,
      `color=c=${o.neon}:s=${hw}x${hh}:r=${fps}:d=${n3(D)},format=yuva420p[cf_col]`,
      `[cf_col][cf_alpha]alphamerge,scale=${W}:${H}:flags=bilinear[cf_line]`,
      `${v}[cf_line]overlay=0:0:format=auto:eof_action=pass:enable=${expr(anyOf(fx.ranges))}[cf_v2]`,
    );
    v = "[cf_v2]";
  }
  if (fx.clones) {
    // Each copy keeps some of its own colour and takes on the neon's; white neon leaves the colour as it is.
    const n = neonYuv(o.neon);
    const k = 0.45 * n.sat;
    const gy = 0.55 + (0.45 * n.y) / 255;
    const tint = (a: number) => `lutyuv=y='val*${n3(gy)}':u='(val-128)*${n3(1 - k)}+${n3(128 + (n.u - 128) * k)}':v='(val-128)*${n3(1 - k)}+${n3(128 + (n.v - 128) * k)}':a='val*${n3(a)}'`;
    // A copy shows once its delay has passed inside a window (each window starts inside its shot), so the trail grows
    // out of the person instead of reaching back into the shot before.
    const on = (d: number) =>
      fx.clones!
        .filter(([a, b]) => b - (a + d) > 0.05)
        .map(([a, b]) => span(a + d, b))
        .join("+") || "0";
    graph.push(
      `[cf_mc]scale=${W}:${H}:flags=bilinear[cf_mf]`,
      `${v}split=2[cf_bg][cf_pv]`,
      `[cf_pv]format=yuva420p[cf_pva]`,
      `[cf_pva][cf_mf]alphamerge,split=${TRAIL.length + 1}[cf_cur]${TRAIL.map((_, i) => `[cf_k${i}]`).join("")}`,
    );
    TRAIL.forEach((c, i) => graph.push(`[cf_k${i}]setpts=PTS+${n3(c.d)}/TB,${tint(c.a)}[cf_c${i}]`));
    // The oldest copy first, then the newer ones, then the person back on top of them all.
    let base = "[cf_bg]";
    for (let i = TRAIL.length - 1; i >= 0; i--) {
      graph.push(`${base}[cf_c${i}]overlay=0:0:format=auto:eof_action=pass:enable=${expr(on(TRAIL[i]!.d))}[cf_x${i}]`);
      base = `[cf_x${i}]`;
    }
    graph.push(`${base}[cf_cur]overlay=0:0:format=auto:eof_action=pass:enable=${expr(on(0))}[cf_v3]`);
    v = "[cf_v3]";
  }
  return { graph, out: v };
}
