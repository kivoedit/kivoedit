import { spawn } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { constants, setPriority, tmpdir } from "node:os";
import path from "node:path";
import { abortReason, jobSignal } from "./abort";
import { config } from "./config";

export class CommandError extends Error {
  constructor(
    message: string,
    public readonly stderr: string,
    public readonly code: number | null,
  ) {
    super(message);
    this.name = "CommandError";
  }
}

export interface RunOptions {
  cwd?: string;
  timeoutMs?: number;
  /** Stops the command (SIGKILL). Defaults to the running job's signal (engine/abort.ts), so a job past its deadline leaves no process behind. */
  signal?: AbortSignal;
  /** Sees the command's output as it comes. */
  onStdout?: (chunk: string) => void;
  /** Run at the lowest priority, so it takes only CPU time nothing else wants (spare-time work, engine/spare-time.ts). */
  lowPriority?: boolean;
  /**
   * For a watchdog: called once the command runs, with what ends it as failed ("<cmd> stalled: <why>"). Unlike a
   * stopped command (the job's signal, the timeout) that is the command's own fault, so the caller may try another way.
   */
  onStart?: (fail: (why: string) => void) => void;
}

/** Run a command without a shell (no quoting/escaping problems on Windows or Linux). */
export function runCommand(cmd: string, args: string[], opts: RunOptions = {}): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    const signal = opts.signal ?? jobSignal();
    if (signal?.aborted) {
      reject(new CommandError(`${cmd} not started: ${abortReason(signal)}`, "", null));
      return;
    }
    const child = spawn(cmd, args, { cwd: opts.cwd, windowsHide: true });
    // Set before the command starts its own threads, which take it on (and best effort: it runs either way).
    if (opts.lowPriority && child.pid) {
      try {
        setPriority(child.pid, constants.priority.PRIORITY_LOW);
      } catch {
        /* not allowed here */
      }
    }
    let stopped: string | null = null;
    const onAbort = () => {
      stopped = abortReason(signal!);
      child.kill("SIGKILL");
    };
    signal?.addEventListener("abort", onAbort, { once: true });
    let stalled: string | null = null;
    opts.onStart?.((why) => {
      stalled ??= why;
      child.kill("SIGKILL");
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (d: string) => {
      stdout += d;
      opts.onStdout?.(d);
    });
    child.stderr.on("data", (d: string) => {
      stderr += d;
      if (stderr.length > 4_000_000) stderr = stderr.slice(-2_000_000);
    });
    const timer = opts.timeoutMs
      ? setTimeout(() => {
          stopped = `timed out after ${Math.round(opts.timeoutMs! / 1000)} s`;
          child.kill("SIGKILL");
        }, opts.timeoutMs)
      : null;
    const done = () => {
      if (timer) clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    };
    child.on("error", (e) => {
      done();
      reject(new CommandError(`${cmd} failed to start: ${e.message}`, "", null));
    });
    child.on("close", (code) => {
      done();
      if (code === 0 && !stopped) resolve({ stdout, stderr });
      else if (stopped) reject(new CommandError(`${cmd} stopped: ${stopped}`, stderr, code));
      else if (stalled) reject(new CommandError(`${cmd} stalled: ${stalled}`, stderr, code));
      else reject(new CommandError(`${cmd} exited with code ${code}:\n${stderr.slice(-2000)}`, stderr, code));
    });
  });
}

/** One of FFmpeg's -progress reports. */
export interface FfmpegProgress {
  /** Frames of the first video output written so far: the steady measure of a render. */
  frame: number | null;
  /**
   * How far into the output FFmpeg is, in seconds. It is the slowest of the outputs still open, so with several outputs
   * it can stay N/A for most of the pass or step back near its end.
   */
  time: number | null;
}

export interface FfmpegOptions extends RunOptions {
  /** FFmpeg's -progress report (on stdout): about twice a second, and once more at the end. */
  onProgress?: (p: FfmpegProgress) => void;
  /**
   * With onProgress: end the command as stalled when it has written frames and then no new one for this long. FFmpeg
   * can stop dead partway through a pass with several outputs (seen once on the server: frame 237 of 254, asleep for
   * ten minutes until killed); without this only the 20-minute timeout ends it.
   */
  stallMs?: number;
}

/**
 * The longest command line FFmpeg is started with as it is. Windows refuses one over 32,767 characters and Linux an
 * argument over 128 KiB, and a long edit's filter graph passes either: a 39 s Headline edit drawing 56 giant words
 * had 30,570 characters of graph (spawn ENAMETOOLONG on Windows). Past this, the graph goes in a file.
 */
export const LONGEST_COMMAND = process.platform === "win32" ? 24_000 : 100_000;

/**
 * The arguments with a long filter graph read from a file in dir instead (-/filter_complex <file>, FFmpeg 7 and later:
 * the server's Debian has 7.1), and what removes the file; null when the command is short enough as it is.
 */
export async function graphFromFile(args: string[], dir = tmpdir()): Promise<{ args: string[]; cleanup: () => Promise<void> } | null> {
  const at = args.indexOf("-filter_complex");
  if (at < 0 || at + 1 >= args.length) return null;
  if (args.reduce((n, a) => n + a.length + 3, 0) <= LONGEST_COMMAND) return null;
  const folder = await mkdtemp(path.join(dir, "kivo-graph-"));
  const file = path.join(folder, "filter.txt");
  await writeFile(file, args[at + 1]!);
  return { args: [...args.slice(0, at), "-/filter_complex", file, ...args.slice(at + 2)], cleanup: () => rm(folder, { recursive: true, force: true }) };
}

export async function ffmpeg(args: string[], opts: FfmpegOptions = {}): Promise<{ stdout: string; stderr: string }> {
  const moved = await graphFromFile(args);
  try {
    return await runFfmpeg(moved?.args ?? args, opts);
  } finally {
    await moved?.cleanup().catch(() => undefined);
  }
}

function runFfmpeg(args: string[], opts: FfmpegOptions) {
  const { onProgress, stallMs, ...run } = opts;
  if (!onProgress) return runCommand(config.ffmpeg, ["-hide_banner", "-nostdin", "-y", ...args], { timeoutMs: 20 * 60_000, ...run });
  let rest = "";
  let report: FfmpegProgress = { frame: null, time: null };
  // The stall watchdog: armed by the first frame written, fed by every new one.
  let frames = 0;
  let fedAt = Date.now();
  let fail: ((why: string) => void) | null = null;
  const watch = stallMs
    ? setInterval(() => {
        if (frames > 0 && Date.now() - fedAt > stallMs) fail?.(`no new frame for ${Math.round(stallMs / 1000)} s (at frame ${frames})`);
      }, Math.min(5000, stallMs))
    : null;
  return runCommand(config.ffmpeg, ["-hide_banner", "-nostdin", "-y", "-progress", "pipe:1", ...args], {
    timeoutMs: 20 * 60_000,
    ...run,
    onStart: (f) => {
      fail = f;
      run.onStart?.(f);
    },
    onStdout: (d) => {
      run.onStdout?.(d);
      const lines = (rest + d).split("\n");
      rest = lines.pop() ?? "";
      // A report is a block of key=value lines that ends with progress=continue (or progress=end).
      for (const line of lines) {
        const eq = line.indexOf("=");
        const key = line.slice(0, eq);
        const value = line.slice(eq + 1).trim();
        if (key === "frame" && /^\d+$/.test(value)) report.frame = Number(value);
        // out_time_us, or out_time_ms in older builds (microseconds too, despite the name); N/A before the first frame.
        else if ((key === "out_time_us" || key === "out_time_ms") && /^\d+$/.test(value)) report.time = Number(value) / 1e6;
        else if (key === "progress") {
          if (report.frame !== null && report.frame > frames) {
            frames = report.frame;
            fedAt = Date.now();
          }
          onProgress(report);
          report = { frame: null, time: null };
        }
      }
    },
  }).finally(() => {
    if (watch) clearInterval(watch);
  });
}

/** Quote an FFmpeg filter expression: wrap in single quotes and escape commas (tested on FFmpeg 9). */
export { quote as expr } from "./ffexpr";

/**
 * A filter option's value written into a filter graph (a file or folder path), escaped at both of FFmpeg's levels: for
 * the filter's options (`:` separators, quotes, backslashes), then for the graph (brackets, commas, semicolons, quotes,
 * backslashes). A drive's colon, a comma or an apostrophe in a path then stays part of it.
 */
export const graphValue = (v: string) => v.replace(/[\\':]/g, "\\$&").replace(/[\\'[\],;]/g, "\\$&");

export interface ProbeResult {
  duration: number;
  /** Display width/height (after rotation metadata is applied). */
  width: number;
  height: number;
  fps: number;
  hasAudio: boolean;
  rotation: number;
  /** HLG / PQ footage (e.g. iPhone default) that must be tone-mapped to SDR. */
  hdr: boolean;
}

interface FfprobeStream {
  codec_type?: string;
  width?: number;
  height?: number;
  r_frame_rate?: string;
  avg_frame_rate?: string;
  duration?: string;
  color_transfer?: string;
  disposition?: { attached_pic?: number };
  tags?: Record<string, string>;
  side_data_list?: Array<{ rotation?: number }>;
}

function parseRate(rate?: string): number {
  if (!rate) return 0;
  const [n, d] = rate.split("/").map(Number);
  if (!n || !d) return Number(rate) || 0;
  return n / d;
}

const SAFE_CONTAINERS = new Set(["mov", "mp4", "m4a", "3gp", "3g2", "mj2", "matroska", "webm", "avi", "mpegts", "flv"]);

/**
 * Read a video's streams and length. `remote` reads a link (a short-lived signed storage URL) instead of a local file,
 * so a clip can be checked before it is downloaded: only real video containers are opened, and no other protocol or
 * URL is followed (a playlist disguised as a video can't make the server fetch anything else).
 */
export async function probe(file: string, opts: { remote?: boolean } = {}): Promise<ProbeResult> {
  const remote = opts.remote ? ["-protocol_whitelist", file.startsWith("http:") ? "http,tcp" : "https,tls,tcp", "-format_whitelist", [...SAFE_CONTAINERS].join(",")] : [];
  const { stdout } = await runCommand(
    config.ffprobe,
    ["-v", "error", ...remote, "-print_format", "json", "-show_format", "-show_streams", file],
    { timeoutMs: 60_000 },
  );
  const data = JSON.parse(stdout) as { streams?: FfprobeStream[]; format?: { duration?: string; format_name?: string } };
  // Only real video containers. Playlist/concat/image formats can make FFmpeg read other files or URLs
  // (a "video" that is really an HLS playlist pointing at local files), so they are rejected up front.
  const formats = (data.format?.format_name ?? "").split(",");
  if (!formats.some((f) => SAFE_CONTAINERS.has(f))) throw new Error(`Unsupported file format (${data.format?.format_name ?? "unknown"})`);
  const streams = data.streams ?? [];
  const v = streams.find((s) => s.codec_type === "video" && s.disposition?.attached_pic !== 1);
  if (!v || !v.width || !v.height) throw new Error("No video stream found");
  const rotationRaw = v.side_data_list?.find((s) => typeof s.rotation === "number")?.rotation ?? Number(v.tags?.rotate ?? 0);
  const rotation = Number.isFinite(rotationRaw) ? rotationRaw : 0;
  const swap = Math.abs(rotation) % 180 === 90;
  const duration = Number(data.format?.duration ?? v.duration ?? 0);
  const fps = parseRate(v.avg_frame_rate) || parseRate(v.r_frame_rate) || 30;
  const transfer = v.color_transfer ?? "";
  return {
    duration: Number.isFinite(duration) ? duration : 0,
    width: swap ? v.height : v.width,
    height: swap ? v.width : v.height,
    fps: fps > 0 && fps < 240 ? fps : 30,
    hasAudio: streams.some((s) => s.codec_type === "audio"),
    rotation,
    hdr: transfer === "arib-std-b67" || transfer === "smpte2084",
  };
}

/** The containers a voiceover (an audio file alone, no picture) may come in. */
const VOICE_CONTAINERS = new Set(["mp3", "wav", "aac", "ogg", "flac", "mov", "mp4", "m4a", "matroska", "webm"]);

/**
 * A local audio file with no picture (a voiceover): its length, or null when it isn't one (it has a picture or no
 * sound, or isn't a plain audio container). Only local files and those containers are opened, so nothing it names
 * elsewhere is read.
 */
export async function probeVoice(file: string): Promise<{ duration: number } | null> {
  const { stdout } = await runCommand(
    config.ffprobe,
    ["-v", "error", "-protocol_whitelist", "file", "-format_whitelist", [...VOICE_CONTAINERS].join(","), "-print_format", "json", "-show_format", "-show_streams", file],
    { timeoutMs: 60_000 },
  );
  const data = JSON.parse(stdout) as { streams?: FfprobeStream[]; format?: { duration?: string; format_name?: string } };
  if (!(data.format?.format_name ?? "").split(",").some((f) => VOICE_CONTAINERS.has(f))) return null;
  const streams = data.streams ?? [];
  // A cover picture (an attached picture, as an MP3 often has) isn't a video.
  if (streams.some((s) => s.codec_type === "video" && s.disposition?.attached_pic !== 1) || !streams.some((s) => s.codec_type === "audio")) return null;
  const duration = Number(data.format?.duration ?? 0);
  return Number.isFinite(duration) && duration > 0 ? { duration } : null;
}

/**
 * Every file the engine writes is standard (limited) range. Phones and stock sites often deliver full range (yuvj420p),
 * and format=yuv420p alone keeps a frame's range, so a full-range source came out as full-range H.264, which some
 * players and app uploads read with the wrong levels. scale converts it (a no-op on limited-range frames).
 */
export const LIMITED_RANGE = "scale=out_range=tv,format=yuv420p";

/**
 * Filter chain that converts HDR (HLG/PQ) to SDR bt709; empty for SDR input. It works in 32-bit float per pixel, so put
 * it after the frame rate drop, the crop and the downscale: on a 4K clip that is a quarter of the pixels or fewer.
 */
export function hdrToSdr(hdr: boolean): string {
  if (!hdr) return "";
  return "zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,format=yuv420p";
}

/** Joins filters into one chain, skipping empty ones. */
export const chain = (...filters: Array<string | false | null | undefined>) => filters.filter(Boolean).join(",");
