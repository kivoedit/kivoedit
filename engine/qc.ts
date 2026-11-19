import { open } from "node:fs/promises";
import { config } from "./config";
import { ffmpeg, runCommand } from "./ffmpeg";
import { platformsFor } from "./platforms";
import { round3 } from "./util";

/**
 * Export quality control: looks at the finished file the way a careful editor would before posting it.
 * One FFmpeg pass measures black frames, frozen frames, loudness, true peak and silence; ffprobe confirms the
 * streams, size, frame rate and length. It only reads the file and never changes it, and a problem here never
 * fails the edit: the report travels with the version so the app and AI agents can show it.
 */
export type QcStatus = "pass" | "warn" | "fail";

export interface QcCheck {
  id: string;
  label: string;
  status: QcStatus;
  detail: string;
}

export interface QcReport {
  /** Worst result across the checks. */
  status: QcStatus;
  checkedAt: string;
  measured: {
    width: number;
    height: number;
    fps: number;
    duration: number;
    videoCodec: string;
    pixelFormat: string;
    audioCodec: string | null;
    /** Integrated loudness (LUFS) and true peak (dBFS); null when there is no audio. */
    lufs: number | null;
    truePeak: number | null;
  };
  /** Platforms this file can be posted to as-is. */
  fits: string[];
  checks: QcCheck[];
}

export interface QcExpect {
  width: number;
  height: number;
  fps: number;
  duration: number;
  /** Loudness the render aims for (LUFS). */
  lufs?: number;
}

interface Span {
  start: number;
  end: number;
}

interface Stream {
  codec_type?: string;
  codec_name?: string;
  pix_fmt?: string;
  width?: number;
  height?: number;
  avg_frame_rate?: string;
  r_frame_rate?: string;
  sample_rate?: string;
  channels?: number;
  disposition?: { attached_pic?: number };
}

const rate = (r?: string) => {
  const [n, d] = (r ?? "").split("/").map(Number);
  return n && d ? n / d : 0;
};
const total = (spans: Span[]) => spans.reduce((s, x) => s + Math.max(0, x.end - x.start), 0);
const longest = (spans: Span[]) => spans.reduce((m, x) => Math.max(m, x.end - x.start), 0);
const secs = (v: number) => `${v.toFixed(1)}s`;
const WORST: Record<QcStatus, number> = { pass: 0, warn: 1, fail: 2 };

/** Collects "start … end" pairs from filter logs; a span still open at the end runs to the end of the file. */
function spans(log: string, startRe: RegExp, endRe: RegExp, duration: number): Span[] {
  const out: Span[] = [];
  let open: number | null = null;
  for (const line of log.split(/\r?\n/)) {
    const s = line.match(startRe);
    if (s) open = Number(s[1]);
    const e = line.match(endRe);
    if (e && open !== null) {
      out.push({ start: open, end: Number(e[1]) });
      open = null;
    }
  }
  if (open !== null && duration > open) out.push({ start: open, end: duration });
  return out.filter((x) => Number.isFinite(x.start) && Number.isFinite(x.end));
}

/** Is the index (moov) at the front of the file, so playback can start before the download ends? */
async function hasFastStart(file: string): Promise<boolean | null> {
  const fh = await open(file, "r").catch(() => null);
  if (!fh) return null;
  try {
    const head = Buffer.alloc(16);
    let pos = 0;
    for (let i = 0; i < 16; i++) {
      const { bytesRead } = await fh.read(head, 0, 16, pos);
      if (bytesRead < 8) return null;
      let size = head.readUInt32BE(0);
      const type = head.toString("latin1", 4, 8);
      if (type === "moov") return true;
      if (type === "mdat") return false;
      if (size === 1) size = Number(head.readBigUInt64BE(8));
      if (size < 8) return null;
      pos += size;
    }
    return null;
  } finally {
    await fh.close();
  }
}

export async function inspectRender(file: string, expect: QcExpect): Promise<QcReport> {
  const { stdout } = await runCommand(config.ffprobe, ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file], { timeoutMs: 60_000 });
  const data = JSON.parse(stdout) as { streams?: Stream[]; format?: { duration?: string } };
  const v = (data.streams ?? []).find((s) => s.codec_type === "video" && s.disposition?.attached_pic !== 1);
  const a = (data.streams ?? []).find((s) => s.codec_type === "audio");
  if (!v?.width || !v.height) throw new Error("No video stream in the rendered file");
  const duration = Number(data.format?.duration ?? 0) || 0;
  const fps = rate(v.avg_frame_rate) || rate(v.r_frame_rate);

  // One decode for everything. The picture is checked small and at 10 fps: black and frozen frames don't need more.
  const graph = ["[0:v]fps=10,scale=320:-2,blackdetect=d=0.5:pic_th=0.98:pix_th=0.10,freezedetect=n=-50dB:d=1.5[v]"];
  if (a) graph.push("[0:a]ebur128=peak=true:framelog=verbose,silencedetect=noise=-50dB:d=1[a]");
  const { stderr } = await ffmpeg(["-loglevel", "info", "-i", file, "-filter_complex", graph.join(";"), "-map", "[v]", ...(a ? ["-map", "[a]"] : []), "-f", "null", "-"], { timeoutMs: 5 * 60_000 });

  const black = spans(stderr, /black_start:([\d.]+)/, /black_end:([\d.]+)/, duration);
  const frozen = spans(stderr, /freeze_start: ([\d.]+)/, /freeze_end: ([\d.]+)/, duration);
  const silent = spans(stderr, /silence_start: (-?[\d.]+)/, /silence_end: ([\d.]+)/, duration);
  // The summary is printed last; take the final values.
  const lufsAll = [...stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)];
  const peakAll = [...stderr.matchAll(/Peak:\s+(-?[\d.]+) dBFS/g)];
  const lufs = a && lufsAll.length ? Number(lufsAll.at(-1)![1]) : null;
  const truePeak = a && peakAll.length ? Number(peakAll.at(-1)![1]) : null;

  const checks: QcCheck[] = [];
  const add = (id: string, label: string, status: QcStatus, detail: string) => checks.push({ id, label, status, detail });

  // Streams: what every phone and platform plays without re-encoding trouble.
  const plays = v.codec_name === "h264" && v.pix_fmt === "yuv420p";
  add("video_stream", "Video format", plays ? "pass" : "warn", plays ? "H.264, plays everywhere" : `${v.codec_name ?? "unknown"} / ${v.pix_fmt ?? "unknown"} may not play on every device`);
  add("audio_stream", "Audio track", a ? "pass" : "fail", a ? `${(a.codec_name ?? "audio").toUpperCase()}, ${a.sample_rate ? Math.round(Number(a.sample_rate) / 1000) : "?"} kHz` : "The file has no audio track");

  const sizeOk = v.width === expect.width && v.height === expect.height;
  add("resolution", "Size", sizeOk ? "pass" : "fail", sizeOk ? `${v.width}×${v.height}` : `${v.width}×${v.height}, expected ${expect.width}×${expect.height}`);

  const fpsOk = Math.abs(fps - expect.fps) < 0.05;
  add("frame_rate", "Frame rate", fpsOk ? "pass" : "warn", fpsOk ? `${Math.round(fps * 100) / 100} fps` : `${fps.toFixed(2)} fps, expected ${expect.fps}`);

  const drift = Math.abs(duration - expect.duration);
  add("duration", "Length", drift <= 0.3 ? "pass" : drift <= 1 ? "warn" : "fail", drift <= 0.3 ? secs(duration) : `${secs(duration)}, the edit is ${secs(expect.duration)}`);

  // Picture.
  const blackShare = duration ? total(black) / duration : 0;
  const opensBlack = black.some((b) => b.start <= 0.05);
  if (blackShare >= 0.9) add("black_frames", "Black frames", "fail", "The picture is black almost the whole way through");
  else if (opensBlack) add("black_frames", "Black frames", "warn", "Opens on a black frame, which apps use as the cover");
  else if (longest(black) >= 1) add("black_frames", "Black frames", "warn", `${secs(longest(black))} of black in the middle`);
  else add("black_frames", "Black frames", "pass", "None");

  const hold = longest(frozen);
  add("frozen_frames", "Frozen frames", hold >= 3 ? "warn" : "pass", hold >= 3 ? `The picture holds still for ${secs(hold)}` : "None");

  // Sound.
  if (a) {
    const target = expect.lufs ?? -14;
    const silentShare = duration ? total(silent) / duration : 0;
    const quiet = silentShare >= 0.97 || (lufs !== null && lufs <= -60);
    add("audible", "Sound", quiet ? "warn" : "pass", quiet ? "Nothing audible in the whole video" : "Audible throughout");
    if (!quiet && lufs !== null) {
      const off = Math.abs(lufs - target);
      add("loudness", "Loudness", off <= 2 ? "pass" : "warn", off <= 2 ? `${lufs.toFixed(1)} LUFS` : `${lufs.toFixed(1)} LUFS, apps play at about ${target}`);
    }
    if (!quiet && truePeak !== null) add("true_peak", "Peaks", truePeak <= -0.5 ? "pass" : "warn", truePeak <= -0.5 ? `${truePeak.toFixed(1)} dBFS, no clipping` : `${truePeak.toFixed(1)} dBFS, may clip after upload`);
    const tail = silent.find((s) => s.end >= duration - 0.1);
    const tailLen = tail ? tail.end - tail.start : 0;
    if (!quiet) add("dead_tail", "Ending", tailLen > 2 ? "warn" : "pass", tailLen > 2 ? `The last ${secs(tailLen)} are silent` : "Sound runs to the end");
  }

  const fast = await hasFastStart(file);
  if (fast !== null) add("fast_start", "Streaming", fast ? "pass" : "warn", fast ? "Starts playing while it loads" : "Has to download fully before it plays");

  const status = checks.reduce<QcStatus>((w, c) => (WORST[c.status] > WORST[w] ? c.status : w), "pass");
  return {
    status,
    checkedAt: new Date().toISOString(),
    measured: {
      width: v.width,
      height: v.height,
      fps: round3(fps),
      duration: round3(duration),
      videoCodec: v.codec_name ?? "unknown",
      pixelFormat: v.pix_fmt ?? "unknown",
      audioCodec: a?.codec_name ?? null,
      lufs,
      truePeak,
    },
    fits: platformsFor(v.width, v.height, duration).map((p) => p.name),
    checks,
  };
}

/** One line for logs and chat: what was checked and anything worth a look. */
export function qcSummary(r: QcReport): string {
  const m = r.measured;
  const base = `${m.width}×${m.height}, ${Math.round(m.fps)} fps${m.lufs !== null && m.lufs > -60 ? `, ${m.lufs.toFixed(1)} LUFS` : ""}`;
  const issues = r.checks.filter((c) => c.status !== "pass").map((c) => `${c.label.toLowerCase()}: ${c.detail}`);
  return issues.length ? `Quality check (${base}) found ${issues.length === 1 ? "one thing" : `${issues.length} things`} to look at: ${issues.join("; ")}.` : `Quality check passed: ${base}, no black or frozen frames.`;
}

/** A sentence for the chat when something needs a look; null when the file is clean. */
export function qcNote(r: QcReport | undefined): string | null {
  if (!r || r.status === "pass") return null;
  const issues = r.checks.filter((c) => c.status !== "pass").map((c) => `${c.label}: ${c.detail}`);
  return `Quality check: ${issues.join(". ")}.`;
}
