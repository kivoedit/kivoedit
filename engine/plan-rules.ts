import { candidates, desiredLength, shotFromSegment, speechSpans, subjectAt, windowFor, type Candidate, type DraftPlan, type PlanContext } from "./plan-common";
import type { Shot, Word } from "./types";
import { overlap } from "./util";

/**
 * On-screen text the user asked for in their own words, for edits made without the AI:
 * `Add "DAY 47" at the start`, `hook: leg day`, `text: easy dinner`. Returns null when there is none.
 */
export function hookFromNote(note: string | undefined): string | null {
  if (!note) return null;
  // Quoted words count only when the note asks for text ("add/show/write … 'X'"), not for emphasis ("make it "cinematic"").
  const asksForText = /\b(add|show|put|write|text|hook|title|headline|say|saying|caption|overlay)\b/i.test(note);
  const quoted = asksForText ? note.match(/["“”]([^"“”]{2,48})["“”]/) : null;
  const labelled = note.match(/\b(?:hook|text|title|headline)\s*[:=-]\s*([^\n.;]{2,48})/i);
  const text = (quoted?.[1] ?? labelled?.[1] ?? "").trim();
  return text ? text.replace(/\s+/g, " ") : null;
}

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

/**
 * Hesitation sounds that mean nothing wherever they occur, in the languages people talk to camera in most (never real
 * words: "este", "like", "matlab" stay). The AI planner adds the ones it hears in each transcript (plan-speech.ts).
 */
const FILLERS = new Set(
  (
    "um uh uhm umm ummm erm ah ahh hmm hmmm mm mmm mhm uhh ehm ehh emm " + // English, and shared ("er" is German for "he")
    "euh heu äh ähm öhm hm mmh " + // French, German, Italian
    "अं उम उम्म हम्म अम्म " + // Hindi
    "えー えーと えっと あー うーん 嗯 呃 额 음 으음 э эм ээ ммм" // Japanese, Chinese, Korean, Russian
  ).split(" "),
);
/** A word as the filler lists see it: lower case, letters (with their accents and vowel signs) and digits only. */
export const fillerToken = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}'-]/gu, "");
/** A filler on its own ("um", "uh", "hmm", "äh"): always safe to cut. Words that are fillers only sometimes ("like") are not. */
export const isFillerWord = (text: string) => FILLERS.has(fillerToken(text));

/** Longest a talking-head shot runs before KivoEdit cuts to a new framing (keeps energy up on long takes). */
const MAX_TALK_SHOT = 5.5;

/**
 * Split a run of back-to-back words/phrase pieces into shots of at most MAX_TALK_SHOT seconds, cutting only
 * between pieces and preferring the widest gap, so no word is ever clipped.
 */
function splitRun(run: Word[]): Word[][] {
  const len = run[run.length - 1]!.end - run[0]!.start;
  if (len <= MAX_TALK_SHOT || run.length < 2) return [run];
  let best = -1;
  let bestScore = -Infinity;
  for (let i = 1; i < run.length; i++) {
    const left = run[i - 1]!.end - run[0]!.start;
    const right = run[run.length - 1]!.end - run[i]!.start;
    if (left < 1.6 || right < 1.6) continue;
    const gap = run[i]!.start - run[i - 1]!.end;
    // Prefer cuts near the middle, at real gaps, and after sentence ends.
    const score = -Math.abs(left - right) / len + gap * 4 + (/[.!?,]$/.test(run[i - 1]!.text) ? 0.6 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  if (best === -1) return [run];
  return [...splitRun(run.slice(0, best)), ...splitRun(run.slice(best))];
}

/**
 * Talking-head edit: keep every spoken phrase in order, cut out pauses (> 0.38 s) and filler words,
 * and alternate a slight punch-in so the jump cuts feel intentional.
 */
function planJumpCuts(ctx: PlanContext): DraftPlan | null {
  const target = ctx.options.length;
  const shots: Shot[] = [];
  let total = 0;
  for (const asset of ctx.assets) {
    if (total >= target) break;
    // Words when there's a transcript; else spoken phrases found from the audio (cut at pauses, no filler removal).
    total += jumpCut(ctx, asset.id, speechSpans(ctx, asset.id), shots, target - total);
  }
  return shots.length ? { shots, texts: [], title: "Talking head edit", jumpCut: true } : null;
}

/**
 * Jump-cut one stretch of speech into `shots`: drop filler words and pauses (> 0.38 s), split long runs at natural
 * gaps, and alternate a punch-in so the cuts feel intentional. `bounds` keeps the padding off neighbouring words
 * (used when cutting single sentences). Returns the seconds added; stops once `budget` is used up.
 */
export function jumpCut(ctx: PlanContext, assetId: string, words: Word[], shots: Shot[], budget = Infinity, bounds?: [number, number], fillers?: ReadonlySet<string>): number {
  const asset = ctx.assets.find((a) => a.id === assetId);
  if (!asset) return 0;
  const level = ctx.options.animation;
  const lo = Math.max(0, bounds?.[0] ?? 0);
  const hi = Math.min(asset.duration, bounds?.[1] ?? asset.duration);
  let added = 0;
  let runs = 0;
  let run: Word[] = [];
  const flush = () => {
    if (!run.length || added >= budget) {
      run = [];
      return;
    }
    const pieces = splitRun(run);
    pieces.forEach((piece, k) => {
      if (added >= budget) return;
      // Pieces of one run are back to back: no padding between them, so the speech stays continuous.
      const a = k === 0 ? Math.max(lo, piece[0]!.start - 0.08) : piece[0]!.start;
      const b = k === pieces.length - 1 ? Math.min(hi, piece[piece.length - 1]!.end + 0.14) : pieces[k + 1]![0]!.start;
      const excluded = ctx.options.exclude.some((x) => x.assetId === asset.id && overlap(x.start, x.end, a, b) > 0.5 * (b - a));
      if (b - a < 0.35 || excluded) return;
      const { cx, cy } = subjectAt(ctx, asset.id, (a + b) / 2);
      const odd = shots.length % 2 === 1;
      // Framing changes on the cuts, and not in a fixed two-step: a punch every other shot, and the shots between them
      // push in or pull out when they're long enough to show it (on max always moving, on medium one in two).
      const n = shots.length;
      const between = b - a > 1.2 ? (n % 4 === 0 ? "zoom_in" : "zoom_out") : "none";
      const effect = level === "minimal" ? (odd && k > 0 ? "punch_in" : "none") : odd ? "punch_in" : level === "max" || n % 4 === 2 ? between : "none";
      // A new thought after a pause opens on a zoom-through every third time (max) or fifth (medium): the move plays
      // through the cut with motion blur (engine/motion.ts), as an editor marks a new section.
      const every = level === "max" ? 3 : level === "medium" ? 5 : 0;
      const section = k === 0 && n > 0 && every > 0 && runs % every === every - 1;
      shots.push({ assetId: asset.id, in: a, out: b, speed: 1, cx, cy, effect, strength: { minimal: 0.3, medium: 0.6, max: 0.9 }[level], transitionIn: section ? "zoom" : "cut", keepAudio: true });
      added += b - a;
    });
    runs++;
    run = [];
  };
  for (const w of words) {
    const token = fillerToken(w.text);
    if (FILLERS.has(token) || fillers?.has(token)) {
      flush();
      continue;
    }
    const prev = run[run.length - 1];
    if (prev && w.start - prev.end > 0.38) flush();
    run.push(w);
  }
  flush();
  return added;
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
    const words = speechSpans(ctx, asset.id);
    // Split points: gaps between words (or spoken phrases), else every ~3.5 s.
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
        strength: { minimal: 0.25, medium: 0.5, max: 0.8 }[level],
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
/**
 * One slow-motion highlight for energetic and cinematic edits — only on high-frame-rate footage (≥ 48 fps), where
 * slowing down stays smooth. Picks a mid-edit shot without speech and pushes in slowly while it plays.
 */
function addSlowMo(ctx: PlanContext, plan: DraftPlan) {
  if (plan.jumpCut || ctx.options.animation === "minimal" || !["hype", "fitness", "cinematic"].includes(ctx.options.vibe)) return;
  const fps = (id: string) => ctx.assets.find((a) => a.id === id)?.fps ?? 30;
  const options = plan.shots.map((s, i) => i).filter((i) => i > 0 && i < plan.shots.length - 1 && !plan.shots[i]!.keepAudio && fps(plan.shots[i]!.assetId) >= 48 && plan.shots[i]!.out - plan.shots[i]!.in >= 0.7);
  if (!options.length) return;
  const i = options[Math.floor(options.length / 2)]!;
  plan.shots[i] = { ...plan.shots[i]!, speed: ctx.options.vibe === "cinematic" ? 0.6 : 0.5, effect: "zoom_in", strength: 0.6 };
}

export function planRules(ctx: PlanContext): DraftPlan {
  const plan = planRulesInner(ctx);
  addSlowMo(ctx, plan);
  const hook = hookFromNote(ctx.options.note);
  if (hook && !plan.texts.length && ctx.options.graphics !== "off") plan.texts = [{ text: hook, start: 0, end: 2.4 }];
  return plan;
}

function planRulesInner(ctx: PlanContext): DraftPlan {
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
