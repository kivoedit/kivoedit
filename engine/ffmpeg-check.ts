import { config } from "./config";
import { runCommand } from "./ffmpeg";

/**
 * Does the FFmpeg on this machine have what KivoEdit's edits rely on? The `doctor` test in `npm run skills:check` runs
 * this, so a server with a cut-down FFmpeg build fails the check before it fails a customer's edit. Add a name here
 * when the engine starts using a filter or encoder that a minimal build might leave out.
 */
export const FFMPEG_FILTERS = [
  "acompressor", "afade", "afftdn", "alimiter", "alphamerge", "ametadata", "amix", "apad", "asplit", "ass", "astats",
  "atrim", "blackdetect", "blend", "boxblur", "color", "colorchannelmixer", "colorcorrect", "concat", "crop", "deshake",
  "dilation", "drawtext", "ebur128", "eq", "equalizer", "fade", "format", "fps", "freezedetect", "gblur", "geq",
  "highpass", "hue", "loop", "loudnorm", "lut", "lutyuv", "metadata", "noise", "overlay", "pad", "rgbashift", "scale",
  "select", "setpts", "sidechaincompress", "signalstats", "silencedetect", "split", "tile", "tonemap", "trim", "unsharp",
  "vignette", "volumedetect", "zscale",
] as const;

export const FFMPEG_ENCODERS = ["aac", "ffv1", "flac", "libx264", "mjpeg"] as const;

export interface FfmpegReport {
  /** The version FFmpeg reports, or null if it didn't answer. */
  version: string | null;
  /** How many filters and encoders this build lists (null: the list couldn't be read). */
  filters: number | null;
  encoders: number | null;
  /** Filters and encoders from the lists above that this build doesn't have. */
  missing: string[];
  /** True if a list couldn't be read: then `missing` only covers the list that could. */
  unknown: boolean;
}

/** Names from `ffmpeg -filters` / `-encoders`. Rows are recognised by shape, so both the 6.x and 8.x layouts parse. */
async function listing(flag: "-filters" | "-encoders"): Promise<Set<string> | null> {
  try {
    const { stdout } = await runCommand(config.ffmpeg, ["-hide_banner", flag], { timeoutMs: 10_000 });
    const names = new Set<string>();
    for (const line of stdout.split(/\r?\n/)) {
      const m = flag === "-filters" ? line.match(/^\s*[A-Z.]{2,3}\s+(\S+)\s+\S+->\S+/) : line.match(/^\s*[VAS][A-Z.]{5}\s+(\S+)/);
      if (m) names.add(m[1]!);
    }
    return names.size > 20 ? names : null;
  } catch {
    return null;
  }
}

export async function checkFfmpeg(): Promise<FfmpegReport> {
  const [filters, encoders, version] = await Promise.all([
    listing("-filters"),
    listing("-encoders"),
    runCommand(config.ffmpeg, ["-version"], { timeoutMs: 10_000 })
      .then((r) => r.stdout.split(/\r?\n/)[0]?.replace(/^ffmpeg version\s+/, "").split(" ")[0] ?? null)
      .catch(() => null),
  ]);
  const missing = [
    ...(filters ? FFMPEG_FILTERS.filter((f) => !filters.has(f)) : []),
    ...(encoders ? FFMPEG_ENCODERS.filter((e) => !encoders.has(e)) : []),
  ];
  return { version, filters: filters?.size ?? null, encoders: encoders?.size ?? null, missing, unknown: !filters || !encoders };
}
