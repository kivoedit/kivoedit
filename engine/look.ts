import { writeFile } from "node:fs/promises";
import path from "node:path";
import { DESIGN_INFO, designData, designPage, layerPlan, matteRanges, type LayerSpec } from "./design";
import { ffmpeg } from "./ffmpeg";
import { renderHtmlLayer } from "./html-layer";
import { matteAvailable, personMatte } from "./segment";
import type { EDL, Graphic } from "./types";

/**
 * Everything a designed look needs before the final render pass: the person's matte and the graphics layers.
 * renderEdl calls this once the shots are rendered; if anything here fails, the edit renders without the look.
 */
export interface LookLayer extends LayerSpec {
  file: string;
}

export interface PreparedLook {
  matte: string;
  layers: LookLayer[];
  /** Graphics the look drew itself (left out of the caption layer). */
  handled: Set<Graphic["type"]>;
  timings: Record<string, number>;
}

export async function prepareLook(edl: EDL, segFiles: string[], dir: string): Promise<PreparedLook> {
  const look = edl.design;
  if (!look) throw new Error("no look on this edit");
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
  await writeFile(list, segFiles.map((f) => `file '${path.basename(f)}'`).join("\n"), "utf8");
  const clean = path.join(dir, "look-clean.mp4");
  await t("join", () => ffmpeg(["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", path.basename(list), "-c", "copy", "-an", path.basename(clean)], { cwd: dir }));

  // 2. The person cut out, only where the look needs it.
  const draft = designData(edl, look, null, "behind");
  const ranges = matteRanges(draft);
  // Moments get 15 matte frames a second; a whole-video cut-out 12 (8 past 40 s): talking heads move slowly.
  const fps = ranges ? 15 : edl.duration > 40 ? 8 : 12;
  const matte = await t("matte", () => personMatte(clean, path.join(dir, "look-matte.mkv"), { width: edl.width, height: edl.height, duration: edl.duration, fps, ranges: ranges ?? undefined }));
  if (matte.coverage < 0.3) throw new Error("no person in most of the frames, so the look was left off");

  // 3. The graphics, drawn by Chrome on a transparent background, each layer only as much as it changes.
  const page = designPage();
  const layers: LookLayer[] = [];
  for (const spec of layerPlan(draft, edl.fps)) {
    const data = designData(edl, look, matte.head, spec.name);
    const file = path.join(dir, `look-${spec.name}.${spec.kind === "still" ? "png" : "mov"}`);
    await t(spec.name, () => renderHtmlLayer({ html: page, data, width: edl.width, height: edl.height, fps: spec.fps, duration: spec.seconds, out: file, dir, still: spec.kind === "still" }));
    layers.push({ ...spec, file });
  }
  return { matte: matte.file, layers, handled: new Set(DESIGN_INFO[look].handles), timings };
}

/** FFmpeg input options for a look layer: loops repeat, stills are one image held for the whole edit. */
export function layerInputArgs(l: LookLayer): string[] {
  if (l.kind === "loop") return ["-stream_loop", "-1", "-i", path.basename(l.file)];
  if (l.kind === "still") return ["-loop", "1", "-framerate", "30", "-i", path.basename(l.file)];
  return ["-i", path.basename(l.file)];
}

/**
 * The filter-graph part that stacks a look: background (the edit, or the look's own set), the graphics behind the
 * person, the person (feathered matte), then the graphics in front. Input labels are passed in; returns the label of
 * the result.
 */
export function lookGraph(o: { video: string; matte: string; layers: Array<LookLayer & { label: string }>; width: number; height: number; fps: number; duration: number }): { graph: string[]; out: string } {
  const g: string[] = [];
  const { width: W, height: H, fps, duration: D } = o;
  const bg = o.layers.find((l) => l.name === "bg");
  const behind = o.layers.find((l) => l.name === "behind");
  const front = o.layers.find((l) => l.name === "front");
  // Every layer runs at the edit's rate for exactly its length; loops and stills are cut to it and may fade in.
  const prep = (l: LookLayer & { label: string }, name: string, extra = "") =>
    g.push(`${l.label}fps=${fps},trim=duration=${D.toFixed(3)},setpts=PTS-STARTPTS,format=rgba${extra}${l.fadeIn ? `,fade=t=in:st=0:d=${l.fadeIn}:alpha=1` : ""}[${name}]`);

  if (bg?.opaque) g.push(`${o.video}format=yuva420p[lk_fg]`);
  else g.push(`${o.video}split=2[lk_bg][lk_fg0]`, `[lk_fg0]format=yuva420p[lk_fg]`);
  // Scaled up, held to the video's frame rate, feathered, and tightened a little so no rim of the old background shows.
  g.push(`${o.matte}format=gray,gblur=sigma=0.6,lut=y='clip((val-28)*1.14,0,255)',scale=${W}:${H}:flags=bicubic,fps=${fps}[lk_m]`);
  g.push(`[lk_fg][lk_m]alphamerge[lk_person]`);
  let base = "[lk_bg]";
  if (bg?.opaque) {
    // The set is one still image: moving film grain keeps it alive.
    g.push(`${bg.label}scale=${W}:${H},fps=${fps},trim=duration=${D.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p,noise=alls=9:allf=t+u[lk_set]`);
    base = "[lk_set]";
  }
  if (behind) {
    prep(behind, "lk_bh");
    g.push(`${base}[lk_bh]overlay=0:0:format=auto:eof_action=pass[lk_base]`);
    base = "[lk_base]";
  }
  g.push(`${base}[lk_person]overlay=0:0:format=auto:eof_action=pass[lk_comp]`);
  let out = "[lk_comp]";
  if (front) {
    prep(front, "lk_fr");
    g.push(`[lk_comp][lk_fr]overlay=0:0:format=auto:eof_action=pass[lk_comp2]`);
    out = "[lk_comp2]";
  }
  return { graph: g, out };
}
