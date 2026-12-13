/**
 * Builds KivoEdit's knitted crew from the founder's character (assets/brand/kivo-source.png, 500 x 560 with a
 * transparent background): Kivo as drawn, and every friend in yarn of its own colour, so the whole crew is one family.
 * The navy cap with the gold star is the crew's uniform and stays as drawn, and so do the eyes and the smile; the
 * embroidered stars on the body change colour only where the new yarn would hide them. Writes:
 *   public/brand/crew/<id>.webp      360 px wide, for anything up to 180 CSS px
 *   public/brand/crew/<id>-sm.webp   140 px wide, for small marks (chat, chips, corners)
 *   public/brand/kivo.webp           the full 500 px Kivo, for the hero
 *   public/brand/kivo-head.webp      Kivo's head and cap, square, for the logo
 *   public/brand/kivo-head.png       the same on white at 96 px, for the link-share card (app/opengraph-image.tsx)
 *   app/icon.png, app/apple-icon.png, app/favicon.ico   the site icons, from the same head
 *
 *   npm run mascots
 */
import { writeFile } from "node:fs/promises";
import { mkdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { CREW_YARN, type Yarn } from "../components/brand/crew";

const SRC = path.resolve("assets/brand/kivo-source.png");
const OUT = path.resolve("public/brand");
mkdirSync(path.join(OUT, "crew"), { recursive: true });

type Rgb = [number, number, number];
const hex = (h: string): Rgb => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

function toHsl([r, g, b]: Rgb): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const mx = Math.max(r, g, b);
  const mn = Math.min(r, g, b);
  const l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn;
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return [h, s, l];
}

function toRgb(h: number, s: number, l: number): Rgb {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

async function main() {
  const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  const H = info.height;
  const px = (x: number, y: number): Rgb => {
    const i = (y * W + x) * 4;
    return [data[i]!, data[i + 1]!, data[i + 2]!];
  };
  const alpha = (x: number, y: number) => data[(y * W + x) * 4 + 3]!;

  // Where the cap ends, column by column: below the red-and-white brim where it shows, else below the navy crown.
  const stripe = (x: number, y: number) => {
    const [h, s, l] = toHsl(px(x, y));
    return (s > 0.45 && (h >= 340 || h <= 18) && l > 0.3) || (s < 0.2 && l > 0.78);
  };
  const capEnd = new Int32Array(W).fill(-1);
  for (let x = 0; x < W; x++) {
    let low = -1;
    for (let y = 60; y < 175; y++) if (alpha(x, y) > 200 && stripe(x, y)) low = y;
    if (low >= 0) capEnd[x] = low + 2;
    // Behind the brim, the crown's back edge meets the yarn on a line traced on a pixel grid of the source:
    // (355, 137) to (392, 163); the cap ends at x 399.
    else if (x > 340 && x <= 399) capEnd[x] = Math.round(137 + (x - 355) * 0.7);
  }
  // A column where the stripe didn't read (a shadowed stitch) takes the line between its neighbours, or it would
  // leave a thin streak of yarn colour down the cap.
  const known = [...capEnd.keys()].filter((x) => capEnd[x]! >= 0);
  for (let x = known[0]!; x <= known[known.length - 1]!; x++) {
    if (capEnd[x]! >= 0) continue;
    const a = known.filter((k) => k < x).pop()!;
    const b = known.find((k) => k > x)!;
    capEnd[x] = Math.round(capEnd[a]! + ((capEnd[b]! - capEnd[a]!) * (x - a)) / (b - a));
  }
  // Smooth the edge so the boundary has no single-pixel spikes.
  const edge = Int32Array.from(capEnd, (v, x) => {
    if (v < 0) return v;
    const near = [capEnd[x - 2], capEnd[x - 1], v, capEnd[x + 1], capEnd[x + 2]].filter((n): n is number => n !== undefined && n >= 0).sort((a, b) => a - b);
    return near[Math.floor(near.length / 2)]!;
  });

  // Yarn pixels (blue and its navy shadows) and embroidered stars (gold), below the cap.
  const yarn = new Uint8Array(W * H);
  const star = new Uint8Array(W * H);
  let sumL = 0;
  let sumS = 0;
  let n = 0;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (alpha(x, y) < 8 || y <= edge[x]!) continue;
      const [h, s, l] = toHsl(px(x, y));
      if (h >= 28 && h <= 62 && s > 0.3 && l > 0.35) star[y * W + x] = 1;
      else if (h >= 195 && h <= 262 && l >= 0.07) {
        yarn[y * W + x] = 1;
        sumL += l;
        sumS += s;
        n++;
      }
    }
  const meanL = sumL / n;
  const meanS = sumS / n;
  console.log(`yarn ${n} px, mean lightness ${meanL.toFixed(3)}, saturation ${meanS.toFixed(3)}`);

  async function emit(id: string, rgba: Buffer, flip: boolean) {
    const base = sharp(rgba, { raw: { width: W, height: H, channels: 4 } });
    const img = flip ? base.flop() : base;
    const png = await img.png().toBuffer();
    const webp = (w: number) => sharp(png).resize({ width: w, kernel: "lanczos3" }).webp({ quality: 84, alphaQuality: 90, effort: 6 }).toBuffer();
    await writeFile(path.join(OUT, "crew", `${id}.webp`), await webp(360));
    await writeFile(path.join(OUT, "crew", `${id}-sm.webp`), await webp(140));
    return png;
  }

  for (const [id, y] of Object.entries(CREW_YARN) as Array<[string, Yarn]>) {
    const out = Buffer.from(data);
    if (y.yarn) {
      const [th, ts, tl] = toHsl(hex(y.yarn));
      // Lighter yarns keep a little less of the knit's contrast, so their highlights don't burn out.
      const depth = tl > 0.6 ? 0.75 : 1;
      const starRgb = y.stars ? toHsl(hex(y.stars)) : null;
      for (let i = 0; i < W * H; i++) {
        const o = i * 4;
        if (yarn[i]) {
          const [, s, l] = toHsl([data[o]!, data[o + 1]!, data[o + 2]!]);
          const nl = clamp(tl + (l - meanL) * depth * 1.15, 0.03, 0.96);
          // Real yarn is never neon: saturation tops out below the target's full strength.
          const ns = clamp(Math.min(ts, 0.82) * (0.75 + 0.25 * (s / meanS)), 0, 0.9);
          const [r, g, b] = toRgb(th, ns, nl);
          out[o] = r;
          out[o + 1] = g;
          out[o + 2] = b;
        } else if (star[i] && starRgb) {
          const [, , l] = toHsl([data[o]!, data[o + 1]!, data[o + 2]!]);
          const [r, g, b] = toRgb(starRgb[0], starRgb[1], clamp(starRgb[2] + (l - 0.62) * 0.8, 0.05, 0.97));
          out[o] = r;
          out[o + 1] = g;
          out[o + 2] = b;
        }
      }
    }
    const png = await emit(id, out, Boolean(y.flip));
    if (id === "kivo") {
      await writeFile(path.join(OUT, "kivo.webp"), await sharp(png).webp({ quality: 86, alphaQuality: 92, effort: 6 }).toBuffer());
      // The logo: Kivo's head and cap, square, with a little air around it.
      const head = await sharp(png).extract({ left: 78, top: 0, width: 344, height: 344 }).toBuffer();
      await writeFile(path.join(OUT, "kivo-head.webp"), await sharp(head).resize(192, 192, { kernel: "lanczos3" }).webp({ quality: 88, alphaQuality: 92, effort: 6 }).toBuffer());
      const onWhite = async (size: number, pad: number) =>
        sharp({ create: { width: size, height: size, channels: 4, background: "#ffffff" } })
          .composite([{ input: await sharp(head).resize(size - pad * 2, size - pad * 2, { kernel: "lanczos3" }).png().toBuffer(), left: pad, top: pad }])
          .png()
          .toBuffer();
      await writeFile(path.resolve("app/apple-icon.png"), await onWhite(180, 14));
      await writeFile(path.join(OUT, "kivo-head.png"), await onWhite(96, 0));
      await writeFile(path.resolve("app/icon.png"), await sharp(head).resize(64, 64, { kernel: "lanczos3" }).png().toBuffer());
      const ico = await sharp(head).resize(32, 32, { kernel: "lanczos3" }).png().toBuffer();
      await writeFile(path.resolve("app/favicon.ico"), icoWith(ico, 32));
    }
    console.log(`${id.padEnd(7)} ${y.yarn ?? "as drawn"}${y.flip ? ", facing the other way" : ""}`);
  }
}

/** A .ico holding one PNG (every current browser reads PNG inside ICO). */
function icoWith(png: Buffer, size: number) {
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(1, 4);
  head.writeUInt8(size, 6);
  head.writeUInt8(size, 7);
  head.writeUInt8(0, 8);
  head.writeUInt8(0, 9);
  head.writeUInt16LE(1, 10);
  head.writeUInt16LE(32, 12);
  head.writeUInt32LE(png.length, 14);
  head.writeUInt32LE(22, 18);
  return Buffer.concat([head, png]);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
