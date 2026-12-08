import { introWindow } from "./intro";
import type { SfxEvent } from "./sfx";
import { isCategory, type Intensity, type SoundCategory } from "./sfx-catalog";
import { shotDuration, VELOCITY, type EDL, type Transition, type Vibe, type Word } from "./types";

/** Where a velocity shot drops into slow motion (fraction of its time on screen): the end of its fast pieces. */
const VELOCITY_SLAM = VELOCITY.slice(0, -1).reduce((s, p) => s + p.frac, 0);

/**
 * The sound designer: decides which effect goes where, the way an editor would. The rule the best editors (and
 * OpusClip, Submagic, CapCut) follow: a sound belongs to something that happens on screen (a cut, a zoom, a B-roll
 * cutaway, text or an emoji appearing, a number landing) or to a word worth underlining ("money", "photo",
 * "deadline"), never wallpaper. Then it thins the result: structure first, decoration last, nothing stacked.
 */

interface Palette {
  intensity: Intensity;
  hook: SoundCategory[];
  cut: Partial<Record<Transition, SoundCategory>>;
  emphasis: SoundCategory;
  callout: SoundCategory;
  number: SoundCategory;
  list: SoundCategory;
  emoji: SoundCategory;
  zoom: { punch: SoundCategory; push: SoundCategory };
  broll: SoundCategory;
  cta: SoundCategory;
  /** A riser into a bass drop on the first strong beat after the hook (music edits). */
  drop: boolean;
  /** Cartoon sounds allowed (boing, record scratch, slide whistle). */
  playful: boolean;
  /** Seconds between word-triggered sounds (0 = none). */
  contextual: number;
  /** dB on the whole effects bus. */
  bus: number;
  /** Most effects per second of video (thinning keeps the most important). */
  density: number;
}

const CUTS_HARD: Palette["cut"] = { whip: "whoosh", zoom: "whoosh", flash: "impact", glitch: "glitch", dip: "swell", blur: "whoosh", leak: "shine" };

export const PALETTES: Record<Vibe, Palette> = {
  hype: { intensity: "hard", hook: ["impact", "whoosh"], cut: CUTS_HARD, emphasis: "boom", callout: "swoosh", number: "countup", list: "step", emoji: "pop", zoom: { punch: "impact", push: "whoosh-deep" }, broll: "whoosh", cta: "notify", drop: true, playful: false, contextual: 6, bus: 2.5, density: 0.9 },
  fitness: { intensity: "hard", hook: ["impact", "whoosh"], cut: CUTS_HARD, emphasis: "boom", callout: "swoosh", number: "countup", list: "step", emoji: "pop", zoom: { punch: "impact", push: "whoosh-deep" }, broll: "whoosh", cta: "notify", drop: true, playful: false, contextual: 6, bus: 2.5, density: 0.9 },
  funny: { intensity: "medium", hook: ["pop"], cut: { whip: "swoosh", zoom: "swoosh", flash: "pop", glitch: "glitch", dip: "swell", blur: "swoosh", leak: "shine" }, emphasis: "boing", callout: "pop", number: "countup", list: "step", emoji: "bubble", zoom: { punch: "zoom-in", push: "swoosh" }, broll: "swoosh", cta: "notify", drop: false, playful: true, contextual: 4, bus: 2, density: 0.75 },
  cinematic: { intensity: "medium", hook: ["whoosh-deep"], cut: { whip: "whoosh-deep", zoom: "whoosh-deep", flash: "impact", glitch: "glitch", dip: "swell", blur: "whoosh-deep", leak: "shine" }, emphasis: "boom", callout: "swoosh", number: "countup", list: "step", emoji: "pop", zoom: { punch: "whoosh-deep", push: "whoosh-deep" }, broll: "whoosh-deep", cta: "sting", drop: false, playful: false, contextual: 0, bus: 0.5, density: 0.5 },
  aesthetic: { intensity: "soft", hook: ["shine"], cut: { whip: "swoosh", zoom: "swoosh", flash: "shine", glitch: "swoosh", dip: "swell", blur: "swoosh", leak: "shine" }, emphasis: "chime", callout: "swipe", number: "chime", list: "step", emoji: "bubble", zoom: { punch: "swoosh", push: "swoosh" }, broll: "swoosh", cta: "chime", drop: false, playful: false, contextual: 0, bus: -0.5, density: 0.45 },
  vlog: { intensity: "medium", hook: ["whoosh", "pop"], cut: { whip: "whoosh", zoom: "whoosh", flash: "shutter", glitch: "glitch", dip: "swell", blur: "whoosh", leak: "shine" }, emphasis: "impact", callout: "swoosh", number: "countup", list: "step", emoji: "pop", zoom: { punch: "zoom-in", push: "whoosh" }, broll: "swoosh", cta: "notify", drop: false, playful: true, contextual: 5, bus: 2, density: 0.7 },
  talking: { intensity: "medium", hook: ["whoosh", "pop"], cut: { whip: "whoosh", zoom: "whoosh", flash: "impact", glitch: "glitch", dip: "swell", blur: "whoosh", leak: "shine" }, emphasis: "boom", callout: "swoosh", number: "countup", list: "step", emoji: "pop", zoom: { punch: "zoom-in", push: "whoosh" }, broll: "swoosh", cta: "notify", drop: false, playful: false, contextual: 5, bus: 2, density: 0.7 },
};

/* ---------------- words worth a sound ---------------- */

/**
 * A word that names something with a sound of its own gets it, once in a while. Kept to specific words: "time",
 * "right" or "up" would fire in every sentence.
 */
const LEXICON: Array<{ kind: SoundCategory; re: RegExp; playful?: boolean }> = [
  { kind: "cash", re: /^(money|cash|dollars?|bucks|paid|paycheck|salary|profits?|revenue|income|rich|millionaires?|billionaires?|rupees?|lakhs?|crores?|grand|sales?|sold)$/ },
  { kind: "coin", re: /^(coins?|cents?|pennies|penny|savings?|cheap|discount|budget|invest(ed|ing|ment)?)$/ },
  { kind: "shutter", re: /^(photos?|pictures?|camera|cameras|selfies?|snapshot|photographer|photography|shoot(ing)?)$/ },
  { kind: "phone", re: /^(phone|phones|calls?|calling|ringing|vibrat(e|ing))$/ },
  { kind: "notify", re: /^(texts?|texted|messages?|messaged|dms?|notifications?|inbox|emails?|emailed)$/ },
  { kind: "clock", re: /^(deadline|deadlines|clock|minutes|hours|timer|countdown|hurry|late|overtime)$/ },
  { kind: "typing", re: /^(typ(e|ed|ing)|keyboard|coding|code|programming|wrote|writing|script)$/ },
  { kind: "boom", re: /^(boom|explod(e|ed|es|ing)|explosion|bomb|insane|mind-?blow(ing|n)?|massive|huge|crazy)$/ },
  { kind: "error", re: /^(wrong|fail(ed|s|ure)?|mistakes?|errors?|nope|worst|broke|ruined|disaster)$/ },
  { kind: "success", re: /^(correct|nailed|perfect|solved|success|successful|achieved|unlocked|approved|accepted)$/ },
  { kind: "celebrate", re: /^(win|wins|won|winner|winning|victory|champions?|celebrat(e|ed|ion)|party|congrats|congratulations|birthday)$/ },
  { kind: "chime", re: /^(magic|magical|sparkl(e|ing)|shiny|glow(ing)?|beautiful|gorgeous|stunning|dream|dreams)$/ },
  { kind: "ding", re: /^(idea|ideas|realized|realised|aha|genius|lightbulb|figured)$/ },
  { kind: "whoosh", re: /^(fast|faster|quick|quickly|speed|rushed|instantly|flew|flying|zoom(ed)?)$/ },
  { kind: "grow", re: /^(grow|growth|growing|grew|increase[ds]?|doubled?|tripled?|skyrocket(ed)?|boost(ed)?|scal(e|ed|ing))$/ },
  { kind: "fall", re: /^(drop(ped)?|fell|falling|crash(ed)?|decline[ds]?|plummet(ed)?|collapsed?)$/ },
  { kind: "tech", re: /^(ai|robot|robots|technology|tech|software|algorithm|data|digital|internet|chatgpt|claude|gemini|computer|automation|automated)$/ },
  { kind: "power-up", re: /^(launch(ed)?|started|start-?up|startup|activated|unleash(ed)?)$/ },
  { kind: "lock", re: /^(secret|secrets|locked|private|secure|security|password|hidden)$/ },
  { kind: "splash", re: /^(water|drink|pour(ed)?|ocean|swim(ming)?|pool|rain)$/ },
  { kind: "page", re: /^(book|books|reading|pages?|study(ing)?|notes|journal)$/ },
  { kind: "scissors", re: /^(scissors|snip|trimmed)$/ },
  { kind: "heartbeat", re: /^(heart|nervous|scared|anxious|anxiety|terrified|heartbeat)$/ },
  { kind: "click", re: /^(click(ed)?|tap(ped)?|button|link|subscribe)$/ },
  { kind: "impact", re: /^(punch(ed)?|smash(ed)?|slam(med)?|knock(ed)?|hit)$/ },
  { kind: "applause", re: /^(applause|clapp?ing|audience|crowd|cheer(ed|ing)?)$/ },
  { kind: "check", re: /^(checklist|checked|done|completed?|finished)$/ },
  { kind: "scratch", re: /^(wait|plot-?twist|hold-?up|record-?scratch)$/, playful: true },
  { kind: "boing", re: /^(bounce[ds]?|jump(ed)?|spring)$/, playful: true },
  { kind: "slide-down", re: /^(oops|whoops|uh-?oh)$/, playful: true },
];

const clean = (w: string) =>
  w
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/^[^\p{L}\p{N}$₹]+|[^\p{L}\p{N}]+$/gu, "");

/** The sound a word would get, if any (money amounts like "$5,000" count as money). */
export function wordSound(word: string, playful = true): SoundCategory | null {
  const w = clean(word);
  if (!w || w.length < 2) return null;
  if (/^[$₹€£]\d/.test(w) || /^\d[\d,.]*(k|m|grand|bucks)$/.test(w)) return "cash";
  for (const e of LEXICON) if ((playful || !e.playful) && e.re.test(w)) return e.kind;
  return null;
}

/** Spans where someone speaks (gaps under 0.3 s joined). */
export function speechSpans(words: Word[]): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const w of [...words].sort((a, b) => a.start - b.start)) {
    const last = out[out.length - 1];
    if (last && w.start - last[1] < 0.3) last[1] = Math.max(last[1], w.end);
    else out.push([w.start, w.end]);
  }
  return out;
}

export interface SoundDesignInput {
  edl: EDL;
  /** Sounds a designed look brings for the beats it draws (engine/design.ts designSfx). */
  lookEvents?: SfxEvent[];
}

const vibeOf = (edl: EDL): Vibe => edl.vibe ?? (edl.talking ? "talking" : "hype");

/** Every effect for an edit, placed and thinned. */
export function designSound({ edl, lookEvents }: SoundDesignInput): SfxEvent[] {
  const p = PALETTES[vibeOf(edl)];
  const D = edl.duration;
  const ev: SfxEvent[] = [];
  const add = (e: SfxEvent) => {
    if (e.t >= -0.05 && e.t < D - 0.05) ev.push({ intensity: p.intensity, ...e });
  };

  // 1. Cuts with a transition get a sound whose peak lands on the cut. Plain cuts stay quiet.
  let t = 0;
  edl.shots.forEach((s, i) => {
    if (i > 0) {
      const kind = p.cut[s.transitionIn];
      if (kind) add({ t, kind, priority: 3, why: `${s.transitionIn} transition` });
    }
    // A velocity ramp lands with a deep hit where the shot drops into slow motion.
    if (s.velocity) add({ t: t + shotDuration(s) * VELOCITY_SLAM, kind: "whoosh-deep", priority: 2, intensity: "medium", why: "velocity ramp into slow motion" });
    t += shotDuration(s);
  });

  // 1b. Character intro: a hit and a camera shutter as the picture freezes (the title slams in with them), and a rush
  //     of air as it plays on.
  const intro = introWindow(edl);
  if (intro) {
    add({ t: intro.start, kind: "impact", priority: 3.5, gain: 1.1, why: "character intro: the freeze" });
    add({ t: intro.start + 0.01, kind: "shutter", priority: 3.5, intensity: "medium", gain: 0.75, why: "character intro: freeze frame" });
    add({ t: intro.end, kind: "whoosh", priority: 3, why: "character intro: plays on" });
  }

  // 2. Graphics. A designed look draws its own and brings its own sounds.
  const look = Boolean(lookEvents);
  for (const g of look ? [] : (edl.graphics ?? [])) {
    // The intro's title lands with the intro's own sounds.
    if (intro && g.type === "hook" && g.start >= intro.start - 0.2 && g.start < intro.end) continue;
    switch (g.type) {
      case "hook":
        p.hook.forEach((kind, k) => add({ t: g.start + (k === 0 ? 0 : 0.02), kind, priority: 3, gain: k === 0 ? 1 : 0.7, why: "hook title" }));
        break;
      case "callout":
        add({ t: g.start, kind: p.callout, priority: 2, intensity: "soft", why: "label" });
        break;
      case "number": {
        const count = Math.min(0.55, (g.end - g.start) * 0.4);
        if (p.number === "countup") {
          add({ t: g.start, kind: "countup", span: count, priority: 2, why: "number counting up" });
          add({ t: g.start + count, kind: "number-land", priority: 2, why: "number lands" });
        } else add({ t: g.start + count, kind: p.number, priority: 2, why: "number" });
        break;
      }
      case "list": {
        const items = g.items ?? [];
        const gap = Math.min(0.5, Math.max(0.25, (g.end - g.start - 1) / Math.max(1, items.length)));
        items.forEach((_, i) => add({ t: g.start + 0.3 + i * gap, kind: p.list, index: i, priority: 2, why: `list item ${i + 1}` }));
        break;
      }
      case "emphasis":
        add({ t: g.start, kind: p.emphasis, priority: 2, why: "emphasis word" });
        break;
      case "cta":
        add({ t: g.start, kind: p.cta, priority: 2, why: "call to action" });
        break;
    }
  }
  for (const e of lookEvents ?? []) add({ priority: 2, ...e });

  // 3. Zooms: a punch lands with a hit, a slow push gets a soft rush of air.
  for (const z of edl.zooms ?? []) {
    const punch = z.style === "punch";
    const at = punch ? z.start + 0.1 : z.start + 0.35;
    add({ t: at, kind: punch ? p.zoom.punch : p.zoom.push, intensity: z.scale >= 1.2 ? p.intensity : "soft", priority: 2, why: `zoom${z.word ? ` on "${z.word}"` : ""}` });
  }

  // 4. Emojis pop in with a light pop; B-roll cutaways come in on a swoosh.
  for (const e of edl.emojis ?? []) add({ t: e.start + 0.04, kind: p.emoji, intensity: "soft", priority: 1.5, gain: 0.85, why: `emoji ${e.emoji}` });
  for (const b of edl.broll ?? []) add({ t: b.start, kind: p.broll, priority: 2.5, why: `B-roll: ${b.query}` });

  // 5. The drop: on music edits, a riser into a bass hit on the first strong beat after the hook (after a Character
  //    intro, on the beat it plays on from: the riser builds through the hold).
  if (p.drop && edl.music && edl.beats?.length) {
    const beat = intro ? intro.end : edl.beats.find((b) => b >= 1.8 && b <= 4.5);
    if (beat !== undefined) {
      add({ t: beat, kind: "riser", span: Math.min(2, beat - 0.2), priority: 3, intensity: "medium", gain: 0.85, why: "build into the drop" });
      add({ t: beat, kind: "bass-drop", priority: 3, why: "the drop" });
    }
  }

  // 6. Words with a sound of their own, every few seconds at most.
  if (p.contextual > 0) {
    let last = -Infinity;
    for (const w of edl.words ?? []) {
      if (w.start < 1.2 || w.start - last < p.contextual) continue;
      const kind = wordSound(w.text, p.playful);
      if (!kind) continue;
      add({ t: w.start + 0.03, kind, priority: 1, intensity: "soft", gain: 0.9, why: `said "${clean(w.text)}"` });
      last = w.start;
    }
  }

  // 7. Sounds the user asked for: the library sound any word of the description names, else a pop.
  for (const c of edl.sounds ?? []) {
    const named = (c.prompt ?? "")
      .split(/\s+/)
      .map((w) => wordSound(w))
      .find((k): k is SoundCategory => Boolean(k));
    const kind = isCategory(c.kind) ? c.kind : (named ?? "pop");
    add({ t: c.t, kind, priority: 1.5, why: c.prompt ? `asked for: ${c.prompt}` : `asked for: ${kind}` });
  }

  return thin(ev, D, p.density);
}

/** Structure first, then graphics, then decoration; nothing closer than a beat apart unless both are structure. */
export function thin(events: SfxEvent[], duration: number, density: number): SfxEvent[] {
  const ranked = [...events].sort((a, b) => (b.priority ?? 1) - (a.priority ?? 1) || a.t - b.t);
  const keep: SfxEvent[] = [];
  const max = Math.max(4, Math.round(duration * density));
  for (const e of ranked) {
    const pe = e.priority ?? 1;
    const clash = keep.some((k) => {
      const pk = k.priority ?? 1;
      // Layers planned together (a hook's hit + whoosh, a riser into its drop, list steps) may share a moment.
      if (pk >= 3 && pe >= 3) return false;
      if (k.kind === "countup" || e.kind === "countup") return Math.abs(k.t - e.t) < 0.12 && k.kind === e.kind;
      if (k.kind === "step" && e.kind === "step") return false;
      const gap = Math.min(pk, pe) <= 1 ? 0.7 : 0.22;
      return Math.abs(k.t - e.t) < gap;
    });
    if (clash) continue;
    if (keep.length >= max && pe < 3) continue;
    keep.push(e);
  }
  return keep.sort((a, b) => a.t - b.t);
}

/** Older callers: the effects for an edit without a designed look. */
export function sfxEvents(edl: EDL, opts: { graphics?: boolean } = {}): SfxEvent[] {
  return designSound({ edl: opts.graphics === false ? { ...edl, graphics: [] } : edl });
}
