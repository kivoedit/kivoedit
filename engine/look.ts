import { writeFile } from "node:fs/promises";
import path from "node:path";
import { DESIGN_INFO, designData, designSfx, isDesign, matteRanges } from "./design";
import { designPage } from "./design-page";
import { ffmpeg } from "./ffmpeg";
import { fontUrl, renderHtmlLayers } from "./html-layer";
import { fileIntoCache, fromCache, jsonIntoCache, keyOf, readCachedJson } from "./render-cache";
import { matteAvailable, personMatte, type Matte } from "./segment";
import type { SfxEvent } from "./sfx";
import { shotJoinList } from "./timeline";
import type { EDL, Graphic } from "./types";

/**
 * Everything Depth word needs before the final render pass: the person's matte (only while a word is behind them),
 * the layer of giant words and a sound for each. renderEdl calls this once the shots are rendered; if anything here
 * fails, the edit renders without the look.
 */
export interface PreparedLook {
  matte: string;
  /** The giant words, drawn on a transparent background (PNG frames in a MOV). */
  layer: string;
  /** Graphics the look drew itself (left out of the caption layer). */
  handled: Set<Graphic["type"]>;
  sfx: SfxEvent[];
  timings: Record<string, number>;
  /** Frames Chrome actually captured (the rest were reused). */
  captured: number;
}

/**
 * `cache`: where the matte is kept between versions, and the key of the cut it was made from (renderEdl: a hash of
 * every shot's render inputs), so a new version that only changes text, music or graphics reuses it.
 */
export async function prepareLook(edl: EDL, segFiles: string[], dir: string, cache: { dir: string; cut: string }): Promise<PreparedLook> {
  const look = edl.design;
  if (!look) throw new Error("no look on this edit");
  // Edits saved before a look was retired keep their name; they render with the classic graphics.
  if (!isDesign(look)) throw new Error(`the ${String(look)} look is no longer available`);
  if (!matteAvailable()) throw new Error("the cut-out model isn't installed (assets/models/modnet.onnx)");
  const timings: Record<string, number> = {};
  const t = async <T>(name: string, fn: () => Promise<T>) => {
    const t0 = performance.now();
    try {
      return await fn();
    } finally {
      timings[name] = Math.round(performance.now() - t0);
    }
  };

  // 1. The edit without captions or graphics, as one file (the shots share codec settings, so they join without a re-encode).
  const list = path.join(dir, "look-list.txt");
  await writeFile(list, shotJoinList(segFiles, edl.shots, edl.fps, (f) => path.relative(dir, f).replace(/\\/g, "/")), "utf8");
  const clean = path.join(dir, "look-clean.mp4");
  await t("join", () => ffmpeg(["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.basename(list), "-c", "copy", "-an", path.basename(clean)], { cwd: dir }));

  // 2. The person cut out, only while a word is behind them (15 matte frames a second: talking heads move slowly).
  const plan = designData(edl, look, null);
  if (!plan.beats.length) throw new Error("no key phrases to put behind the person");
  const ranges = matteRanges(plan.beats);
  const fps = 15;
  // The same cut gives the same matte: a new version that only changes text, music or graphics reuses it.
  const name = `look-matte-${keyOf({ v: 3, cut: cache.cut, fps, ranges })}`;
  const hit = await fromCache(cache.dir, [`${name}.json`, `${name}.mkv`]);
  const saved = hit ? await readCachedJson<Matte>(hit[0]!) : null;
  const cached = hit && saved ? { ...saved, file: hit[1]! } : null;
  // A quick look at a few frames finds the head (and whether anyone is there), so the words can be drawn while the
  // full cut-out runs.
  const probe = cached ?? (await t("probe", () => personMatte(clean, path.join(dir, "look-probe.mkv"), { width: edl.width, height: edl.height, duration: edl.duration, fps: Math.min(2, Math.max(0.25, 10 / edl.duration)) })));
  if (probe.coverage < 0.3) throw new Error("no person in most of the frames, so the look was left off");
  const matteP: Promise<Matte> = cached
    ? Promise.resolve(cached)
    : t("matte", async () => {
        const m = await personMatte(clean, path.join(dir, "look-matte.mkv"), { width: edl.width, height: edl.height, duration: edl.duration, fps, ranges });
        const file = await fileIntoCache(cache.dir, `${name}.mkv`, m.file);
        await jsonIntoCache(cache.dir, `${name}.json`, { ...m, file });
        return { ...m, file };
      });
  matteP.catch(() => undefined);

  // 3. The words, drawn by Chrome on a transparent background while the cut-out runs.
  const layer = path.join(dir, "look-behind.mov");
  const job = { html: designPage(fontUrl), data: designData(edl, look, probe.head), width: edl.width, height: edl.height, fps: edl.fps, duration: edl.duration, out: layer, dir };
  const [matte, stats] = await Promise.all([matteP, t("draw", () => renderHtmlLayers([job]))]);
  if (matte.coverage < 0.3) throw new Error("no person in most of the frames, so the look was left off");
  return {
    matte: matte.file,
    layer,
    handled: new Set(DESIGN_INFO[look].handles),
    sfx: designSfx(plan.beats, plan.scenes),
    timings,
    captured: stats.reduce((s, x) => s + x.captured, 0),
  };
}

const n3 = (v: number) => v.toFixed(3);

/**
 * The filter-graph part that stacks the look, bottom to top: the edit, the giant words, then the person (feathered
 * matte) on top of them. Input labels are passed in; returns the result's label.
 */
export function lookGraph(o: { video: string; matte: string; layer: string; width: number; height: number; fps: number; duration: number }): { graph: string[]; out: string } {
  const { width: W, height: H, fps, duration: D } = o;
  return {
    graph: [
      `${o.video}split=2[lk_bg][lk_fg0]`,
      `[lk_fg0]format=yuva420p[lk_fg]`,
      // Scaled up, held to the video's frame rate, feathered, and tightened a little so no rim of the old background shows.
      `${o.matte}format=gray,gblur=sigma=0.6,lut=y='clip((val-28)*1.14,0,255)',scale=${W}:${H}:flags=bicubic,fps=${fps}[lk_m]`,
      `[lk_fg][lk_m]alphamerge[lk_person]`,
      `${o.layer}fps=${fps},trim=duration=${n3(D)},setpts=PTS-STARTPTS,format=rgba[lk_words]`,
      `[lk_bg][lk_words]overlay=0:0:format=auto:eof_action=pass[lk_bw]`,
      `[lk_bw][lk_person]overlay=0:0:format=auto:eof_action=pass[lk_comp]`,
    ],
    out: "[lk_comp]",
  };
}
