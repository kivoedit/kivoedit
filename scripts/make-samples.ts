/**
 * Generates synthetic test clips + a 120 BPM test beat so the engine can be tested without real footage.
 * Real testing must use real phone footage — this only proves the pipeline works end to end.
 *
 *   npm run samples   ->  samples/clips/*.mp4, samples/music/{dev-120bpm.m4a, manifest.json}
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { loadEnv } from "../engine/config";
import { expr, ffmpeg } from "../engine/ffmpeg";

const root = path.resolve("samples");
const clips = path.join(root, "clips");
const music = path.join(root, "music");

interface Sample {
  name: string;
  video: string;
  seconds: number;
  /** Optional audio source (lavfi). */
  audio?: string;
}

const samples: Sample[] = [
  { name: "01_landscape_testsrc.mp4", video: "testsrc2=size=1920x1080:rate=30", seconds: 8, audio: `sine=frequency=330:sample_rate=48000` },
  { name: "02_vertical_mandelbrot.mp4", video: "mandelbrot=size=540x960:rate=30,scale=1080:1920", seconds: 6 },
  { name: "03_life.mp4", video: "life=s=320x180:mold=10:r=30:ratio=0.1:death_color=#C83232:life_color=#00ff00,scale=1280:720:flags=neighbor", seconds: 7 },
  { name: "04_cellauto.mp4", video: "cellauto=s=640x360:rule=110:rate=30,scale=1280:720:flags=neighbor", seconds: 5 },
  { name: "05_dark_bars.mp4", video: "smptehdbars=size=1280x720:rate=30,eq=brightness=-0.45", seconds: 4 },
  { name: "06_vertical_hue.mp4", video: `testsrc=size=1080x1920:rate=30,hue=H=${expr("2*PI*t/3")}`, seconds: 6, audio: "anoisesrc=color=pink:amplitude=0.05:sample_rate=48000" },
];

async function main() {
  // FFMPEG_PATH may be set in .env (FFmpeg isn't always on PATH, e.g. a fresh winget install on Windows).
  loadEnv();
  await mkdir(clips, { recursive: true });
  await mkdir(music, { recursive: true });

  for (const s of samples) {
    const out = path.join(clips, s.name);
    const args = ["-f", "lavfi", "-t", String(s.seconds), "-i", s.video];
    if (s.audio) args.push("-f", "lavfi", "-t", String(s.seconds), "-i", s.audio);
    args.push("-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p");
    if (s.audio) args.push("-c:a", "aac", "-b:a", "128k", "-shortest");
    args.push(out);
    await ffmpeg(args);
    console.log(`  clip  ${s.name}`);
  }

  // 120 BPM: kick on every beat, hat on the off-beat. Dev-only test signal, not music.
  const beat = `0.8*sin(2*PI*55*t)*exp(-25*mod(t,0.5))+0.12*sin(2*PI*5000*t)*exp(-80*mod(t+0.25,0.5))`;
  await ffmpeg(["-f", "lavfi", "-i", `aevalsrc=${expr(beat)}:s=48000:d=90`, "-ac", "2", "-c:a", "aac", "-b:a", "128k", path.join(music, "dev-120bpm.m4a")]);
  await writeFile(
    path.join(music, "manifest.json"),
    JSON.stringify(
      {
        tracks: [
          {
            id: "dev-120",
            file: "dev-120bpm.m4a",
            title: "Dev test beat 120 BPM",
            moods: ["energetic", "hype", "electronic", "trap", "phonk", "chill", "lofi", "dreamy", "ambient", "cinematic", "epic", "quirky", "funny", "upbeat", "acoustic", "pop", "workout"],
            bpm: 120,
            offset: 0,
            duration: 90,
            license: "Generated test signal - development only",
          },
        ],
      },
      null,
      2,
    ),
  );
  console.log("  music dev-120bpm.m4a + manifest.json");
  console.log(`\nSamples ready in ${root}\nTry: npm run edit -- samples/clips --music-dir samples/music --vibe hype --length 15`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
