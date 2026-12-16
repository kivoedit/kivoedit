/**
 * The site's media budget (docs/DESIGN.md, "Speed budget") and the encoder that meets it.
 *
 *   npx tsx scripts/web-media.ts --check   sizes only, no FFmpeg (runs before every build: package.json "prebuild")
 *   npx tsx scripts/web-media.ts --fix     re-encodes what's over budget, in place (needs FFmpeg)
 *
 * A showcase loop is 720×1280, 30 fps, at most 10 s and 1.2 MB; its poster is a 540×960 JPEG of at most 40 KB.
 * scripts/build-showcase.ts encodes new loops with encodeLoop and encodePoster from here.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, renameSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import showcase from "../lib/showcase.json";

export const LOOP_MAX_BYTES = 1.2 * 1024 * 1024;
export const POSTER_MAX_BYTES = 40 * 1024;
export const LOOP_MAX_SECONDS = 10;
const LOOP_TARGET_BYTES = 1.12 * 1024 * 1024; // aim under the cap: two-pass lands within a few percent
const PUBLIC = path.join(process.cwd(), "public");

const run = (bin: string, args: string[]) => execFileSync(bin, args, { stdio: ["ignore", "pipe", "pipe"], maxBuffer: 64 * 1024 * 1024 }).toString();
const ff = (args: string[]) => run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args]);
const probe = (file: string, entries: string, stream?: string) =>
  run("ffprobe", ["-v", "error", ...(stream ? ["-select_streams", stream] : []), "-show_entries", entries, "-of", "default=nw=1:nk=1", file]).trim().split(/\r?\n/);

/**
 * Re-encodes `input` into a web loop at `output`: two-pass H.264 sized to fit the budget, at most LOOP_MAX_SECONDS.
 * The sound is copied as it is, unless the loop is cut short: then it's re-encoded with a fade so the loop doesn't click.
 */
export function encodeLoop(input: string, output: string) {
  const duration = Number(probe(input, "format=duration")[0]);
  const seconds = Math.min(duration, LOOP_MAX_SECONDS);
  const hasAudio = probe(input, "stream=codec_type").includes("audio");
  const cut = duration > LOOP_MAX_SECONDS + 0.05;
  const audioKbps = !hasAudio ? 0 : cut ? 128 : Number(probe(input, "stream=bit_rate", "a:0")[0]) / 1000 || 128;
  // Bits for the picture: the target minus the sound, minus about 2% for the MP4 container.
  const videoKbps = Math.floor(((LOOP_TARGET_BYTES * 8) / seconds / 1000) * 0.98 - audioKbps);
  const tmp = mkdtempSync(path.join(tmpdir(), "kivo-loop-"));
  const log = path.join(tmp, "pass");
  const video = ["-vf", "scale=720:1280:flags=lanczos,fps=30", "-c:v", "libx264", "-preset", "slow", "-profile:v", "high", "-level", "3.1", "-pix_fmt", "yuv420p", "-g", "60", "-b:v", `${videoKbps}k`, "-maxrate", `${Math.round(videoKbps * 1.6)}k`, "-bufsize", `${videoKbps * 2}k`, "-passlogfile", log];
  const audio = !hasAudio ? ["-an"] : cut ? ["-af", `afade=t=out:st=${(seconds - 0.9).toFixed(2)}:d=0.9`, "-c:a", "aac", "-b:a", "128k", "-ar", "48000"] : ["-c:a", "copy"];
  const out = path.join(tmp, "out.mp4");
  try {
    ff(["-i", input, "-t", seconds.toFixed(3), ...video, "-pass", "1", "-an", "-f", "null", process.platform === "win32" ? "NUL" : "/dev/null"]);
    ff(["-i", input, "-t", seconds.toFixed(3), ...video, "-pass", "2", ...audio, "-movflags", "+faststart", out]);
    renameSync(out, output);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

/** A 540×960 JPEG poster under POSTER_MAX_BYTES, from an image or a video frame (`at` seconds in). */
export function encodePoster(input: string, output: string, at?: number) {
  const tmp = mkdtempSync(path.join(tmpdir(), "kivo-poster-"));
  const out = path.join(tmp, "poster.jpg");
  try {
    for (let q = 3; q <= 14; q++) {
      ff([...(at !== undefined ? ["-ss", at.toFixed(2)] : []), "-i", input, "-frames:v", "1", "-vf", "scale=540:960:flags=lanczos", "-q:v", String(q), "-update", "1", out]);
      if (statSync(out).size <= POSTER_MAX_BYTES) break;
    }
    renameSync(out, output);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

interface Problem {
  file: string;
  issue: string;
}

/** Every showcase loop and poster against the budget, by file size. */
export function checkBudget(): Problem[] {
  const problems: Problem[] = [];
  for (const clip of showcase as Array<{ src: string; poster: string }>) {
    for (const [url, max] of [
      [clip.src, LOOP_MAX_BYTES],
      [clip.poster, POSTER_MAX_BYTES],
    ] as const) {
      // The list carries a version on each URL (?v=…), so a new render isn't served from a visitor's cache.
      const rel = url.split("?")[0]!;
      const file = path.join(PUBLIC, rel);
      let size: number;
      try {
        size = statSync(file).size;
      } catch {
        problems.push({ file: rel, issue: "missing" });
        continue;
      }
      if (size > max) problems.push({ file: rel, issue: `${Math.round(size / 1024)} KB, budget ${Math.round(max / 1024)} KB` });
    }
  }
  return problems;
}

function main() {
  const fix = process.argv.includes("--fix");
  let problems = checkBudget();
  if (fix) {
    for (const { file } of problems) {
      const abs = path.join(PUBLIC, file);
      const before = statSync(abs).size;
      if (file.endsWith(".mp4")) encodeLoop(abs, abs);
      else encodePoster(abs, abs);
      console.log(`  ${file}: ${Math.round(before / 1024)} KB → ${Math.round(statSync(abs).size / 1024)} KB`);
    }
    problems = checkBudget();
  }
  if (!problems.length) {
    console.log(`✔ Site media within budget (${showcase.length} loops ≤ ${LOOP_MAX_BYTES / 1024 / 1024} MB, posters ≤ ${POSTER_MAX_BYTES / 1024} KB)`);
    return;
  }
  console.error(`✘ Site media over budget (docs/DESIGN.md, "Speed budget"). Fix with: npx tsx scripts/web-media.ts --fix`);
  for (const p of problems) console.error(`  ${p.file}: ${p.issue}`);
  process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
