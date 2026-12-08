/**
 * Downloads the subject cut-out model the Character intro uses: BiRefNet_lite (MIT licence; ONNX build by
 * onnx-community on Hugging Face), pinned to one commit and checked against its SHA-256, into assets/models.
 *
 *   npm run models:fetch
 *
 * Safe to run again: a file already there with the right size and checksum is kept. Without it, Character intros
 * fall back to the person model (assets/models/modnet.onnx), so they only cut out people.
 *
 * Only worth it on a worker with 16 GB of memory or more: the model peaks at about 6 GB for one frame, and it starts
 * only when SUBJECT_MIN_FREE_MB (default 6500) is free. The standard 8 GB server and the Docker image go without it.
 * The file (224 MB) is gitignored.
 */
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync } from "node:fs";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const MODELS = [
  {
    file: "birefnet-lite.onnx",
    url: "https://huggingface.co/onnx-community/BiRefNet_lite-ONNX/resolve/de15b22ba131738a16dff04aab8bdf8dc32e3ac1/onnx/model.onnx",
    size: 224_005_088,
    sha256: "5600024376f572a557870a5eb0afb1e5961636bef4e1e22132025467d0f03333",
    licence: "MIT (ZhengPeng7/BiRefNet)",
  },
];

const dir = path.resolve("assets/models");

async function sha256Of(file: string): Promise<string> {
  const h = createHash("sha256");
  await pipeline(createReadStream(file), h);
  return h.digest("hex");
}

async function main() {
  await mkdir(dir, { recursive: true });
  for (const m of MODELS) {
    const dest = path.join(dir, m.file);
    if (existsSync(dest) && (await stat(dest)).size === m.size && (await sha256Of(dest)) === m.sha256) {
      console.log(`✔ ${m.file} is already here`);
      continue;
    }
    const part = `${dest}.part`;
    let done = false;
    for (let attempt = 1; attempt <= 3 && !done; attempt++) {
      try {
        const res = await fetch(m.url, { redirect: "follow", signal: AbortSignal.timeout(20 * 60_000) });
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        const hash = createHash("sha256");
        let bytes = 0;
        let shown = 0;
        const body = Readable.fromWeb(res.body as import("node:stream/web").ReadableStream<Uint8Array>);
        body.on("data", (chunk: Buffer) => {
          hash.update(chunk);
          bytes += chunk.length;
          if (bytes - shown > 25e6) {
            shown = bytes;
            console.log(`  ${m.file}: ${(bytes / 1e6).toFixed(0)} / ${(m.size / 1e6).toFixed(0)} MB`);
          }
        });
        await pipeline(body, createWriteStream(part));
        const digest = hash.digest("hex");
        if (bytes !== m.size || digest !== m.sha256) throw new Error(`checksum mismatch (${bytes} bytes, sha256 ${digest.slice(0, 12)}…)`);
        await rename(part, dest);
        done = true;
        console.log(`✔ ${m.file} (${(m.size / 1e6).toFixed(0)} MB, ${m.licence})`);
      } catch (e) {
        await rm(part, { force: true });
        console.error(`  attempt ${attempt} failed: ${e instanceof Error ? e.message : e}`);
      }
    }
    if (!done) {
      console.error(`✘ ${m.file} could not be downloaded`);
      process.exitCode = 1;
    }
  }
}

await main();
