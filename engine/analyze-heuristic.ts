import { ffmpeg } from "./ffmpeg";
import type { Asset, ClipAnalysis, Segment } from "./types";
import { clamp, mean, median, overlap, round3 } from "./util";

interface FrameStat {
  t: number;
  y: number;
  sat: number;
  dif: number;
}

/**
 * No-API fallback analyzer. Uses FFmpeg frame statistics:
 * - YDIF (frame-to-frame change) for motion and hard scene cuts
 * - SATAVG (colorfulness) and YAVG (brightness) for visual appeal / exposure
 * - silencedetect for "something audible happens here"
 * It can't understand content like the vision model, but it always works and keeps the product usable if the AI is down.
 */
export async function analyzeHeuristic(asset: Asset, proxy: string): Promise<ClipAnalysis> {
  const { stderr } = await ffmpeg([
    "-loglevel",
    "info",
    "-i",
    proxy,
    "-vf",
    "fps=4,scale=160:-2,signalstats,metadata=mode=print",
    ...(asset.hasAudio ? ["-af", "silencedetect=noise=-32dB:d=0.5"] : ["-an"]),
    "-f",
    "null",
    "-",
  ]);

  const frames: FrameStat[] = [];
  let cur: Partial<FrameStat> | null = null;
  const silences: Array<[number, number]> = [];
  let silenceStart: number | null = null;

  for (const line of stderr.split(/\r?\n/)) {
    const pts = line.match(/pts_time:([\d.]+)/);
    if (pts && line.includes("frame:")) {
      if (cur && cur.t !== undefined && cur.y !== undefined) frames.push({ t: cur.t, y: cur.y, sat: cur.sat ?? 0, dif: cur.dif ?? 0 });
      cur = { t: Number(pts[1]) };
      continue;
    }
    const stat = line.match(/lavfi\.signalstats\.(YAVG|SATAVG|YDIF)=([\d.]+)/);
    if (stat && cur) {
      const v = Number(stat[2]);
      if (stat[1] === "YAVG") cur.y = v;
      else if (stat[1] === "SATAVG") cur.sat = v;
      else cur.dif = v;
      continue;
    }
    const ss = line.match(/silence_start: (-?[\d.]+)/);
    if (ss) silenceStart = Math.max(0, Number(ss[1]));
    const se = line.match(/silence_end: ([\d.]+)/);
    if (se && silenceStart !== null) {
      silences.push([silenceStart, Number(se[1])]);
      silenceStart = null;
    }
  }
  if (cur && cur.t !== undefined && cur.y !== undefined) frames.push({ t: cur.t, y: cur.y, sat: cur.sat ?? 0, dif: cur.dif ?? 0 });
  if (silenceStart !== null) silences.push([silenceStart, asset.duration]);

  const duration = asset.duration;
  // Hard cuts: big spikes in frame difference.
  const difs = frames.slice(1).map((f) => f.dif);
  const cutThreshold = Math.max(30, 4 * median(difs));
  const boundaries = [0];
  for (const f of frames.slice(1)) {
    if (f.dif > cutThreshold && f.t - boundaries[boundaries.length - 1]! >= 0.6 && duration - f.t >= 0.6) boundaries.push(f.t);
  }
  boundaries.push(duration);

  const segments: Segment[] = [];
  for (let b = 0; b < boundaries.length - 1; b++) {
    const a0 = boundaries[b]!;
    const a1 = boundaries[b + 1]!;
    const n = Math.max(1, Math.round((a1 - a0) / 2.5));
    const w = (a1 - a0) / n;
    for (let k = 0; k < n; k++) {
      const start = a0 + k * w;
      const end = k === n - 1 ? a1 : start + w;
      if (end - start < 0.4) continue;
      const inWin = frames.filter((f) => f.t >= start && f.t < end);
      const motion = mean(inWin.slice(1).map((f) => f.dif));
      const sat = mean(inWin.map((f) => f.sat));
      const y = inWin.length ? mean(inWin.map((f) => f.y)) : 100;
      const silent = silences.reduce((s, [s0, s1]) => s + overlap(start, end, s0, s1), 0);
      const soundFrac = asset.hasAudio ? clamp(1 - silent / (end - start), 0, 1) : 0;

      const interest = clamp(0.4 * Math.min(1, motion / 10) + 0.35 * Math.min(1, sat / 80) + 0.25 * soundFrac, 0.05, 1);
      let quality = y < 30 ? 0.15 : y < 50 ? 0.5 : y > 235 ? 0.4 : 0.85;
      if (motion > 35) quality *= 0.6;
      // Best moment: the most colorful/active frame in the window.
      const best = inWin.reduce<FrameStat | null>((acc, f) => (!acc || f.sat + 2 * f.dif > acc.sat + 2 * acc.dif ? f : acc), null);

      segments.push({
        id: `${asset.id}s${segments.length + 1}`,
        assetId: asset.id,
        start: round3(start),
        end: round3(end),
        description: `${asset.name} ${start.toFixed(1)}-${end.toFixed(1)}s`,
        tags: [],
        interest: round3(interest),
        quality: round3(quality),
        motion: motion < 4 ? "low" : motion < 12 ? "medium" : "high",
        subjectX: 0.5,
        subjectY: 0.5,
        hasSpeech: soundFrac > 0.75,
        bestMoment: round3(best ? clamp(best.t, start, end) : (start + end) / 2),
      });
    }
  }

  return {
    assetId: asset.id,
    sha256: asset.sha256,
    source: "heuristic",
    summary: asset.name,
    hasSpeech: segments.some((s) => s.hasSpeech),
    segments,
    words: [],
  };
}
