/**
 * Render one frame per caption style through the real export path (ASS + libass with bundled fonts) into
 * out/caption-fonts/, plus a contact sheet. Use it to check fonts load on this machine / in the Docker image.
 *   npx tsx scripts/caption-fonts-check.ts
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { buildAss } from "../engine/captions";
import { CAPTION_STYLES } from "../engine/captionStyles";
import { config, loadEnv } from "../engine/config";
import { ffmpeg } from "../engine/ffmpeg";
import { hasBundledFont } from "../engine/fonts";
import { CAPTION_STYLE_IDS, type EDL, type Word } from "../engine/types";

const OUT = path.resolve("out/caption-fonts");

async function main() {
  // FFMPEG_PATH and FONTS_DIR may be set in .env.
  loadEnv();
  await mkdir(OUT, { recursive: true });
  const words: Word[] = ["this", "is", "your", "clip", "with", "volt"].map((text, i) => ({ text, start: i * 0.3, end: i * 0.3 + 0.28 }));
  const frames: string[] = [];
  for (const id of CAPTION_STYLE_IDS) {
    const s = CAPTION_STYLES[id];
    const edl = { width: 1080, height: 1920, duration: 2, shots: [], graphics: [], watermark: false, accent: "#BECE16", captions: { enabled: true, style: id } } as unknown as EDL;
    const ass = path.join(OUT, `${id}.ass`);
    await writeFile(ass, buildAss(edl, words));
    const png = path.join(OUT, `${id}.png`);
    const rel = (p: string) => path.relative(process.cwd(), p).replace(/\\/g, "/");
    await ffmpeg([
      "-y", "-f", "lavfi", "-i", "color=c=0x2a3b33:s=1080x1920:d=2,format=yuv420p",
      "-vf", `ass=${rel(ass)}:fontsdir=${rel(config.fontsDir)},scale=360:-2,drawtext=text='${s.label}':x=12:y=12:fontsize=26:fontcolor=white`,
      "-ss", "0.35", "-frames:v", "1", png,
    ]);
    frames.push(png);
    console.log(`${id.padEnd(8)} ${s.family ?? "(role " + s.font + ")"} ${s.family ? (hasBundledFont(s.family) ? "✓ bundled" : "✗ missing → fallback") : ""}`);
  }
  // 6x2 contact sheet
  const inputs = frames.flatMap((f) => ["-i", f]);
  const layout = frames.map((_, i) => `${(i % 6) * 360}_${Math.floor(i / 6) * 640}`).join("|");
  await ffmpeg(["-y", ...inputs, "-filter_complex", `xstack=inputs=${frames.length}:layout=${layout}`, path.join(OUT, "sheet.png")]);
  console.log(`\nContact sheet: ${path.join(OUT, "sheet.png")}`);
  void readFile;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
