import { existsSync } from "node:fs";
import { mkdir, rename, unlink } from "node:fs/promises";
import path from "node:path";
import { config } from "./config";
import { chain, ffmpeg, hdrToSdr, probe, probeVoice } from "./ffmpeg";
import type { Asset } from "./types";
import { errorMessage, limiter, sha256File } from "./util";

export const VIDEO_EXTENSIONS = [".mp4", ".mov", ".m4v", ".mkv", ".webm", ".avi", ".3gp"];

export const LIMITS = {
  maxClips: 30,
  minClipSeconds: 0.5,
  /** Total raw footage per edit (seconds). Plans enforce lower caps in the web app. */
  maxTotalSeconds: 30 * 60,
};

/** Probe + hash every clip. Unreadable or too-short clips are skipped with a warning instead of failing the job. */
export async function ingestFiles(files: string[], concurrency: number): Promise<{ assets: Asset[]; warnings: string[] }> {
  if (!files.length) throw new Error("No clips were provided.");
  if (files.length > LIMITS.maxClips) throw new Error(`Too many clips (${files.length}). The limit is ${LIMITS.maxClips}.`);

  const warnings: string[] = [];
  const run = limiter(Math.max(2, concurrency * 2));
  const results = await Promise.all(
    files.map((file, i) =>
      run(async (): Promise<Asset | null> => {
        const name = path.basename(file);
        try {
          const [probed, sha256] = await Promise.all([probe(file).then((info) => ({ info }), (error: unknown) => ({ error })), sha256File(file)]);
          // A voiceover alone (an audio file) comes in as a plain picture with its sound (voicePicture), so every step
          // after this sees a video. It keeps the file's own hash, so its words are the file's.
          const voice = "error" in probed ? await voicePicture(file, sha256).catch(() => null) : null;
          if ("error" in probed && !voice) throw probed.error;
          const info = voice ? await probe(voice) : (probed as { info: Awaited<ReturnType<typeof probe>> }).info;
          if (info.duration < LIMITS.minClipSeconds) {
            warnings.push(`${name}: shorter than ${LIMITS.minClipSeconds}s, skipped.`);
            return null;
          }
          return {
            id: `a${i + 1}`,
            path: voice ?? path.resolve(file),
            name,
            sha256,
            duration: info.duration,
            width: info.width,
            height: info.height,
            fps: info.fps,
            hasAudio: info.hasAudio,
            hdr: info.hdr,
            ...(voice ? { voice: true } : {}),
          };
        } catch (e) {
          warnings.push(`${name}: could not be read (${errorMessage(e).split("\n")[0]}), skipped.`);
          return null;
        }
      }),
    ),
  );

  const assets = results.filter((a): a is Asset => a !== null);
  if (!assets.length) throw new Error("None of the clips could be read.");
  const total = assets.reduce((s, a) => s + a.duration, 0);
  if (total > LIMITS.maxTotalSeconds) {
    throw new Error(`Too much footage (${Math.round(total / 60)} min). The limit is ${LIMITS.maxTotalSeconds / 60} min.`);
  }
  return { assets, warnings };
}

/** The plain picture a voiceover gets: paper-coloured, portrait, small (a look with no one on screen draws over all of it). */
export const VOICE_PICTURE = { width: 360, height: 640, color: "0xE9E1D0" };

/**
 * An audio file with no picture (probeVoice) as a video: the plain picture for as long as it plays, the sound kept at a
 * high AAC rate. Made once per file (by its hash) in the cache. Null when the file isn't a voiceover.
 */
export async function voicePicture(file: string, sha256: string): Promise<string | null> {
  if (!(await probeVoice(file))) return null;
  const dir = path.join(config.workDir, "cache");
  const out = path.join(dir, `voice-picture-v1-${sha256}.mp4`);
  if (existsSync(out)) return out;
  await mkdir(dir, { recursive: true });
  // Written under a name of its own, then moved into place: two jobs with the same file never read half a picture.
  const part = path.join(dir, `voice-picture-v1-${sha256}-${process.pid}-${Date.now()}.part.mp4`);
  const { width, height, color } = VOICE_PICTURE;
  try {
    await ffmpeg(["-v", "error", "-y", "-f", "lavfi", "-i", `color=c=${color}:s=${width}x${height}:r=30`, "-i", path.resolve(file), "-map", "0:v", "-map", "1:a:0", "-shortest", "-c:v", "libx264", "-preset", "ultrafast", "-tune", "stillimage", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", part]);
    await rename(part, out);
  } catch (e) {
    await unlink(part).catch(() => undefined);
    // Another job made it at the same time.
    if (existsSync(out)) return out;
    throw e;
  }
  return out;
}

/** Small, low-fps copy used only for analysis (fast to scan, cheap to cut contact sheets from). */
/** Frame rate of the analysis proxy: frame n sits at n / PROXY_FPS seconds. */
export const PROXY_FPS = 10;

/**
 * The editor's preview copy of a clip (lib/preview.ts): H.264 at 720 px on the short side (never upscaled), 30 fps
 * with a keyframe every half second so seeks land at once, SDR, stereo AAC, faststart, and tagged BT.709 so the
 * browser decodes the colours the export has. About 15 MB a minute.
 */
export async function makePreviewProxy(asset: Pick<Asset, "path" | "hdr" | "hasAudio" | "width" | "height">, out: string): Promise<void> {
  const short = Math.max(2, Math.floor(Math.min(720, asset.width, asset.height) / 2) * 2);
  const scale = asset.width >= asset.height ? `scale=-2:${short}:flags=bicubic` : `scale=${short}:-2:flags=bicubic`;
  await ffmpeg([
    "-i",
    asset.path,
    "-map",
    "0:v:0",
    ...(asset.hasAudio ? ["-map", "0:a:0"] : []),
    "-vf",
    chain("fps=30", scale, hdrToSdr(asset.hdr), "format=yuv420p"),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "27",
    "-g",
    "15",
    "-keyint_min",
    "15",
    "-sc_threshold",
    "0",
    "-colorspace",
    "bt709",
    "-color_primaries",
    "bt709",
    "-color_trc",
    "bt709",
    "-color_range",
    "tv",
    ...(asset.hasAudio ? ["-c:a", "aac", "-b:a", "96k", "-ac", "2", "-ar", "48000"] : ["-an"]),
    "-movflags",
    "+faststart",
    out,
  ]);
}

export async function makeProxy(asset: Asset, out: string): Promise<void> {
  // Frames are dropped first and the picture made small before anything else touches it.
  const vf = chain(`fps=${PROXY_FPS}`, "scale=640:640:force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2", hdrToSdr(asset.hdr));
  await ffmpeg([
    "-i",
    asset.path,
    "-vf",
    vf,
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "32",
    ...(asset.hasAudio ? ["-c:a", "aac", "-b:a", "48k", "-ac", "1"] : ["-an"]),
    "-movflags",
    "+faststart",
    out,
  ]);
}
