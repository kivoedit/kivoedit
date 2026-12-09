/**
 * An edit's colour grade (presets.ts: GRADES and LOOKS, FFmpeg filters) read back into numbers, so the editor's
 * preview can apply the same maths on the GPU: eq, colorcorrect, unsharp, noise, vignette and hue=s=0, the only
 * filters a grade is made of. Pure: no Node imports.
 */

export interface GradeSpec {
  /** hue=s=0: black and white, before anything else. */
  mono: boolean;
  /** eq: Y' = contrast·(Y − ½) + ½ + brightness, then the gamma curve; chroma scaled by saturation. */
  eq: { contrast: number; brightness: number; saturation: number; gamma: number } | null;
  /** colorcorrect: shadow (l) and highlight (h) tints of the U (b) and V (r) planes, plus saturation. */
  cc: { rl: number; bl: number; rh: number; bh: number; saturation: number } | null;
  /** unsharp on the luma: a binomial blur of this size (3 or 5) and amount (output = Y + amount·(Y − blur)). */
  unsharp: { size: number; amount: number } | null;
  /** Film grain strength (noise=alls, 0–100), new every frame. */
  noise: number;
  /** vignette angle in radians (null: none): f = cos(angle·d)⁴, d the distance from the centre over the half diagonal. */
  vignette: number | null;
}

export const NO_GRADE: GradeSpec = { mono: false, eq: null, cc: null, unsharp: null, noise: 0, vignette: null };

/** A filter's options: "contrast=1.1:saturation=0.9" or positional "5:5:0.5:5:5:0". */
function options(s: string): { named: Map<string, string>; positional: string[] } {
  const named = new Map<string, string>();
  const positional: string[] = [];
  for (const part of s.split(":")) {
    if (!part) continue;
    const eq = part.indexOf("=");
    if (eq > 0) named.set(part.slice(0, eq), part.slice(eq + 1));
    else positional.push(part);
  }
  return { named, positional };
}

/** A number, or an angle such as PI/4.5. */
function num(v: string | undefined, fallback: number): number {
  if (v === undefined) return fallback;
  const t = v.trim();
  const m = t.match(/^(-?[\d.]*)\*?PI(?:\/([\d.]+))?$/i);
  if (m) return (m[1] && m[1] !== "-" ? Number(m[1]) : m[1] === "-" ? -1 : 1) * Math.PI / (m[2] ? Number(m[2]) : 1);
  const n = Number(t);
  return Number.isFinite(n) ? n : fallback;
}

/** Read a grade back from its filter string. Filters it doesn't know are ignored (the preview just won't show them). */
export function parseGrade(grade: string | null | undefined): GradeSpec {
  const out: GradeSpec = { ...NO_GRADE };
  if (!grade) return out;
  for (const filter of grade.split(",")) {
    const i = filter.indexOf("=");
    const name = (i < 0 ? filter : filter.slice(0, i)).trim();
    const { named, positional } = options(i < 0 ? "" : filter.slice(i + 1));
    switch (name) {
      case "hue":
        if (num(named.get("s"), 1) === 0) out.mono = true;
        break;
      case "eq":
        out.eq = {
          contrast: num(named.get("contrast"), 1),
          brightness: num(named.get("brightness"), 0),
          saturation: num(named.get("saturation"), 1),
          gamma: num(named.get("gamma"), 1),
        };
        break;
      case "colorcorrect":
        out.cc = { rl: num(named.get("rl"), 0), bl: num(named.get("bl"), 0), rh: num(named.get("rh"), 0), bh: num(named.get("bh"), 0), saturation: num(named.get("saturation"), 1) };
        break;
      case "unsharp": {
        // unsharp=lx:ly:la:cx:cy:ca (or named luma_msize_x / luma_amount): only the luma part matters here.
        const size = num(named.get("luma_msize_x") ?? named.get("lx") ?? positional[0], 5);
        const amount = num(named.get("luma_amount") ?? named.get("la") ?? positional[2], 1);
        if (amount !== 0) out.unsharp = { size: size >= 5 ? 5 : 3, amount };
        break;
      }
      case "noise":
        out.noise = num(named.get("alls") ?? named.get("all_strength"), 0);
        break;
      case "vignette":
        out.vignette = num(named.get("angle") ?? named.get("a") ?? positional[0], Math.PI / 5);
        break;
    }
  }
  return out;
}

/** FFmpeg's eq curve on a luma code value (0–255), exactly as vf_eq builds its table. */
export function eqLuma(y: number, e: NonNullable<GradeSpec["eq"]>): number {
  let v = e.contrast * (y / 255 - 0.5) + 0.5 + e.brightness;
  if (v <= 0) return 0;
  v = Math.pow(v, 1 / e.gamma);
  return v >= 1 ? 255 : Math.floor(256 * v);
}
