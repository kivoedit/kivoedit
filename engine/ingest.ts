import path from "node:path";
import { ffmpeg, hdrToSdr, probe } from "./ffmpeg";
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
          const [info, sha256] = await Promise.all([probe(file), sha256File(file)]);
          if (info.duration < LIMITS.minClipSeconds) {
            warnings.push(`${name}: shorter than ${LIMITS.minClipSeconds}s, skipped.`);
            return null;
          }
          return {
            id: `a${i + 1}`,
            path: path.resolve(file),
            name,
            sha256,
            duration: info.duration,
            width: info.width,
            height: info.height,
            fps: info.fps,
            hasAudio: info.hasAudio,
            hdr: info.hdr,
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

/** Small, low-fps copy used only for analysis (fast to scan, cheap to cut contact sheets from). */
/** Frame rate of the analysis proxy: frame n sits at n / PROXY_FPS seconds. */
export const PROXY_FPS = 10;

export async function makeProxy(asset: Asset, out: string): Promise<void> {
  const vf = `${hdrToSdr(asset.hdr)}scale=640:640:force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2,fps=${PROXY_FPS}`;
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
