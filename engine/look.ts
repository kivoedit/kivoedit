import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { DESIGN_INFO, SCENE_FADE, designBeats, designData, designPage, designScenes, designSfx, layerPlan, matteRanges, type LayerSpec } from "./design";
import { ffmpeg } from "./ffmpeg";
import { renderHtmlLayers, type HtmlLayerJob } from "./html-layer";
import { matteAvailable, personMatte, type Matte } from "./segment";
import type { SfxEvent } from "./sfx";
import type { EDL, Graphic } from "./types";

/**
 * Everything a designed look needs before the final render pass: the person's matte, the graphics layers and the
 * look's sound effects. renderEdl calls this once the shots are rendered; if anything here fails, the edit renders
 * without the look.
 */
export interface LookLayer extends LayerSpec {
  file: string;
}

export interface PreparedLook {
  matte: string;
  layers: LookLayer[];
  /** Graphics the look drew itself (left out of the caption layer). */
  handled: Set<Graphic["type"]>;
  /** A sound for every beat the look draws. */
  sfx: SfxEvent[];
  person: { shadow?: boolean; outline?: boolean };
  bgGrade?: string;
  timings: Record<string, number>;
  /** Frames Chrome actually captured (the rest were reused). */
  captured: number;
}

export async function prepareLook(edl: EDL, segFiles: string[], dir: string): Promise<PreparedLook> {
  const look = edl.design;
  if (!look) throw new Error("no look on this edit");
  if (!matteAvailable()) throw new Error("the cut-out model isn't installed (assets/models/modnet.onnx)");
  const info = DESIGN_INFO[look];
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
  const beats = designBeats(edl, look);
  const scenes = designScenes(beats, edl.words ?? [], edl.duration, look);
  const ranges = matteRanges(designData(edl, look, null, "behind"));
  // Moments get 15 matte frames a second; a whole-video cut-out 12 (8 past 40 s): talking heads move slowly.
  const fps = ranges ? 15 : edl.duration > 40 ? 8 : 12;
  // The same cut gives the same matte: a new version that only changes text, music or graphics reuses it.
  const key = createHash("sha1")
    .update(JSON.stringify({ v: 1, shots: edl.shots, w: edl.width, h: edl.height, d: edl.duration, beats: edl.beats, pulse: edl.beatPulse, fps, ranges }))
    .digest("hex")
    .slice(0, 12);
  const matteFile = path.join(dir, `look-matte-${key}.mkv`);
  const metaFile = matteFile.replace(/\.mkv$/, ".json");
  const cached = existsSync(matteFile) && existsSync(metaFile) ? (JSON.parse(await readFile(metaFile, "utf8")) as Matte) : null;
  // A quick look at a few frames finds the head (and whether anyone is there), so the graphics can be drawn while the
  // full cut-out runs.
  const probe = cached ?? (await t("probe", () => personMatte(clean, path.join(dir, "look-probe.mkv"), { width: edl.width, height: edl.height, duration: edl.duration, fps: Math.min(2, Math.max(0.25, 10 / edl.duration)) })));
  if (probe.coverage < 0.3) throw new Error("no person in most of the frames, so the look was left off");
  const matteP: Promise<Matte> = cached
    ? Promise.resolve(cached)
    : t("matte", async () => {
        const m = await personMatte(clean, matteFile, { width: edl.width, height: edl.height, duration: edl.duration, fps, ranges: ranges ?? undefined });
        await writeFile(metaFile, JSON.stringify(m), "utf8");
        return m;
      });
  matteP.catch(() => undefined);

  // 3. The graphics, drawn by Chrome on a transparent background, each only as much as it changes. Sections that
  //    share a colour set share one drawing.
  const plan = layerPlan(look, beats, scenes, edl.fps, edl.duration);
  const page = designPage();
  const arts = new Map<string, LayerSpec>();
  for (const spec of plan) if (!arts.has(spec.art)) arts.set(spec.art, spec);
  const specs = [...arts.values()];
  const jobs: HtmlLayerJob[] = specs.map((spec) => ({
    html: page,
    data: designData(edl, look, probe.head, spec.part, spec.scene ?? 0),
    width: edl.width,
    height: edl.height,
    fps: spec.fps,
    duration: spec.seconds,
    out: path.join(dir, `look-${spec.art}.${spec.kind === "still" ? "png" : "mov"}`),
    dir,
    still: spec.kind === "still",
    band: spec.kind !== "still",
  }));
  const [matte, stats] = await Promise.all([matteP, t("draw", () => renderHtmlLayers(jobs))]);
  if (matte.coverage < 0.3) throw new Error("no person in most of the frames, so the look was left off");
  const fileOf = new Map(specs.map((spec, i) => [spec.art, { file: jobs[i]!.out, y: stats[i]!.y }]));
  const layers = plan.map((spec) => ({ ...spec, ...fileOf.get(spec.art)! }));
  return {
    matte: matte.file,
    layers,
    handled: new Set(info.handles),
    sfx: designSfx(look, beats, scenes),
    person: info.person ?? {},
    bgGrade: info.bgGrade,
    timings,
    captured: stats.reduce((s, x) => s + x.captured, 0),
  };
}

/** FFmpeg input options for a look layer: loops repeat, stills are one image (looped in the graph), timed play once. */
export function layerInputArgs(l: LookLayer): string[] {
  if (l.kind === "loop") return ["-stream_loop", "-1", "-i", path.basename(l.file)];
  return ["-i", path.basename(l.file)];
}

const n3 = (v: number) => v.toFixed(3);

/**
 * The filter-graph part that stacks a look, bottom to top: the background (the edit, or the sections' sets crossfading
 * into each other, with film grain), the person's shadow and sticker outline, the graphics behind the person, the
 * person (feathered matte), then the graphics in front. Section layers only run inside their section (plus the
 * crossfade), so nothing is decoded while it's off screen. Input labels are passed in; returns the result's label.
 */
export function lookGraph(o: {
  video: string;
  matte: string;
  layers: Array<LookLayer & { label: string }>;
  person?: { shadow?: boolean; outline?: boolean };
  /** Filters for the footage behind the person (looks without their own set). */
  bgGrade?: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
}): { graph: string[]; out: string } {
  const g: string[] = [];
  const { width: W, height: H, fps, duration: D } = o;
  const F = SCENE_FADE;
  const u = Math.min(W, H) / 1080;
  const sets = o.layers.filter((l) => l.z === "bg");
  const behind = o.layers.filter((l) => l.z === "behind");
  const front = o.layers.filter((l) => l.z === "front");
  const person = o.person ?? {};
  const span = (l: LookLayer, i: number, count: number) => {
    const [a, b] = l.window ?? [0, D];
    const start = i === 0 ? 0 : Math.max(0, a - F / 2);
    const end = i === count - 1 ? D : Math.min(D, b + F / 2);
    return { start, end, len: Math.max(0.05, end - start) };
  };

  // The person, and the matte (split for the shadow and outline, which are cut from it at its own small size).
  if (sets.length) g.push(`${o.video}format=yuva420p[lk_fg]`);
  else if (o.bgGrade) g.push(`${o.video}split=2[lk_bg0][lk_fg0]`, `[lk_bg0]${o.bgGrade}[lk_bg]`, `[lk_fg0]format=yuva420p[lk_fg]`);
  else g.push(`${o.video}split=2[lk_bg][lk_fg0]`, `[lk_fg0]format=yuva420p[lk_fg]`);
  // With an outline, the shadow is cast by the outlined shape (cut from the same grown matte).
  const ownShadow = Boolean(person.shadow && !person.outline);
  const extra = (ownShadow ? 1 : 0) + (person.outline ? 1 : 0);
  g.push(`${o.matte}format=gray${extra ? `,split=${extra + 1}[lk_m0]${ownShadow ? "[lk_m1]" : ""}${person.outline ? "[lk_m2]" : ""}` : "[lk_m0]"}`);
  // Scaled up, held to the video's frame rate, feathered, and tightened a little so no rim of the old background shows.
  g.push(`[lk_m0]gblur=sigma=0.6,lut=y='clip((val-28)*1.14,0,255)',scale=${W}:${H}:flags=bicubic,fps=${fps}[lk_m]`);
  g.push(`[lk_fg][lk_m]alphamerge[lk_person]`);

  let base = "[lk_bg]";
  if (sets.length) {
    // The first set runs the whole edit; each later one fades in over the one before as its section starts.
    sets.forEach((l, i) => {
      const s = span(l, i, sets.length);
      const len = i === 0 ? D : s.len;
      g.push(
        `${l.label}loop=loop=-1:size=1:start=0,setpts=N/${fps}/TB,scale=${W}:${H},trim=duration=${n3(len)},format=rgba` +
          `${i ? `,fade=t=in:st=0:d=${F}:alpha=1` : ""},setpts=PTS-STARTPTS+${n3(i ? s.start : 0)}/TB[lk_s${i}]`,
      );
    });
    let cur = "[lk_s0]";
    for (let i = 1; i < sets.length; i++) {
      g.push(`${cur}[lk_s${i}]overlay=0:0:format=auto:eof_action=pass[lk_sx${i}]`);
      cur = `[lk_sx${i}]`;
    }
    // One still per section: moving film grain keeps it alive.
    g.push(`${cur}format=yuv420p,noise=alls=9:allf=t+u[lk_set]`);
    base = "[lk_set]";
  }

  // Around the person: a sticker outline (the matte grown a few pixels) and a soft shadow down and to the right.
  if (person.outline) {
    g.push(`[lk_m2]dilation,dilation,dilation,gblur=sigma=0.7,lut=y='if(gt(val,96),255,0)',split=2[lk_om0][lk_om1]`);
    g.push(`[lk_om0]scale=${W}:${H}:flags=bicubic,fps=${fps}[lk_om]`);
    if (person.shadow) g.push(`[lk_om1]gblur=sigma=4,scale=${W}:${H}:flags=bicubic,fps=${fps}[lk_shm]`);
    else g.push(`[lk_om1]nullsink`);
  } else if (person.shadow) {
    g.push(`[lk_m1]gblur=sigma=5,scale=${W}:${H}:flags=bicubic,fps=${fps}[lk_shm]`);
  }
  if (person.shadow) {
    g.push(`color=c=black:s=${W}x${H}:r=${fps}:d=${n3(D)},format=rgba[lk_blk]`);
    g.push(`[lk_blk][lk_shm]alphamerge,colorchannelmixer=aa=${person.outline ? 0.4 : 0.3}[lk_sh]`);
    g.push(`${base}[lk_sh]overlay=${Math.round((person.outline ? 12 : 16) * u)}:${Math.round((person.outline ? 16 : 24) * u)}:format=auto:eof_action=pass[lk_bsh]`);
    base = "[lk_bsh]";
  }
  if (person.outline) {
    g.push(`color=c=white:s=${W}x${H}:r=${fps}:d=${n3(D)},format=rgba[lk_wht]`);
    g.push(`[lk_wht][lk_om]alphamerge[lk_ol]`);
    g.push(`${base}[lk_ol]overlay=0:0:format=auto:eof_action=pass[lk_bol]`);
    base = "[lk_bol]";
  }

  // Graphics behind the person: section loops inside their section, timed layers for the whole edit.
  const loops = behind.filter((l) => l.kind === "loop");
  behind.forEach((l, i) => {
    let chain: string;
    if (l.kind === "loop") {
      const k = loops.indexOf(l);
      const s = span(l, k, loops.length);
      const fin = k > 0 ? `,fade=t=in:st=0:d=${F}:alpha=1` : l.fadeIn ? `,fade=t=in:st=0:d=${l.fadeIn}:alpha=1` : "";
      const fout = s.end < D - 0.01 ? `,fade=t=out:st=${n3(Math.max(0, s.len - F))}:d=${F}:alpha=1` : "";
      chain = `${l.label}fps=${fps},trim=duration=${n3(s.len)},setpts=PTS-STARTPTS,format=rgba${fin}${fout},setpts=PTS+${n3(s.start)}/TB`;
    } else {
      chain = `${l.label}fps=${fps},trim=duration=${n3(D)},setpts=PTS-STARTPTS,format=rgba`;
    }
    g.push(`${chain}[lk_b${i}]`, `${base}[lk_b${i}]overlay=0:${l.y ?? 0}:format=auto:eof_action=pass[lk_bb${i}]`);
    base = `[lk_bb${i}]`;
  });

  g.push(`${base}[lk_person]overlay=0:0:format=auto:eof_action=pass[lk_comp]`);
  let out = "[lk_comp]";
  front.forEach((l, i) => {
    g.push(`${l.label}fps=${fps},trim=duration=${n3(D)},setpts=PTS-STARTPTS,format=rgba[lk_f${i}]`, `${out}[lk_f${i}]overlay=0:${l.y ?? 0}:format=auto:eof_action=pass[lk_ff${i}]`);
    out = `[lk_ff${i}]`;
  });
  return { graph: g, out };
}
