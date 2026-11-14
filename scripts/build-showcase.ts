/**
 * Build the marketing-site footage in public/showcase from the clips listed in lib/showcase.ts.
 *
 *   npm run showcase            download each Pexels clip once, make a small web copy + poster (self-hosted,
 *                               no hotlinking). Captions keep being drawn on top in the browser.
 *   npm run showcase -- --render   also run each clip through the real Volt engine (needs GEMINI_API_KEY and
 *                               GROQ_API_KEY for captions/graphics) and publish the rendered edits instead.
 *
 * Writes lib/showcase-local.json, which lib/showcase.ts picks up automatically. Clips are free-license Pexels videos.
 */
import { createWriteStream } from "node:fs";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { parseArgs } from "node:util";
import { loadEnv } from "../engine/config";
import { ffmpeg } from "../engine/ffmpeg";
import { runEdit } from "../engine/pipeline";
import { CLIPS } from "../lib/showcase";

const { values } = parseArgs({ options: { render: { type: "boolean", default: false }, only: { type: "string" } } });
loadEnv();

const RAW_DIR = path.resolve(".volt/showcase/raw");
const OUT_DIR = path.resolve("public/showcase");

async function exists(p: string) {
  return stat(p).then(() => true, () => false);
}

async function download(url: string, dest: string) {
  if (await exists(dest)) return;
  const u = new URL(url);
  if (u.protocol !== "https:" || u.hostname !== "videos.pexels.com") throw new Error(`Refusing to download from ${u.hostname}`);
  const res = await fetch(url, { headers: { "User-Agent": "VoltShowcase/1.0" } });
  if (!res.ok || !res.body) throw new Error(`Download failed (${res.status}) ${url}`);
  const size = Number(res.headers.get("content-length") ?? 0);
  if (size > 80 * 1024 ** 2) throw new Error(`Unexpectedly large file (${size} bytes): ${url}`);
  await pipeline(Readable.fromWeb(res.body as import("node:stream/web").ReadableStream), createWriteStream(dest));
}

/** Small, fast-starting web copy: 540px wide, ≤ 10 s, no audio (the site plays muted). */
async function webCopy(input: string, output: string, poster: string) {
  await ffmpeg(["-y", "-i", input, "-t", "10", "-an", "-vf", "scale=540:-2:flags=lanczos,fps=30", "-c:v", "libx264", "-preset", "slow", "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", output]);
  await ffmpeg(["-y", "-ss", "1", "-i", output, "-frames:v", "1", "-q:v", "4", poster]);
}

async function main() {
  await mkdir(RAW_DIR, { recursive: true });
  await mkdir(OUT_DIR, { recursive: true });
  const map: Record<string, { src: string; poster: string }> = {};
  const list = CLIPS.filter((c) => !values.only || values.only.split(",").includes(c.id));
  for (const c of list) {
    const raw = path.join(RAW_DIR, `${c.id}.mp4`);
    process.stdout.write(`${c.id.padEnd(10)} download… `);
    await download(c.sourceUrl, raw);
    let source = raw;
    if (values.render) {
      process.stdout.write("render… ");
      const r = await runEdit({
        files: [raw],
        output: path.join(RAW_DIR, `${c.id}.edit.mp4`),
        options: { vibe: c.vibe, length: 10, animation: "max", captions: { enabled: true, style: c.caption }, music: "none", graphics: "rich", aspect: "9:16", resolution: "720p", sfx: false, note: c.hook ? `Hook text: ${c.hook}` : undefined },
      });
      source = r.output;
    }
    process.stdout.write("encode… ");
    await webCopy(source, path.join(OUT_DIR, `${c.id}.mp4`), path.join(OUT_DIR, `${c.id}.jpg`));
    map[c.id] = { src: `/showcase/${c.id}.mp4`, poster: `/showcase/${c.id}.jpg` };
    console.log("done");
  }
  // Rendered edits have captions burned in; plain web copies keep the browser overlay (edited stays false).
  const out = Object.fromEntries(Object.entries(map).map(([k, v]) => [k, values.render ? { ...v, edited: true } : v]));
  await writeFile(path.resolve("lib/showcase-local.json"), `${JSON.stringify(out, null, 2)}\n`);
  console.log(`\nWrote ${Object.keys(out).length} clips to public/showcase and lib/showcase-local.json`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
