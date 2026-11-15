import { candidates, desiredLength, shotFromSegment, subjectAt, windowFor, wordsFor, type Candidate, type DraftPlan, type PlanContext } from "./plan-common";
import type { Shot, Word } from "./types";
import { overlap } from "./util";

/** Reorder by score but avoid two shots from the same clip in a row when possible. */
function interleave(sorted: Candidate[]): Candidate[] {
  const pool = [...sorted];
  const out: Candidate[] = [];
  while (pool.length) {
    const last = out[out.length - 1];
    const idx = pool.findIndex((c) => !last || c.seg.assetId !== last.seg.assetId);
    out.push(pool.splice(idx === -1 ? 0 : idx, 1)[0]!);
  }
  return out;
}

const FILLERS = new Set(["um", "uh", "uhm", "umm", "erm", "er", "ah", "hmm", "mm", "mhm"]);

/**
 * Talking-head edit: keep every spoken phrase in order, cut out pauses (> 0.38 s) and filler words,
 * and alternate a slight punch-in so the jump cuts feel intentional.
 */
function planJumpCuts(ctx: PlanContext): DraftPlan | null {
  const target = ctx.options.length;
  const level = ctx.options.animation;
  const shots: Shot[] = [];
  let total = 0;
  for (const asset of ctx.assets) {
    if (total >= target) break;
    const words = wordsFor(ctx, asset.id);
    let run: Word[] = [];
    const flush = () => {
      if (!run.length || total >= target) {
        run = [];
        return;
      }
      const a = Math.max(0, run[0]!.start - 0.08);
      const b = Math.min(asset.duration, run[run.length - 1]!.end + 0.14);
      const excluded = ctx.options.exclude.some((x) => x.assetId === asset.id && overlap(x.start, x.end, a, b) > 0.5 * (b - a));
      if (b - a >= 0.35 && !excluded) {
        const { cx, cy } = subjectAt(ctx, asset.id, (a + b) / 2);
        const odd = shots.length % 2 === 1;
        shots.push({
          assetId: asset.id,
          in: a,
          out: b,
          speed: 1,
          cx,
          cy,
          effect: level === "minimal" || !odd ? "none" : "punch_in",
          strength: level === "max" ? 0.5 : 0.3,
          transitionIn: "cut",
          keepAudio: true,
        });
        total += b - a;
      }
      run = [];
    };
    for (const w of words) {
      const token = w.text.toLowerCase().replace(/[^a-z'-]/g, "");
      if (FILLERS.has(token)) {
        flush();
        continue;
      }
      const prev = run[run.length - 1];
      if (prev && w.start - prev.end > 0.38) flush();
      run.push(w);
    }
    flush();
  }
  return shots.length ? { shots, texts: [], title: "Talking head edit", jumpCut: true } : null;
}

/**
 * Enhance mode ("keep my cut"): the footage plays in order at its original timing. Long takes are split at natural
 * pauses into ~2.5–4.5 s beats so subtle punch-ins can alternate (that's what makes a finished video feel edited);
 * captions, graphics and audio polish are added later in the pipeline. Nothing is reordered or cut out, except
 * ranges the user explicitly removed.
 */
function planKeep(ctx: PlanContext): DraftPlan | null {
  const level = ctx.options.animation;
  const shots: Shot[] = [];
  for (const asset of ctx.assets) {
    const words = wordsFor(ctx, asset.id);
    // Split points: gaps between words, else every ~3.5 s.
    const cuts: number[] = [0];
    let last = 0;
    for (let i = 1; i < words.length; i++) {
      const gap = words[i]!.start - words[i - 1]!.end;
      const at = (words[i - 1]!.end + words[i]!.start) / 2;
      if (gap > 0.18 && at - last >= 2.5) {
        cuts.push(at);
        last = at;
      }
    }
    if (!words.length) for (let t = 3.5; t < asset.duration - 1.5; t += 3.5) cuts.push(t);
    cuts.push(asset.duration);
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i]!;
      const b = cuts[i + 1]!;
      if (b - a < 0.3) continue;
      if (ctx.options.exclude.some((x) => x.assetId === asset.id && overlap(x.start, x.end, a, b) > 0.5 * (b - a))) continue;
      const { cx, cy } = subjectAt(ctx, asset.id, (a + b) / 2);
      const odd = shots.length % 2 === 1;
      shots.push({
        assetId: asset.id,
        in: a,
        out: b,
        speed: 1,
        cx,
        cy,
        effect: level === "minimal" ? "none" : odd ? "punch_in" : level === "max" ? "zoom_in" : "none",
        strength: level === "max" ? 0.45 : 0.25,
        transitionIn: "cut",
        keepAudio: true,
      });
    }
  }
  return shots.length ? { shots, texts: [], title: "Enhanced video", jumpCut: true } : null;
}

/**
 * Rule-based editor. Deterministic for a given seed. Used when there is no AI key, when the AI fails,
 * and as a source of filler shots when the AI plan comes out too short.
 */
export function planRules(ctx: PlanContext): DraftPlan {
  if (ctx.options.keepCut) {
    const keep = planKeep(ctx);
    if (keep) return keep;
  }
  if (ctx.preset.jumpCuts) {
    const jc = planJumpCuts(ctx);
    if (jc) return jc;
  }
  const cands = candidates(ctx);
  if (!cands.length) throw new Error("No usable footage found in these clips (too dark, too short or too blurry).");

  const byScore = [...cands].sort((a, b) => b.score - a.score);
  const hook = byScore[0]!;
  const rest =
    ctx.preset.order === "story"
      ? [...cands].sort((a, b) => a.assetIndex - b.assetIndex || a.seg.start - b.seg.start)
      : interleave(byScore);
  const sequence = [hook, ...rest.filter((c) => c !== hook)];

  const target = ctx.options.length;
  const shots: Shot[] = [];
  const used: Array<{ assetId: string; a: number; b: number }> = [];
  let total = 0;

  const isFree = (assetId: string, a: number, b: number) =>
    !used.some((u) => u.assetId === assetId && overlap(u.a, u.b, a, b) > 0.15 * (b - a));

  const add = (c: Candidate, a: number, b: number) => {
    shots.push(shotFromSegment(ctx, c.seg, a, b, shots[shots.length - 1]));
    used.push({ assetId: c.seg.assetId, a, b });
    total += b - a;
  };

  // Pass 1: one window per moment, best/story order.
  for (const c of sequence) {
    if (total >= target) break;
    const [a, b] = windowFor(ctx, c.seg, desiredLength(ctx));
    if (isFree(c.seg.assetId, a, b)) add(c, a, b);
  }

  // Pass 2: not enough footage — take more windows from long moments.
  let progress = true;
  while (total < target && progress) {
    progress = false;
    for (const c of byScore) {
      if (total >= target) break;
      const len = desiredLength(ctx);
      for (let a = c.seg.start; a + Math.min(len, 0.5) <= c.seg.end; a += len) {
        const b = Math.min(c.seg.end, a + len);
        if (b - a >= 0.4 && isFree(c.seg.assetId, a, b)) {
          add(c, a, b);
          progress = true;
          break;
        }
      }
    }
  }

  return { shots, texts: [], title: `${ctx.preset.label} edit` };
}
