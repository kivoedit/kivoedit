/**
 * Fetches the emoji images KivoEdit pops above captions: Microsoft Fluent Emoji 3D (MIT licence), pinned to one
 * commit, scaled to 192 px PNG (transparent) into assets/emoji. Run again after adding emojis to engine/emoji.ts.
 *
 *   npm run emoji:fetch
 */
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadEnv } from "../engine/config";
import { EMOJIS } from "../engine/emoji";
import { emojiDir } from "../engine/emoji-files";
import { ffmpeg } from "../engine/ffmpeg";

const REPO = "microsoft/fluentui-emoji";
const COMMIT = "1ffb34c752ecf5d402f04cfb4b392c77f57c54bc";

async function main() {
  // FFMPEG_PATH and EMOJI_DIR may be set in .env: the images must land where the engine looks for them.
  loadEnv();
  const dir = emojiDir();
  await mkdir(dir, { recursive: true });
  const tree = (await (await fetch(`https://api.github.com/repos/${REPO}/git/trees/${COMMIT}?recursive=1`, { headers: { Accept: "application/vnd.github+json" } })).json()) as { tree: Array<{ path: string }> };
  const pngs = tree.tree.map((t) => t.path).filter((p) => /\/3D\/[^/]+\.png$/.test(p));
  const missing: string[] = [];
  let fetched = 0;
  for (const e of EMOJIS) {
    const out = path.join(dir, `${e.id}.png`);
    if (existsSync(out)) continue;
    const src = pngs.find((p) => p.startsWith(`assets/${e.fluent}/3D/`)) ?? pngs.find((p) => p.startsWith(`assets/${e.fluent}/Default/3D/`));
    if (!src) {
      missing.push(e.fluent);
      continue;
    }
    const r = await fetch(`https://raw.githubusercontent.com/${REPO}/${COMMIT}/${src.split("/").map(encodeURIComponent).join("/")}`);
    if (!r.ok) {
      missing.push(`${e.fluent} (HTTP ${r.status})`);
      continue;
    }
    const raw = path.join(dir, `${e.id}.src.png`);
    await writeFile(raw, Buffer.from(await r.arrayBuffer()));
    await ffmpeg(["-v", "error", "-y", "-i", raw, "-vf", "scale=192:192:flags=lanczos,format=rgba", out]);
    await import("node:fs/promises").then((fs) => fs.rm(raw));
    fetched++;
  }
  const license = await fetch(`https://raw.githubusercontent.com/${REPO}/${COMMIT}/LICENSE`);
  if (license.ok) await writeFile(path.join(dir, "LICENSE"), `Fluent Emoji (${REPO}, commit ${COMMIT})\n\n${await license.text()}`);
  console.log(`Fluent Emoji 3D (MIT): ${fetched} fetched into ${path.relative(process.cwd(), dir)}; ${EMOJIS.length - fetched - missing.length} already there; ${missing.length} not found${missing.length ? `: ${missing.join(", ")}` : ""}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
