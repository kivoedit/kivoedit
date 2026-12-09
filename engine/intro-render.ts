import { rename, rm } from "node:fs/promises";
import path from "node:path";
import { cutoutFrame, type Cutout, type SubjectBox } from "./cutout";
import { expr, ffmpeg } from "./ffmpeg";
import { zoomCrop } from "./motion";
import type { EDL, Shot } from "./types";

/** Character intro, drawn (engine/intro.ts plans it). */

const n3 = (v: number) => v.toFixed(3);

export interface IntroResult {
  /** Where the subject is (null: no subject found, the hold landed without a cut-out). */
  box: SubjectBox | null;
  model: Cutout["model"] | null;
  ms: number;
}

/**
 * The moment, over the hold of an opening shot already rendered with its frame frozen there: cut the subject out of the
 * frozen frame, build the cut-out over a dark copy of the frame, and lay it over the hold. Replaces `seg` (same codec
 * settings as the other shots, so they still join without a re-encode). With no subject found, the hold still lands:
 * a punch-in, a flash and a jolt on the frozen frame.
 */
export async function applyIntro(seg: string, intro: NonNullable<Shot["intro"]>, edl: Pick<EDL, "width" | "height" | "fps">, log: (m: string) => void = () => undefined): Promise<IntroResult> {
  const dir = path.dirname(seg);
  const base = path.basename(seg, path.extname(seg));
  const frame = path.join(dir, `${base}-intro.png`);
  const mask = path.join(dir, `${base}-intro-mask.png`);
  const out = path.join(dir, `${base}-intro.mp4`);
  const { width: W, height: H, fps } = edl;
  const { at, hold } = intro;
  // The frozen frame (half a frame into the hold).
  await ffmpeg(["-v", "error", "-y", "-ss", n3(at + 0.5 / fps), "-i", seg, "-frames:v", "1", frame]);
  const t0 = performance.now();
  let cut: Cutout | null = null;
  try {
    cut = await cutoutFrame(frame, mask, { width: W, height: H, log });
  } catch (e) {
    log(`cut-out failed: ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
  }
  // A subject that is nearly the whole frame has nothing to stand out from.
  if (cut && cut.area > 0.82) cut = null;
  const u = Math.min(W, H) / 1080;
  const T = n3(hold);
  // Pop: out of the frame to 112%, settles at 107%, drifts to 109% by the end of the hold.
  const pop = `if(lt(t,0.1),1+1.2*t,if(lt(t,0.24),1.12-0.357*(t-0.1),1.07+0.02*(t-0.24)/${n3(Math.max(0.1, hold - 0.24))}))`;
  // A white flash as it freezes, and a jolt that dies away in a third of a second.
  const flash = `eq=brightness=${expr("0.5*exp(-24*t)")}:eval=frame`;
  const jolt =
    `scale=${Math.round((W * 1.03) / 2) * 2}:${Math.round((H * 1.03) / 2) * 2},` +
    `crop=${W}:${H}:x=${expr("(in_w-out_w)/2*(1+0.9*sin(t*83)*exp(-10*t))")}:y=${expr("(in_h-out_h)/2*(1+0.9*cos(t*71)*exp(-10*t))")}`;
  const sized = (z: string) => `scale=w=${expr(`trunc(${W}*(${z})/2)*2`)}:h=${expr(`trunc(${H}*(${z})/2)*2`)}:eval=frame`;
  const bgFile = path.join(dir, `${base}-intro-bg.png`);
  const stickerFile = path.join(dir, `${base}-intro-sticker.png`);
  const graph: string[] = [];
  if (cut) {
    // The still parts, made once: the frame behind (black and white, darker, a little soft) and the sticker (a soft
    // shadow, the white outline: the mask grown by ~14 px with round corners, and the subject with its edge tightened
    // a touch so no rim of the old background shows). The hold only moves them.
    const one = `s=${W}x${H}:r=25:d=0.04`;
    await ffmpeg([
      ...["-v", "error", "-y", "-i", frame, "-i", mask, "-filter_complex"],
      [
        `[1:v]format=gray,split=2[im0][ie0]`,
        `[im0]lut=y='clip((val-16)*1.1,0,255)'[im]`,
        `[ie0]gblur=sigma=${n3(6 * u)},lut=y='clip((val-10)*24,0,255)',gblur=sigma=${n3(1.2 * u)},split=2[ie1][ie2]`,
        `[ie2]gblur=sigma=${n3(18 * u)}[ish]`,
        `color=c=white:${one},format=rgba[iwc]`,
        `[iwc][ie1]alphamerge[iol]`,
        `color=c=black:${one},format=rgba[ibc]`,
        `[ibc][ish]alphamerge,colorchannelmixer=aa=0.7[ishadow]`,
        `[0:v]split=2[if1][if2]`,
        `[if1]format=yuv420p,hue=s=0,eq=brightness=-0.22:contrast=1.12,gblur=sigma=${n3(3 * u)},format=rgb24[ibg]`,
        `[if2]format=rgba[if3]`,
        `[if3][im]alphamerge[isubj]`,
        `color=c=black@0:${one},format=rgba[icv]`,
        `[icv][ishadow]overlay=${Math.round(12 * u)}:${Math.round(20 * u)}:format=auto[ig1]`,
        `[ig1][iol]overlay=0:0:format=auto[ig2]`,
        `[ig2][isubj]overlay=0:0:format=auto,format=rgba[igrp]`,
      ].join(";"),
      ...["-map", "[ibg]", "-frames:v", "1", bgFile, "-map", "[igrp]", "-frames:v", "1", stickerFile],
    ]);
    const b = cut.box;
    // Scaled about the subject's centre; one cut off by the bottom of the frame grows up and out from there.
    const ax = Math.round(((b.x0 + b.x1) / 2) * W);
    const ay = b.y1 > 0.97 ? H : Math.round(((b.y0 + b.y1) / 2) * H);
    graph.push(
      // The frame behind pushes in slowly; the sticker pops.
      `[1:v]format=yuv420p,${zoomCrop(W, H, `1+0.05*t/${T}`)}[ibg]`,
      `[2:v]format=rgba,${sized(pop)}[igs]`,
      `[ibg][igs]overlay=x=${expr(`${ax}-${ax}*w/${W}`)}:y=${expr(`${ay}-${ay}*h/${H}`)}:eval=frame:format=auto[icomp]`,
      `[icomp]format=yuv420p,${flash},${jolt},setsar=1,setpts=PTS-STARTPTS+${n3(at)}/TB[iv]`,
    );
  } else {
    graph.push(`[1:v]format=yuv420p,${zoomCrop(W, H, pop)},vignette=angle=PI/4.5,eq=contrast=1.08:saturation=1.12,${flash},${jolt},setsar=1,setpts=PTS-STARTPTS+${n3(at)}/TB[iv]`);
  }
  graph.push(`[0:v][iv]overlay=0:0:eof_action=pass:enable=${expr(`between(t,${n3(at)},${n3(at + hold)})`)},format=yuv420p[v]`);
  const loop = (file: string) => ["-loop", "1", "-framerate", String(fps), "-t", T, "-i", file];
  try {
    await ffmpeg([
      ...["-v", "error", "-y", "-i", seg],
      ...(cut ? [...loop(bgFile), ...loop(stickerFile)] : loop(frame)),
      ...["-filter_complex", graph.join(";"), "-map", "[v]", "-map", "0:a"],
      // The other shots' settings, so the shots still join without a re-encode.
      ...["-c:v", "libx264", "-preset", "ultrafast", "-crf", "17", "-g", "30", "-c:a", "copy", out],
    ]);
    await rename(out, seg);
  } finally {
    await rm(out, { force: true }).catch(() => undefined);
  }
  return { box: cut?.box ?? null, model: cut?.model ?? null, ms: Math.round(performance.now() - t0) };
}
