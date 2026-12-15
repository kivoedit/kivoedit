/**
 * Downloads the sound effects KivoEdit mixes into edits: SFX Kit by Wyzowl (CC0 1.0, no credit required), pinned to
 * one commit and checked file by file against the kit's own SHA-256 list, into assets/sfx/wyzowl.
 *
 *   npm run sfx:kit            the ~170 sounds the editor uses
 *   npm run sfx:kit -- --all   all 320
 *
 * Safe to run again: files already there with the right checksum are skipped. Without the kit, edits still get the
 * built-in sounds (engine/sfx-synth.ts).
 */
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadEnv } from "../engine/config";
import { kitDir, kitIds } from "../engine/sfx-library";

const REPO = "wyzowl/sfx-kit";
const COMMIT = "92780e7ab0cdfb557497a988089c47f46e8c7412"; // v1.0.0, 2026-10-20
const SOURCES = [`https://raw.githubusercontent.com/${REPO}/${COMMIT}`, `https://huggingface.co/datasets/wyzowl/sfx-kit/resolve/main`];

const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");

async function fetchFile(rel: string): Promise<Buffer> {
  let last: unknown;
  for (const base of SOURCES) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await fetch(`${base}/${rel.split("/").map(encodeURIComponent).join("/")}`, { signal: AbortSignal.timeout(60_000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return Buffer.from(await r.arrayBuffer());
      } catch (e) {
        last = e;
      }
    }
  }
  throw new Error(`${rel}: ${last instanceof Error ? last.message : String(last)}`);
}

async function main() {
  // SFX_KIT_DIR may be set in .env: the kit must land where the engine looks for it.
  loadEnv();
  const dir = kitDir();
  await mkdir(dir, { recursive: true });
  const manifest = await fetchFile("sounds.json");
  const data = JSON.parse(manifest.toString("utf8")) as { version?: string; license?: string; sounds: Array<{ id: string; file: string; sha256: string }> };
  if (data.license !== "CC0-1.0") throw new Error(`Unexpected licence in sounds.json: ${data.license}`);
  const want = process.argv.includes("--all") ? data.sounds : data.sounds.filter((s) => kitIds().includes(s.id));
  let fetched = 0;
  let kept = 0;
  const queue = [...want];
  const failures: string[] = [];
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let s = queue.shift(); s; s = queue.shift()) {
        // Only paths inside the kit's own sounds/ folder.
        if (!/^sounds\/[a-z0-9-]+\/[a-z0-9-]+\.wav$/.test(s.file)) {
          failures.push(`${s.id}: unexpected path ${s.file}`);
          continue;
        }
        const file = path.join(dir, s.file);
        if (existsSync(file) && sha(await readFile(file)) === s.sha256) {
          kept++;
          continue;
        }
        try {
          const buf = await fetchFile(s.file);
          if (sha(buf) !== s.sha256) throw new Error("checksum mismatch");
          await mkdir(path.dirname(file), { recursive: true });
          await writeFile(file, buf);
          fetched++;
        } catch (e) {
          failures.push(`${s.id}: ${e instanceof Error ? e.message : String(e)}`);
        }
      }
    }),
  );
  await writeFile(path.join(dir, "sounds.json"), manifest);
  for (const extra of ["LICENSE", "README.md"]) await writeFile(path.join(dir, extra), await fetchFile(extra)).catch(() => undefined);
  console.log(`SFX Kit ${data.version ?? ""} (CC0) in ${path.relative(process.cwd(), dir)}: ${fetched} downloaded, ${kept} already there, ${failures.length} failed of ${want.length}.`);
  if (failures.length) {
    console.log(failures.slice(0, 10).join("\n"));
    process.exitCode = 1;
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
