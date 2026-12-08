import { existsSync, readdirSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildAss } from "./captions";
import { cutFxGraph, prepareCutFx, type PreparedCutFx } from "./cutfx";
import { applyIntro, type IntroResult } from "./intro-render";
import { lookGraph, prepareLook, type PreparedLook } from "./look";
import { fileIntoCache, fromCache, jsonIntoCache, keyOf, readCachedJson } from "./render-cache";
import { translateWords } from "./translate";
import { writeSfxTrack } from "./sfx";
import { designSound, PALETTES, speechSpans } from "./sound-design";
import { canvasFor } from "./ass";
import { renderBroll } from "./broll";
import { CAPTION_STYLES } from "./captionStyles";
import { emojiFile } from "./emoji";
import { config } from "./config";
import { expr, ffmpeg, hdrToSdr } from "./ffmpeg";
import { shotDuration, VELOCITY, type Asset, type Broll, type EDL, type Shot, type Word } from "./types";
import { clamp, limiter } from "./util";

const n3 = (v: number) => v.toFixed(3);

/** Where emojis sit: just above the captions (below them when captions are at the top), and how big (output px). */
function emojiPlacement(edl: EDL): { y: number; size: number } {
  const cv = canvasFor(edl);
  const cap = CAPTION_STYLES[edl.captions.style];
  const s = edl.height / cv.h;
  const size = Math.round((Math.min(edl.width, edl.height) * 0.17) / 2) * 2;
  const textH = cap.size * cv.text * (edl.captions.size ?? 1) * 1.25 * s;
  const gap = 22 * s + size / 2;
  const pos = edl.captions.position ?? "bottom";
  if (pos === "top") return { y: Math.round(cv.h * 0.13 * s + textH + gap), size };
  const top = pos === "middle" ? (cv.h / 2) * s - textH / 2 : (cv.h - cap.marginV * cv.margin) * s - textH;
  return { y: Math.round(Math.max(size / 2 + 10, top - gap)), size };
}

/**
 * Video filter chain for one shot, on a frame already cropped/scaled to W x H.
 * Zoom is done with a per-frame `scale` (eval=frame) + `crop`, which is smooth (no zoompan jitter).
 */
/** A speech-driven zoom on the shot's own clock: in at s, out by e, to scale 1+k; a punch snaps in, a push eases in. */
export interface LocalZoom {
  s: number;
  e: number;
  k: number;
  push: boolean;
}

/** Zoom factor over time for the shot's speech-driven zooms (1 outside them): eased in, held, eased out over 0.3 s. */
function zoomExpr(zooms: LocalZoom[]): string | null {
  if (!zooms.length) return null;
  const terms = zooms.map((z) => {
    const rise = z.push ? Math.max(0.4, z.e - z.s - 0.35) : 0.12;
    const x = `clip((t-${n3(z.s)})/${n3(rise)},0,1)`;
    const y = `clip((${n3(z.e)}-t)/0.3,0,1)`;
    const ein = z.push ? `(${x}*${x}*(3-2*${x}))` : `(1-pow(1-${x},3))`;
    return `${n3(z.k)}*${ein}*(${y}*${y}*(3-2*${y}))`;
  });
  return `(1+${terms.join("+")})`;
}

/**
 * The velocity ramp as a setpts expression: input time (seconds into the shot's footage) to output time, one straight
 * piece per VELOCITY speed, so the footage races, eases, then plays in slow motion.
 */
export function velocityPts(D: number): string {
  const X = "((PTS-STARTPTS)*TB)";
  let o = 0;
  let i = 0;
  const pieces: Array<{ i: number; o: number; speed: number }> = [];
  for (const p of VELOCITY) {
    pieces.push({ i, o, speed: p.speed });
    o += p.frac * D;
    i += p.frac * D * p.speed;
  }
  // Nested from the last piece back: if(lt(X,i1), piece0, if(lt(X,i2), piece1, piece2)).
  let e = `${n3(pieces[pieces.length - 1]!.o)}+(${X}-${n3(pieces[pieces.length - 1]!.i)})/${n3(pieces[pieces.length - 1]!.speed)}`;
  for (let k = pieces.length - 2; k >= 0; k--) {
    const p = pieces[k]!;
    e = `if(lt(${X},${n3(pieces[k + 1]!.i)}),${n3(p.o)}+(${X}-${n3(p.i)})/${n3(p.speed)},${e})`;
  }
  return `setpts=${expr(`(${e})/TB`)}`;
}

/** Template beat effects for one shot: a shake on every beat, a flash on every bar (times on the shot's clock). */
export interface BeatFx {
  shake?: boolean;
  flashes?: number[];
}

function effectChain(shot: Shot, W: number, H: number, D: number, pulses: number[] = [], amp = 0, zooms: LocalZoom[] = [], fx: BeatFx = {}): string {
  const s = shot.strength;
  let staticZoom = 1;
  let zoom: string | null = null;
  let x = "(in_w-out_w)/2";
  let y = "(in_h-out_h)/2";

  switch (shot.effect) {
    case "zoom_in":
      zoom = `1+${n3(0.06 + 0.12 * s)}*t/${n3(D)}`;
      break;
    case "zoom_out":
      zoom = `1+${n3(0.06 + 0.12 * s)}*(1-t/${n3(D)})`;
      break;
    case "punch_in":
      staticZoom = 1.1 + 0.1 * s;
      break;
    case "shake":
      staticZoom = 1.06 + 0.04 * s;
      x = `(in_w-out_w)/2*(1+0.9*sin(t*41)*exp(-1.8*t))`;
      y = `(in_h-out_h)/2*(1+0.9*cos(t*33)*exp(-1.8*t))`;
      break;
    case "pan_left":
      staticZoom = 1.12 + 0.06 * s;
      x = `(in_w-out_w)*(1-t/${n3(D)})`;
      break;
    case "pan_right":
      staticZoom = 1.12 + 0.06 * s;
      x = `(in_w-out_w)*t/${n3(D)}`;
      break;
    case "none":
      break;
  }

  // Transitions are applied to the start of the incoming shot, so cuts stay exact (no overlap math).
  let trans: string | null = null;
  const post: string[] = [];
  switch (shot.transitionIn) {
    case "zoom":
      trans = "(1+0.35*max(0,1-t/0.3))";
      break;
    case "whip":
      trans = "(1+0.2*max(0,1-t/0.2))";
      x = `${x}+(in_w-out_w)/2*max(0,1-t/0.2)`;
      post.push(`gblur=sigma=28:sigmaV=0.01:enable=${expr("lt(t,0.14)")}`);
      break;
    case "flash":
      post.push("fade=t=in:st=0:d=0.18:color=white");
      break;
    case "dip":
      post.push("fade=t=in:st=0:d=0.35:color=black");
      break;
    case "glitch":
      // Six frames of RGB split and a sideways jolt, then the shot settles.
      trans = "(1+0.08*lt(t,0.16))";
      x = `${x}+(in_w-out_w)/2*0.8*sin(t*157)*lt(t,0.16)`;
      post.push(`rgbashift=rh=-16:bh=16:gv=6:enable=${expr("lt(t,0.16)")}`);
      break;
    case "blur":
      // The shot comes into focus over a quarter of a second while it settles from a slight push.
      trans = "(1+0.06*max(0,1-t/0.24))";
      post.push(`gblur=sigma=22:enable=${expr("lt(t,0.08)")}`, `gblur=sigma=10:enable=${expr("between(t,0.08,0.16)")}`, `gblur=sigma=4:enable=${expr("between(t,0.16,0.24)")}`);
      break;
    case "leak":
      // A warm light-leak flash: the shot rises out of amber light.
      post.push("fade=t=in:st=0:d=0.34:color=#FFB36B");
      break;
    case "cut":
      break;
  }

  // Beat hits: a quick zoom bump that decays in ~0.2 s on every beat inside this shot (music edits only).
  const hits = amp > 0 && pulses.length ? `(1+${n3(amp)}*(${pulses.slice(0, 8).map((b) => `gte(t,${n3(b)})*exp(-16*(t-${n3(b)}))`).join("+")}))` : null;
  if (hits && staticZoom < 1.04) staticZoom = 1.04; // headroom so the bump never shows the frame edge
  // Beat shake: a short, sharp jolt on every beat that dies away in about a fifth of a second.
  if (fx.shake && pulses.length && shot.effect !== "pan_left" && shot.effect !== "pan_right") {
    const jolt = pulses
      .slice(0, 8)
      .map((b) => `gte(t,${n3(b)})*exp(-14*(t-${n3(b)}))`)
      .join("+");
    staticZoom = Math.max(staticZoom, 1.08);
    x = `${x}+(in_w-out_w)/2*0.75*sin(t*71)*(${jolt})`;
    y = `${y}+(in_h-out_h)/2*0.75*cos(t*59)*(${jolt})`;
  }
  // Bar flash: the picture blows out to white on the bar and settles back in about a tenth of a second.
  if (fx.flashes?.length) {
    const blow = fx.flashes
      .slice(0, 4)
      .map((b) => `gte(t,${n3(b)})*exp(-26*(t-${n3(b)}))`)
      .join("+");
    post.push(`eq=brightness=${expr(`0.42*(${blow})`)}:contrast=${expr(`1+0.25*(${blow})`)}:eval=frame`);
  }
  // Speech zooms push towards the face (a little above the middle), not the centre of the frame.
  const speech = zoomExpr(zooms);
  if (speech && shot.effect !== "shake" && shot.effect !== "pan_left" && shot.effect !== "pan_right") y = `(in_h-out_h)*${n3(Math.min(0.55, Math.max(0.3, shot.cy)))}`;

  const chain: string[] = [];
  const dynamic = zoom !== null || trans !== null || hits !== null || speech !== null || Boolean(fx.shake && pulses.length);
  if (dynamic) {
    const Z = `${n3(staticZoom)}*(${zoom ?? "1"})*${trans ?? "1"}*${hits ?? "1"}*${speech ?? "1"}`;
    chain.push(`scale=w=${expr(`trunc(${W}*${Z}/2)*2`)}:h=${expr(`trunc(${H}*${Z}/2)*2`)}:eval=frame`);
  } else if (staticZoom > 1) {
    chain.push(`scale=${Math.round((W * staticZoom) / 2) * 2}:${Math.round((H * staticZoom) / 2) * 2}`);
  }
  if (dynamic || staticZoom > 1) {
    chain.push(`crop=${W}:${H}:x=${expr(`clip(${x},0,in_w-out_w)`)}:y=${expr(`clip(${y},0,in_h-out_h)`)}`);
  }
  chain.push(...post);
  return chain.length ? "," + chain.join(",") : "";
}

/** Render one shot to a normalized clip: W x H, 30 fps, yuv420p, 48 kHz stereo audio (silence if muted). */
async function renderShot(shot: Shot, asset: Asset, edl: EDL, out: string, pulses: number[] = [], zooms: LocalZoom[] = [], beatFx: BeatFx = {}): Promise<void> {
  const { width: W, height: H, fps } = edl;
  const srcLen = shot.out - shot.in;
  const D = shotDuration(shot);

  // Static crop to 9:16 around the subject, then scale to the output size.
  const r = W / H;
  const sw = asset.width;
  const sh = asset.height;
  let cw: number, ch: number, cx: number, cy: number;
  if (sw / sh > r) {
    ch = sh;
    cw = Math.min(sw, Math.round(sh * r));
    cx = clamp(Math.round(shot.cx * sw - cw / 2), 0, sw - cw);
    cy = 0;
  } else {
    cw = sw;
    ch = Math.min(sh, Math.round(sw / r));
    cx = 0;
    cy = clamp(Math.round(shot.cy * sh - ch / 2), 0, sh - ch);
  }

  // Low-resolution sources (screen recordings, old phones) get a sharper scaler and light sharpening.
  const upscale = W / cw;
  const scaler = upscale > 1.5 ? `scale=${W}:${H}:flags=lanczos,unsharp=5:5:${upscale > 2.2 ? "0.8" : "0.5"}:5:5:0` : `scale=${W}:${H}:flags=bicubic`;
  // Blur fill: the whole shot, fitted inside the frame, over a soft blurred copy that fills the rest. The copy is
  // blurred at a sixth of the size (fast) and scaled back up.
  const blurFill = shot.fit === "blur" && Math.abs(sw / sh - r) / r > 0.15;
  let framing = `crop=${cw}:${ch}:${cx}:${cy},${scaler},setsar=1`;
  if (blurFill) {
    const wide = sw / sh > r;
    const fw = wide ? W : Math.round((H * (sw / sh)) / 2) * 2;
    const fh = wide ? Math.round((W / (sw / sh)) / 2) * 2 : H;
    const bw = Math.round(W / 12) * 2;
    const bh = Math.round(H / 12) * 2;
    framing =
      `split=2[bg][fg];[bg]scale=${bw}:${bh}:force_original_aspect_ratio=increase,crop=${bw}:${bh},boxblur=8:2,scale=${W}:${H}:flags=bicubic,eq=brightness=-0.07:saturation=1.15[bgb];` +
      `[fg]scale=${fw}:${fh}:flags=lanczos[fgs];[bgb][fgs]overlay=${(W - fw) / 2}:${(H - fh) / 2},setsar=1`;
  }
  const steady = shot.stabilize ? `,deshake=rx=32:ry=32:edge=mirror,scale=${Math.round((W * 1.05) / 2) * 2}:${Math.round((H * 1.05) / 2) * 2},crop=${W}:${H}` : "";
  // Character intro: every frame from the freeze on comes `hold` seconds later, and the fps filter fills the gap with
  // the frame it froze on (applyIntro then draws the cut-out over it). The footage plays on from where it froze.
  const intro = shot.intro && shot.intro.at + shot.intro.hold < D ? shot.intro : null;
  const freeze = intro ? `,setpts=${expr(`if(gte(T,${n3(intro.at)}),PTS+${n3(intro.hold)}/TB,PTS)`)}` : "";
  const v =
    `[0:v]${hdrToSdr(asset.hdr)}${shot.velocity ? velocityPts(D) : `setpts=(PTS-STARTPTS)/${n3(shot.speed)}`}${freeze},fps=${fps},` +
    framing +
    steady +
    effectChain(shot, W, H, D, pulses, edl.beatPulse ?? 0, zooms, beatFx) +
    // setsar=1 again: per-frame scaling rounds sizes and would otherwise leave non-square pixels.
    `,setsar=1,format=yuv420p,tpad=stop_mode=clone:stop_duration=1[v]`;

  // The shot's own sound pauses with the picture: silence for the hold, then it carries on.
  const gap = intro
    ? `asplit=2[ga][gb];[ga]atrim=end=${n3(intro.at)},afade=t=out:st=${n3(Math.max(0, intro.at - 0.03))}:d=0.03[ga1];` +
      `[gb]atrim=start=${n3(intro.at)},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.03,adelay=${Math.round(intro.hold * 1000)}:all=1[gb1];[ga1][gb1]concat=n=2:v=0:a=1,`
    : "";
  const a =
    shot.keepAudio && asset.hasAudio
      ? `[0:a]asetpts=PTS-STARTPTS,${shot.speed !== 1 ? `atempo=${n3(shot.speed)},` : ""}aresample=48000,aformat=channel_layouts=stereo,${gap}` +
        `afade=t=in:st=0:d=0.03,afade=t=out:st=${n3(Math.max(0, D - 0.04))}:d=0.04,apad,atrim=end=${n3(D)}[a]`
      : `anullsrc=r=48000:cl=stereo,atrim=end=${n3(D)}[a]`;

  await ffmpeg([
    "-ss",
    n3(shot.in),
    "-t",
    n3(srcLen + 0.1),
    "-i",
    asset.path,
    "-filter_complex",
    `${v};${a}`,
    "-map",
    "[v]",
    "-map",
    "[a]",
    "-c:v",
    "libx264",
    "-preset",
    "ultrafast",
    "-crf",
    "17",
    "-g",
    "30",
    "-c:a",
    "aac",
    "-b:a",
    "192k",
    "-ar",
    "48000",
    "-ac",
    "2",
    "-t",
    n3(D),
    out,
  ]);
}

export interface RenderResult {
  output: string;
  duration: number;
  /** Milliseconds per stage: shots (with B-roll), intro, look, cutfx, sfx, final. */
  timings: Record<string, number>;
}

/** Bump when renderShot or applyIntro would draw the same shot differently: cached work made before is then remade. */
const RENDER_VERSION = 1;

export interface RenderOptions {
  /** The project's render cache (engine/render-cache.ts). Unset: the job's own folder, so nothing is reused. */
  cache?: string;
}

/** Render an EDL: every shot in parallel, then one final pass for concat + captions + music mix. */
export async function renderEdl(
  edl: EDL,
  assets: Asset[],
  words: Word[],
  jobDir: string,
  output: string,
  onProgress?: (done: number, total: number) => void,
  opts: RenderOptions = {},
): Promise<RenderResult> {
  const dir = path.join(jobDir, "render");
  const cacheDir = opts.cache ?? dir;
  const timings: Record<string, number> = {};
  const stage = async <T>(name: string, fn: () => Promise<T>): Promise<T> => {
    const t0 = performance.now();
    try {
      return await fn();
    } finally {
      timings[name] = Math.round(performance.now() - t0);
    }
  };
  await mkdir(dir, { recursive: true });
  await mkdir(path.dirname(path.resolve(output)), { recursive: true });
  const byId = new Map(assets.map((a) => [a.id, a]));
  const run = limiter(config.concurrency);
  let done = 0;

  // Where each shot starts on the output timeline, so beats can be placed inside it.
  const starts: number[] = [];
  edl.shots.reduce((t, s) => (starts.push(t), t + shotDuration(s)), 0);
  // A Character intro's hold is drawn over by applyIntro: no beat jolts or flashes on the frame it freezes on.
  const held = (i: number, local: number) => {
    const h = edl.shots[i]!.intro;
    return Boolean(h && local > h.at - 0.08 && local < h.at + h.hold + 0.04);
  };
  const beatsIn = (i: number) => {
    const a = starts[i]!;
    const b = a + shotDuration(edl.shots[i]!);
    return (edl.beats ?? [])
      .filter((x) => x > a + 0.06 && x < b - 0.06)
      .map((x) => x - a)
      .filter((x) => !held(i, x));
  };
  // Every fourth beat: the bars of the music (its grid starts on a downbeat).
  const barsIn = (i: number) => {
    const a = starts[i]!;
    const b = a + shotDuration(edl.shots[i]!);
    return (edl.beats ?? [])
      .filter((x, k) => k % 4 === 0 && x > a + 0.04 && x < b - 0.08)
      .map((x) => x - a)
      .filter((x) => !held(i, x));
  };
  const zoomsIn = (i: number): LocalZoom[] => {
    const a = starts[i]!;
    const b = a + shotDuration(edl.shots[i]!);
    return (edl.zooms ?? []).filter((z) => z.start < b - 0.1 && z.end > a + 0.1).map((z) => ({ s: z.start - a, e: Math.min(z.end, b) - a, k: z.scale - 1, push: z.style === "push" }));
  };

  // B-roll cutaways are prepared alongside the shots (footage that went missing from the cache is skipped).
  const brolls = (edl.broll ?? []).filter((b) => b.file && existsSync(b.file) && b.end - b.start >= 0.5 && b.start < edl.duration - 0.3);
  const total = edl.shots.length + brolls.length + 1;
  const shotsStart = performance.now();
  // Rendered shots and B-roll are kept in the project's render cache, named by what they're made from: a change that
  // keeps the cut (captions, music, text) renders no shot again, and a trim only the shots it touched.
  const caching = Boolean(opts.cache);
  let reused = 0;
  const brollJobs = brolls.map((b, i) =>
    run(async () => {
      const name = `broll-${keyOf({ v: RENDER_VERSION, file: b.file, d: Math.round((b.end - b.start) * 1000), layout: b.layout, out: [edl.width, edl.height, edl.fps] })}.mp4`;
      try {
        const hit = caching ? await fromCache(cacheDir, [name]) : null;
        let file = hit?.[0];
        if (file) reused++;
        else {
          file = path.join(dir, `broll_${String(i).padStart(2, "0")}.mp4`);
          await renderBroll(b, edl.width, edl.height, edl.fps, file);
          if (caching) file = await fileIntoCache(cacheDir, name, file);
        }
        onProgress?.(++done, total);
        return { b, file };
      } catch (e) {
        console.warn(`[broll] "${b.query}" left out: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
        return null;
      }
    }),
  );
  // What each shot's render depends on: the same inputs give the same frames, so its key names cached work made from it.
  const inputs = edl.shots.map((shot, i) => {
    const asset = byId.get(shot.assetId)!;
    const pulses = beatsIn(i);
    const zooms = zoomsIn(i);
    const beatFx: BeatFx = { shake: edl.fx?.shake, flashes: edl.fx?.flash ? barsIn(i) : undefined };
    const key = keyOf({ v: RENDER_VERSION, clip: asset.sha256, hdr: asset.hdr, audio: asset.hasAudio, size: [asset.width, asset.height], shot, out: [edl.width, edl.height, edl.fps], pulse: edl.beatPulse ?? 0, pulses, zooms, beatFx });
    return { asset, pulses, zooms, beatFx, key };
  });
  // The whole cut: the person's matte is made from these frames (Depth word, outline, trail).
  const cut = keyOf(inputs.map((x) => x.key));
  // A cached shot's JSON: the Character intro's result when the shot carries it (its file has the cut-out drawn in).
  interface ShotMeta {
    intro?: Pick<IntroResult, "box" | "model">;
  }
  const kept: Array<ShotMeta | undefined> = [];
  const fresh: boolean[] = [];
  const segFiles = await Promise.all(
    edl.shots.map((shot, i) =>
      run(async () => {
        const { asset, pulses, zooms, beatFx, key } = inputs[i]!;
        const hit = caching ? await fromCache(cacheDir, [`shot-${key}.json`, `shot-${key}.mp4`]) : null;
        const meta = hit ? await readCachedJson<ShotMeta>(hit[0]!) : null;
        if (hit && meta) {
          kept[i] = meta;
          reused++;
          onProgress?.(++done, total);
          return hit[1]!;
        }
        const file = path.join(dir, `seg_${String(i).padStart(3, "0")}.mp4`);
        await renderShot(shot, asset, edl, file, pulses, zooms, beatFx);
        fresh[i] = true;
        onProgress?.(++done, total);
        return file;
      }),
    ),
  );
  const cutaways = (await Promise.all(brollJobs)).filter((x): x is { b: Broll; file: string } => Boolean(x));
  timings.shots = Math.round(performance.now() - shotsStart);
  if (caching) console.log(`[render] ${reused} of ${edl.shots.length + brolls.length} shots and cutaways from the cache`);

  // Character intro (engine/intro.ts): drawn over its shot once every shot is rendered, when the machine has the most
  // memory free for the subject model. Never fatal: without it the shot keeps a plain freeze.
  let intro: IntroResult | null = null;
  const introAt = edl.shots.findIndex((s) => s.intro && s.intro.at + s.intro.hold < shotDuration(s));
  const keptIntro = introAt >= 0 ? kept[introAt]?.intro : undefined;
  if (keptIntro) intro = { ...keptIntro, ms: 0 };
  else if (introAt >= 0) {
    try {
      intro = await stage("intro", () => applyIntro(segFiles[introAt]!, edl.shots[introAt]!.intro!, edl, (m) => console.warn(`[intro] ${m}`)));
      console.log(`[intro] ${intro.model ? `${intro.model} cut-out` : "no subject found, held without a cut-out"} in ${(intro.ms / 1000).toFixed(1)}s`);
    } catch (e) {
      console.warn(`[intro] left as a plain freeze: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    }
  }
  // Fresh shots join the cache; the intro's only once its cut-out was drawn (a failure may not happen next time).
  if (caching) {
    await Promise.all(
      segFiles.map(async (f, i) => {
        if (!fresh[i] || (i === introAt && !intro)) return;
        const { key } = inputs[i]!;
        segFiles[i] = await fileIntoCache(cacheDir, `shot-${key}.mp4`, f);
        await jsonIntoCache(cacheDir, `shot-${key}.json`, i === introAt && intro ? { intro: { box: intro.box, model: intro.model } } : {});
      }),
    );
  }

  // Depth word (engine/design.ts): the person's matte and the layer of giant words. Never fatal: without them the edit
  // renders with the classic graphics.
  let look: PreparedLook | null = null;
  if (edl.design) {
    try {
      look = await stage("look", () => prepareLook(edl, segFiles, dir, { dir: cacheDir, cut }));
      console.log(`[look] ${edl.design}: ${Object.entries(look.timings).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)}s`).join(" · ")} · ${look.captured} frames drawn`);
    } catch (e) {
      console.warn(`[look] ${edl.design} left off: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    }
  }
  // Beat outline and Clone trail (engine/cutfx.ts): the person's matte, cut where they show. Never fatal either.
  let cutfx: PreparedCutFx | null = null;
  if (edl.fx?.outline || edl.fx?.clones) {
    try {
      cutfx = await stage("cutfx", () => prepareCutFx(edl, segFiles, dir, { dir: cacheDir, cut }));
      const what = [cutfx.outline && `outline on ${cutfx.outline.length} beats`, cutfx.clones && `trail ${cutfx.clones.length}x`].filter(Boolean).join(", ");
      const took = Object.entries(cutfx.timings).map(([k, v]) => `${k} ${(v / 1000).toFixed(1)}s`).join(" · ");
      console.log(`[cutfx] ${what}, ${cutfx.clean}/${cutfx.judged} shots clear enough${took ? `: ${took}` : ""}`);
    } catch (e) {
      console.warn(`[cutfx] left off: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    }
  }
  // Graphics the look drew itself stay out of the caption layer.
  const assEdl = look ? { ...edl, graphics: (edl.graphics ?? []).filter((g) => !look!.handled.has(g.type)) } : edl;
  // Captions in another language: the same timing, translated words (engine/translate.ts). Speech spans and sounds
  // still follow the words as spoken.
  const captionWords = edl.captions.enabled && edl.captions.language ? await translateWords(words, edl.captions.language, (m) => console.warn(`[captions] ${m}`)) : words;
  await writeFile(path.join(dir, "overlay.ass"), buildAss(assEdl, captionWords, { introBox: intro?.box ?? null }), "utf8");

  const n = segFiles.length;
  const T = edl.duration;
  // Sound design: an effect for each thing that happens on screen (cuts, zooms, B-roll, text, emojis, numbers) and
  // for the odd word worth underlining. A designed look brings a sound for every beat it draws.
  let hasSfx = false;
  const sfxStart = performance.now();
  if (edl.sfx !== false) {
    const events = designSound({ edl, lookEvents: look?.sfx });
    const vibe = edl.vibe ?? (edl.talking ? "talking" : "hype");
    const mixed = await writeSfxTrack(events, T, path.join(dir, "sfx.wav"), {
      seed: Math.round(T * 1000) + edl.shots.length,
      speech: speechSpans(words),
      // Music-driven edits have no voice to sit under: effects come up to meet the music.
      busDb: PALETTES[vibe].bus + (edl.music && !edl.talking ? 2 : 0),
    });
    hasSfx = mixed.written;
    edl.sfxLog = mixed.placed;
    console.log(`[sfx] ${mixed.placed.length} effects`);
  }
  timings.sfx = Math.round(performance.now() - sfxStart);
  const args: string[] = [];
  // Shots and cutaways may sit in the project's render cache, outside this folder.
  for (const f of segFiles) args.push("-i", path.relative(dir, f));
  if (edl.music) args.push("-stream_loop", "-1", "-ss", n3(edl.music.start), "-i", edl.music.file);
  const sfxIndex = n + (edl.music ? 1 : 0);
  if (hasSfx) args.push("-i", "sfx.wav");
  let nextInput = sfxIndex + (hasSfx ? 1 : 0);
  const lookInputs = look
    ? {
        // The matte may sit in the project's render cache, outside this folder.
        matte: (args.push("-i", path.relative(dir, look.matte)), `[${nextInput++}:v]`),
        layer: (args.push("-i", path.basename(look.layer)), `[${nextInput++}:v]`),
      }
    : null;
  const cutfxMatte = cutfx ? (args.push("-i", path.relative(dir, cutfx.matte)), `[${nextInput++}:v]`) : null;
  const brollInputs = cutaways.map((c) => (args.push("-i", path.relative(dir, c.file)), { ...c, label: `[${nextInput++}:v]` }));
  // Emojis: each image looped for as long as it shows (absolute paths: the pass runs inside the render folder).
  const pops = (edl.emojis ?? []).filter((e) => e.end - e.start >= 0.3 && e.start < edl.duration && existsSync(emojiFile(e.emoji)));
  const popInputs = pops.map((e) => (args.push("-loop", "1", "-framerate", String(edl.fps), "-t", n3(e.end - e.start), "-i", emojiFile(e.emoji)), { ...e, label: `[${nextInput++}:v]` }));

  const fontsDir = config.fontsDir;
  const hasFonts = existsSync(fontsDir) && readdirSync(fontsDir).some((f) => /\.(ttf|otf)$/i.test(f));
  const fontsOpt = hasFonts ? `:fontsdir=${path.relative(dir, fontsDir).replace(/\\/g, "/")}` : "";

  const graph: string[] = [];
  graph.push(`${segFiles.map((_, i) => `[${i}:v][${i}:a]`).join("")}concat=n=${n}:v=1:a=1[cv0][ca]`);
  // B-roll cutaways over the speaker (graded with everything else, captions still on top).
  let cv = "[cv0]";
  brollInputs.forEach((c, i) => {
    // A card sits centred near the top (the speaker stays visible below it); full cutaways cover the frame.
    const card = c.b.layout === "card";
    const x = card ? Math.round((edl.width - Math.round((edl.width * 0.86) / 2) * 2) / 2) : 0;
    const y = card ? Math.round(edl.height * 0.08) : 0;
    graph.push(`${c.label}setpts=PTS-STARTPTS+${n3(c.b.start)}/TB[brl${i}]`, `${cv}[brl${i}]overlay=${x}:${y}:eof_action=pass[cvb${i}]`);
    cv = `[cvb${i}]`;
  });
  // Cinema bars (a template effect): black bands top and bottom, drawn with the grade so text still sits on top.
  const bars = edl.fx?.letterbox ? "drawbox=x=0:y=0:w=iw:h=ih*0.085:color=black:t=fill,drawbox=x=0:y=ih*0.915:w=iw:h=ih*0.09:color=black:t=fill" : "";
  // Colour grade first, then the look's layers around the person, then the outline and the trail (after the grade, so
  // the neon stays pure), then text and graphics on top (so captions stay pure white).
  if ((look && lookInputs) || (cutfx && cutfxMatte)) {
    graph.push(`${cv}${[edl.grade, bars].filter(Boolean).join(",") || "null"}[graded]`);
    let vv = "[graded]";
    if (look && lookInputs) {
      const lk = lookGraph({ video: vv, matte: lookInputs.matte, layer: lookInputs.layer, width: edl.width, height: edl.height, fps: edl.fps, duration: edl.duration });
      graph.push(...lk.graph);
      vv = lk.out;
    }
    if (cutfx && cutfxMatte) {
      const cf = cutFxGraph({ video: vv, matte: cutfxMatte, width: edl.width, height: edl.height, fps: edl.fps, duration: edl.duration, neon: edl.fx?.neon ?? "#FFFFFF", fx: cutfx });
      graph.push(...cf.graph);
      vv = cf.out;
    }
    graph.push(`${vv}ass=overlay.ass${fontsOpt}[vass]`);
  } else {
    graph.push(`${cv}${[edl.grade, bars].filter(Boolean).map((f) => `${f},`).join("")}ass=overlay.ass${fontsOpt}[vass]`);
  }
  // Emojis spring up above the captions (overshoot, settle, a gentle float, shrink away).
  let vo = "[vass]";
  if (popInputs.length) {
    const place = emojiPlacement(edl);
    popInputs.forEach((e, i) => {
      const d = e.end - e.start;
      const P = `if(lt(t,0.1),0.3+9.5*t,if(lt(t,0.22),1.25-2.08*(t-0.1),if(gt(t,${n3(d - 0.12)}),max(0.15,1-(t-${n3(d - 0.12)})*7),1+0.025*sin(8.2*(t-0.22)))))`;
      const S = expr(`max(2,trunc(${place.size}*(${P})/2)*2)`);
      graph.push(
        `${e.label}format=rgba,scale=w=${S}:h=${S}:eval=frame,setpts=PTS-STARTPTS+${n3(e.start)}/TB[emj${i}]`,
        `${vo}[emj${i}]overlay=x=${expr("(W-w)/2")}:y=${expr(`${place.y}-h/2`)}:eval=frame:eof_action=pass:format=auto[vem${i}]`,
      );
      vo = `[vem${i}]`;
    });
  }
  graph.push(`${vo}null[vout]`);
  // Talking videos: clean the voice like a podcast editor would (rumble out, light denoise, even level, a touch of
  // presence), then bring it to -16 LUFS so music and effects always sit at the same distance under it.
  const voice = edl.talking
    ? "highpass=f=80,afftdn=nf=-25,acompressor=threshold=-20dB:ratio=3:attack=5:release=120:makeup=2,equalizer=f=3200:t=q:w=1.2:g=2,deesser=i=0.3,loudnorm=I=-16:TP=-3:LRA=9,aresample=48000,"
    : "";
  graph.push(`[ca]${voice}volume=${n3(edl.originalAudioVolume)}[base]`);
  if (edl.music) {
    const m = edl.music;
    graph.push(
      `[${n}:a]atrim=end=${n3(T)},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,` +
        `volume=${n3(m.volume)},afade=t=out:st=${n3(Math.max(0, T - 1.5))}:d=1.5[m]`,
    );
    if (m.duck) {
      graph.push(`[base]asplit=2[b1][b2]`);
      graph.push(`[m][b2]sidechaincompress=threshold=0.04:ratio=6:attack=15:release=350[md]`);
      graph.push(`[b1][md]amix=inputs=2:duration=first:normalize=0[mixed]`);
    } else {
      graph.push(`[base][m]amix=inputs=2:duration=first:normalize=0[mixed]`);
    }
  } else {
    graph.push(`[base]anull[mixed]`);
  }
  // Every export lands at the loudness social apps play at (-14 LUFS, peaks under -2 dBTP, room for the AAC encoder), so nothing is quiet or clipped.
  // The last limiter is a safety net: one-pass loudnorm can overshoot its peak target on sharp sounds (sound effects),
  // and the AAC encoder adds a little more. It runs at 4x the sample rate (loudnorm already works at 192 kHz), so it
  // also catches the peaks that form between samples, and holds them under -2 dBFS before the step down to 48 kHz.
  const master = "alimiter=limit=0.95,loudnorm=I=-14:TP=-2:LRA=11,aresample=192000,alimiter=limit=0.79:attack=1:release=50:level=disabled,aresample=48000";
  if (hasSfx) graph.push(`[mixed][${sfxIndex}:a]amix=inputs=2:duration=first:normalize=0,${master}[aout]`);
  else graph.push(`[mixed]${master}[aout]`);

  const finalStart = performance.now();
  await ffmpeg(
    [
      ...args,
      "-filter_complex",
      graph.join(";"),
      "-map",
      "[vout]",
      "-map",
      "[aout]",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "21",
      "-pix_fmt",
      "yuv420p",
      "-r",
      String(edl.fps),
      "-c:a",
      "aac",
      "-b:a",
      "160k",
      "-movflags",
      "+faststart",
      "-t",
      n3(T),
      path.resolve(output),
    ],
    { cwd: dir },
  );
  timings.final = Math.round(performance.now() - finalStart);
  onProgress?.(edl.shots.length + 1, edl.shots.length + 1);
  return { output: path.resolve(output), duration: T, timings };
}
