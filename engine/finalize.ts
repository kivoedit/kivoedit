import { endingMin, maxHold, pinGraphics, placeGraphics, shotFlow, storySlot } from "./flow";
import { offShape, type DraftPlan, type PlanContext } from "./plan-common";
import { allowedEffects, allowedTransitions, GRADES, LOOKS } from "./presets";
import { fillBeats, sequenceBeats } from "./beats";
import { INTRO_ROOM, introWindow, placeIntro } from "./intro";
import { timelineWords } from "./captions";
import { rulesGraphics, sanitizeGraphics } from "./graphics";
import { dedupeGraphics, FX } from "./quality";
import { shotDuration, VELOCITY_GAIN, type EDL, type EditOptions, type Graphic, type MusicChoice, type Shot } from "./types";
import { outputSize } from "./derive";
import { clamp, overlap, round3 } from "./num";

const MIN_SHOT = 0.35;

/** The colour of the Beat outline and the Clone trail, matched to the grade (white when there's none). */
const NEON: Record<NonNullable<EditOptions["fx"]["grade"]> | "none", string> = { teal: "#3CF2FF", punch: "#FF2D55", neon: "#FF3DF2", film: "#FFD08A", mono: "#FFFFFF", none: "#FFFFFF" };

/** Output pixel size: the short side is 1080 (or 720) for every aspect ratio. */
/** Output size for an aspect and resolution (engine/derive.ts, shared with the editor's preview). */
export { outputSize };

/**
 * Turn any draft (AI or rules) into a safe, renderable EDL:
 * clamp times, enforce allowed effects, remove duplicate footage, snap cuts to the beat, hit the target length.
 * The AI can be wrong; this function is why a bad AI answer never produces a broken video.
 */
export function finalizeEdl(draft: DraftPlan, ctx: PlanContext, planner: "ai" | "rules", fillers: Shot[], music: MusicChoice | null): EDL {
  const { options, preset } = ctx;
  const assets = new Map(ctx.assets.map((a) => [a.id, a]));
  const effects = new Set(allowedEffects(preset, options.animation));
  const transitions = new Set(allowedTransitions(preset, options.animation));
  const target = options.length;

  // 1. Sanitize each shot.
  const used: Array<{ assetId: string; a: number; b: number }> = [];
  const isDuplicate = (s: Shot) => used.some((u) => u.assetId === s.assetId && overlap(u.a, u.b, s.in, s.out) > 0.5 * (s.out - s.in));
  const sanitize = (raw: Shot): Shot | null => {
    const asset = assets.get(raw.assetId);
    if (!asset) return null;
    const s: Shot = { ...raw };
    s.in = clamp(s.in, 0, asset.duration);
    s.out = clamp(s.out, 0, asset.duration);
    s.speed = clamp(s.speed || 1, 0.5, 2);
    if (shotDuration(s) < MIN_SHOT) return null;
    if (!effects.has(s.effect)) s.effect = "none";
    if (!transitions.has(s.transitionIn)) s.transitionIn = "cut";
    if (s.fit !== "blur" || !offShape(asset, options.aspect)) delete s.fit;
    // A Character intro is placed afresh on every plan (step 4c).
    delete s.intro;
    if (isDuplicate(s)) return null;
    return s;
  };

  let shots: Shot[] = [];
  for (const raw of draft.shots) {
    const s = sanitize(raw);
    if (!s) continue;
    shots.push(s);
    used.push({ assetId: s.assetId, a: s.in, b: s.out });
  }

  // 1b. Shot flow (engine/flow.ts): no stutter cuts inside one take, no shot hogging the screen. Talking edits cut
  //     on words and "keep my cut" edits are the user's own, so both are left exactly as planned.
  const flowOn = !draft.jumpCut && !options.keepCut;
  const story = preset.order === "story";
  const recorded = new Map(ctx.assets.map((a, i) => [a.id, i]));
  const flow = (list: Shot[]) => (flowOn ? shotFlow(list, ctx, { story, hold: maxHold(ctx), recorded: options.note?.trim() ? undefined : recorded }) : list);
  const remember = () => used.splice(0, used.length, ...shots.map((s) => ({ assetId: s.assetId, a: s.in, b: s.out })));
  shots = flow(shots);
  remember();

  // 2. Too short? Add unused filler shots from the rule-based plan (story edits slot them in where they were filmed).
  //    The flow pass can shorten the edit (long holds trimmed), so filling runs again while fillers are left.
  const assetOrder = new Map(ctx.assets.map((a, i) => [a.id, i]));
  let total = shots.reduce((sum, s) => sum + shotDuration(s), 0);
  for (let round = 0; round < 3 && total < target - 0.5; round++) {
    let added = false;
    for (const f of fillers) {
      if (total >= target - 0.5) break;
      const s = sanitize(f);
      if (!s) continue;
      // Story edits slot a filler in where it was filmed; montages put it before the planned closing shot.
      if (story && shots.length) shots.splice(storySlot(shots, s, assetOrder), 0, s);
      else if (flowOn && shots.length > 1) shots.splice(shots.length - 1, 0, s);
      else shots.push(s);
      used.push({ assetId: s.assetId, a: s.in, b: s.out });
      total += shotDuration(s);
      added = true;
    }
    if (!added) break;
    shots = flow(shots);
    remember();
    total = shots.reduce((sum, s) => sum + shotDuration(s), 0);
  }
  if (!shots.length) throw new Error("The edit plan had no usable shots.");

  // 2b. Character intro (a template effect): the opening shot freezes for a moment, so it needs about INTRO_ROOM
  //     seconds on screen. It grows into footage no other shot shows, after it first, then before it. (The hold has no
  //     footage of its own: the last seconds of the shot's footage are simply never shown.) Step 4 trims the end of
  //     the edit to make up the length.
  const introOn = options.fx.intro && flowOn;
  if (introOn) {
    const s0 = shots[0]!;
    const asset = assets.get(s0.assetId)!;
    const need = (INTRO_ROOM - shotDuration(s0)) * s0.speed;
    if (need > 0) {
      const same = shots.filter((s) => s !== s0 && s.assetId === s0.assetId);
      const next = Math.min(asset.duration, ...same.filter((s) => s.in >= s0.out - 0.01).map((s) => s.in));
      const prev = Math.max(0, ...same.filter((s) => s.out <= s0.in + 0.01).map((s) => s.out));
      const after = clamp(next - s0.out, 0, need);
      s0.out += after;
      s0.in -= clamp(s0.in - prev, 0, need - after);
      remember();
    }
  }

  // 3. Snap every cut to the nearest beat (music only). Speech shots are only ever extended, never cut short.
  if (ctx.beats && ctx.beatInterval && !draft.jumpCut) {
    const tol = Math.max(0.2, 0.6 * ctx.beatInterval);
    let t = 0;
    for (const s of shots) {
      const asset = assets.get(s.assetId)!;
      const dur = shotDuration(s);
      const end = t + dur;
      let best: number | null = null;
      for (const bt of ctx.beats) {
        if (bt <= t + MIN_SHOT) continue;
        if (best === null || Math.abs(bt - end) < Math.abs(best - end)) best = bt;
        if (bt > end + tol) break;
      }
      if (best !== null && Math.abs(best - end) <= tol) {
        const newDur = best - t;
        const speechShot = s.keepAudio && preset.keepSpeech;
        if (!(speechShot && newDur < dur)) {
          const newOut = s.in + newDur * s.speed;
          if (newOut <= asset.duration) s.out = newOut;
          // Slide the start earlier only for non-speech shots (sliding speech would add half-words / repeat footage).
          else if (!speechShot && asset.duration - newDur * s.speed >= 0) {
            s.in = asset.duration - newDur * s.speed;
            s.out = asset.duration;
          }
        }
      }
      t += shotDuration(s);
    }
  }

  // 3b. Snapping can shave a little off each shot; the closing shot holds a moment longer to make up the length.
  total = shots.reduce((sum, s) => sum + shotDuration(s), 0);
  if (flowOn && total < target - 0.3) {
    const last = shots[shots.length - 1]!;
    // Only into footage no other shot shows.
    const nextUsed = Math.min(...shots.filter((s) => s !== last && s.assetId === last.assetId && s.in >= last.out - 0.01).map((s) => s.in), assets.get(last.assetId)!.duration);
    const room = (nextUsed - last.out) / last.speed;
    const add = Math.min(target - total, room, maxHold(ctx) - shotDuration(last));
    if (add > 0.05) {
      last.out += add * last.speed;
      used.push({ assetId: last.assetId, a: last.in, b: last.out });
    }
  }

  // 4. Too long? Talking edits drop whole sentences from the end. Other edits keep their planned closing shot (the
  //    payoff): whole shots just before it go first (their cuts sit on the beat, so the rest stay on it), then the
  //    closing shot is trimmed only down to endingMin, and anything left comes off the shot before it.
  total = shots.reduce((sum, s) => sum + shotDuration(s), 0);
  const trimTo = (s: Shot, seconds: number) => {
    s.out = s.in + seconds * s.speed;
  };
  if (!flowOn) {
    while (shots.length > 1 && total - shotDuration(shots[shots.length - 1]!) >= target - 0.05) {
      total -= shotDuration(shots.pop()!);
    }
    // Talking-head shots are whole phrases: never cut one mid-word to hit the exact length.
    if (total > target + 0.05 && !draft.jumpCut) {
      const last = shots[shots.length - 1]!;
      const keep = shotDuration(last) - (total - target);
      if (keep >= MIN_SHOT) trimTo(last, keep);
      else if (shots.length > 1) shots.pop();
    }
  } else {
    while (shots.length > 2 && total - shotDuration(shots[shots.length - 2]!) >= target - 0.05) {
      total -= shotDuration(shots.splice(shots.length - 2, 1)[0]!);
    }
    const last = shots[shots.length - 1]!;
    if (total > target + 0.05) {
      const fromLast = Math.min(total - target, Math.max(0, shotDuration(last) - endingMin(ctx)));
      if (fromLast > 0) {
        trimTo(last, shotDuration(last) - fromLast);
        total -= fromLast;
      }
    }
    if (total > target + 0.05 && shots.length > 1) {
      const prev = shots[shots.length - 2]!;
      const keep = shotDuration(prev) - (total - target);
      if (keep >= MIN_SHOT) trimTo(prev, keep);
      else trimTo(last, Math.max(MIN_SHOT, shotDuration(last) - (total - target)));
    }
  }

  // 4b. Velocity ramps (a template effect): each montage shot keeps its length on screen, so its cut stays on the beat,
  //     and plays VELOCITY_GAIN x as much footage: it races in, then drops into slow motion. A shot that plays its
  //     own sound, or whose clip runs out of footage, stays as it is.
  if (options.fx.velocity && !draft.jumpCut && !options.keepCut) {
    for (const s of shots) {
      // The intro's shot plays at normal speed: the freeze is its moment.
      if (s.keepAudio || s.velocity || (introOn && s === shots[0])) continue;
      const asset = assets.get(s.assetId)!;
      const D = shotDuration(s);
      if (D < 0.45) continue;
      const need = D * VELOCITY_GAIN;
      const a = s.in + need <= asset.duration - 0.02 ? s.in : asset.duration - 0.02 - need;
      if (a < 0) continue;
      Object.assign(s, { in: a, out: a + need, speed: 1, velocity: true });
    }
  }

  shots[0]!.transitionIn = "cut";
  for (const s of shots) {
    s.in = round3(s.in);
    s.out = round3(s.out);
  }
  const duration = round3(shots.reduce((sum, s) => sum + shotDuration(s), 0));

  // 4c. Character intro: the freeze, on a beat of the opening shot (it starts at 0, so its clock is the edit's).
  if (introOn) {
    const intro = placeIntro(shotDuration(shots[0]!), music && ctx.beats ? ctx.beats : undefined);
    if (intro) shots[0]!.intro = intro;
  }

  // 5. Motion graphics: AI graphics + legacy texts (as hooks), then de-cluttered. Spoken numbers become count-ups only
  //    when no AI planned the graphics (the AI labels them properly; the rules can't tell "11 labs" from a number).
  //    Overlays the planner tied to a shot follow that shot's footage to wherever the flow pass put it.
  //    A designed look puts a beat on every key phrase: the gaps the planner left are filled from the transcript and
  //    the beats play one at a time.
  const hooks: Graphic[] = draft.texts.map((x) => ({ type: "hook", start: x.start, end: x.end, text: x.text }));
  const dense = options.design !== "none" && options.graphics !== "off";
  const spoken = planner === "ai" && !dense ? [] : timelineWords({ shots }, ctx.analyses);
  const planned = flowOn ? placeGraphics(pinGraphics(draft.graphics ?? [], draft.shots), shots) : (draft.graphics ?? []);
  let pool = [...planned, ...hooks, ...rulesGraphics(duration, planner === "ai" ? [] : spoken, options.graphics)];
  if (dense) pool = sequenceBeats(fillBeats(sequenceBeats(pool), spoken, duration, options.graphics === "rich" ? 2.6 : 3.4));
  // Times are stored to the millisecond: timeline readers (the editor, agents over MCP) see 6.507, not 6.5070000000000014.
  let graphics = sanitizeGraphics(dedupeGraphics(pool), duration, options.graphics, Boolean(draft.jumpCut), dense).map((g) => ({
    ...g,
    start: round3(g.start),
    end: round3(g.type === "emphasis" ? g.end : Math.min(duration, Math.max(g.end, g.start + FX.minGraphicHoldS))),
  }));
  // The opening hook becomes the Character intro's title: it slams in as the picture freezes and leaves as it plays on.
  // Nothing else shares the screen with it.
  const hold = introWindow({ shots });
  if (hold) {
    const hook = graphics.find((g) => g.type === "hook" && g.start < 2.5);
    graphics = graphics.filter((g) => g === hook || g.type === "progress" || g.end <= hold.start || g.start >= hold.end);
    if (hook) Object.assign(hook, { start: round3(hold.start + 0.03), end: round3(hold.end - 0.02) });
  }

  const size = outputSize(options.aspect, options.resolution);
  return {
    version: 1,
    ...size,
    fps: 30,
    duration,
    shots,
    graphics,
    accent: LOOKS[options.vibe].accent,
    grade: options.colorGrade ? (options.fx.grade ? GRADES[options.fx.grade] : LOOKS[options.vibe].grade) : "",
    hookStyle: options.hookStyle ?? LOOKS[options.vibe].hook,
    ...(options.design !== "none" ? { design: options.design } : {}),
    beats: music && ctx.beats ? ctx.beats.filter((b) => b <= duration + 0.01) : undefined,
    beatPulse: options.animation === "minimal" ? 0 : LOOKS[options.vibe].beatPulse * (options.animation === "max" ? 1 : 0.6),
    ...(options.fx.flash || options.fx.shake || options.fx.letterbox || options.fx.outline || options.fx.clones
      ? {
          fx: {
            flash: options.fx.flash,
            shake: options.fx.shake,
            letterbox: options.fx.letterbox,
            ...(options.fx.outline ? { outline: true } : {}),
            ...(options.fx.clones ? { clones: true } : {}),
            ...(options.fx.outline || options.fx.clones ? { neon: NEON[options.fx.grade ?? "none"] } : {}),
          },
        }
      : {}),
    sfx: options.sfx,
    music,
    originalAudioVolume: options.music === "auto" ? preset.originalAudioVolume : 1,
    captions: options.captions,
    watermark: options.watermark,
    planner,
    title: draft.title.slice(0, 80),
    talking: Boolean(draft.jumpCut),
    vibe: options.vibe,
    ...(draft.broll?.length ? { broll: draft.broll } : {}),
    ...(draft.picks && (draft.picks.keywords.length || draft.picks.emojis.length) ? { picks: draft.picks } : {}),
    ...(draft.sounds?.length ? { sounds: draft.sounds.filter((c) => c.t >= 0 && c.t < duration) } : {}),
  };
}
