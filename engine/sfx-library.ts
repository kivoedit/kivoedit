import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "./config";
import { analyse, audibleStart, finish, loudness150, readWav, rng, writeWav, type Stereo } from "./dsp";
import { CATEGORY, INTENSITY_DB, isCategory, SOUND_CATEGORIES, type Intensity, type SoundCategory } from "./sfx-catalog";
import { DESIGNS } from "./sfx-synth";

/**
 * The sound library the effects mix draws from. Three sources fill the same categories, best first:
 *
 *  pro      assets/sfx/pro: a sound pack KivoEdit owns (commissioned with the copyright transferred, or made in-house),
 *           listed in its manifest.json
 *  kit      assets/sfx/wyzowl: SFX Kit by Wyzowl, 320 sounds, CC0 (scripts/sfx-kit.ts downloads it, checksummed),
 *           each with its sync point, loudness and how far it comes down under speech
 *  builtin  sounds designed in code (engine/sfx-synth.ts), generated once into the work dir for the categories the
 *           others don't cover: the floor that always works
 *
 * Every sound carries where its hit is (sync) and how loud it is (lufs, the kit's scale), so the mixer can place and
 * level a sound from any source the same way.
 */
export interface SoundFile {
  id: string;
  category: SoundCategory;
  file: string;
  duration: number;
  /** Seconds into the file that meet the moment (the hit, the end of a build, the start of a sequence). */
  sync: number;
  /** Loudest 150 ms, K-weighted (LUFS). */
  lufs: number;
  /** dB to come down where the sound's body overlaps speech. */
  underVoice: number;
  intensity: Intensity;
  source: "pro" | "kit" | "builtin";
  /** Playback-rate range that still sounds right (tuned sounds are [1, 1]). */
  rate: [number, number];
  /** For build-ups: the length of moment it fits (its sync point for risers, its length for runs). */
  fits: number;
}

/* ---------------- SFX Kit mapping (kit id → our category and intensity) ---------------- */

const KIT_MAP: Partial<Record<SoundCategory, string>> = {
  whoosh: "whoosh-medium-medium:m whoosh-medium-hard:h whoosh-medium-soft:s whoosh-fast-medium:m whoosh-fast-hard:h whoosh-fast-soft:s",
  "whoosh-deep": "whoosh-slow-medium:m whoosh-slow-hard:h whoosh-slow-soft:s",
  swoosh: "swish-medium:m swish-hard:h swish-soft:s zip-in-medium:m zip-in-hard:h zip-in-soft:s",
  swipe: "swipe-fast-firm:m swipe-medium-firm:m swipe-slow-firm:m swipe-fast-soft:s swipe-medium-soft:s",
  riser: "riser-1s-strong:m riser-2s-strong:m riser-4s-strong:h riser-1s-soft:s riser-2s-soft:s riser-4s-soft:s",
  swell: "reverse-whoosh-short-strong:m reverse-whoosh-medium-strong:m reverse-whoosh-long-strong:h reverse-whoosh-short-soft:s reverse-whoosh-medium-soft:s reverse-whoosh-long-soft:s",
  impact: "impact-heavy-firm:m impact-deep-firm:m impact-heavy-hard:h impact-deep-hard:h impact-heavy-soft:s impact-deep-soft:s",
  thump: "impact-medium-firm:m impact-medium-hard:h impact-medium-soft:s impact-light-firm:s impact-light-hard:s",
  boom: "boom-hit-medium:m boom-hit-strong:h boom-hit-soft:s cinematic-drum-big:h cinematic-slam-big:h cinematic-metal-big:h",
  "bass-drop": "bass-808-medium:m bass-808-short:m bass-sub-drop-short:m bass-808-long:h bass-sub-drop-medium:h",
  explosion: "cinematic-thunder-big:m cinematic-thunder-massive:h cinematic-slam-massive:h",
  pop: "pop-medium-in:m pop-large-in:h pop-small-in:s",
  bubble: "pop-medium-bubble:m pop-large-bubble:h pop-small-bubble:s",
  click: "click-mouse-medium:m click-button-medium:m click-tap-medium:m click-mouse-firm:h click-snap-medium:m click-mouse-soft:s",
  tick: "data-tick:m click-clip-medium:m click-tap-soft:s",
  typing: "keyboard-typing-quick-short:m keyboard-typing-steady-short:m keyboard-typing-quick-medium:m keyboard-typing-steady-medium:m keyboard-typing-quick-long:m",
  ding: "tone-ding-mid:m tone-ding-high:m tone-ding-low:m",
  chime: "shimmer-short-sparkle:m shimmer-medium-sparkle:m shimmer-long-sparkle:h shimmer-short-soft:s shimmer-medium-soft:s",
  shine: "shimmer-short-bright:m shimmer-medium-bright:m shimmer-long-bright:h appear-materialise:s",
  success: "notification-success-chime:m notification-success-ding-ding:m notification-success-sparkle:m notification-success-flourish:m notification-success-warm:m notification-success-bubble:m notification-success-pluck:m notification-success-fanfare:m notification-success-clear:h notification-success-soft:s",
  error: "notification-failure-knock:m notification-failure-wobble:m notification-failure-minor:m notification-error-clear:m notification-error-soft:s notification-failure-pluck:s digital-denied:h",
  notify: "notification-message-in-clear:m notification-attention-clear:m notification-alert-clear:h notification-message-in-soft:s notification-alert-soft:s notification-attention-soft:s",
  coin: "money-coin-drop:m money-coin-stack:m money-card-tap:s",
  cash: "money-register:m money-coins-pour:m money-notes:s",
  shutter: "mechanical-shutter-heavy:m mechanical-shutter-light:s",
  glitch: "digital-glitch-clear:m digital-corrupt:m digital-static:m digital-interference:m digital-scramble:h digital-glitch-subtle:s",
  laser: "digital-blip-clear:m digital-scan-clear:m digital-blip-subtle:s",
  boing: "move-spring:m move-bounce:m",
  "slide-down": "notification-failure-fall:m faller-1s-soft:s",
  applause: "celebration-applause-small:m celebration-applause-big:h",
  stamp: "props-book-close:m mechanical-latch-heavy:m",
  paper: "foley-paper-touch:m foley-paper-slide:m foley-card-slide:m props-page-turn:s",
  scribble: "writing-marker-write:m writing-scribble:m writing-marker-draw:m writing-pen-write:s",
  "zoom-in": "move-zoom-in:m",
  "zoom-out": "move-zoom-out:m",
  countup: "data-countup-short:m data-countup-medium:m data-countup-long:m",
  "number-land": "data-number-land:m",
  step: "tone-step-1:m tone-step-2:m tone-step-3:m tone-step-4:m tone-step-5:m",
  clock: "time-clock-fast:m time-stopwatch:m time-timer:m time-clock:s",
  phone: "phone-vibrate-table:m phone-vibrate-hand:s phone-ring-modern:h",
  celebrate: "celebration-popper:m celebration-confetti:s celebration-fireworks:h",
  sting: "sting-playful-short:m sting-bright-short:m sting-warm-short:m sting-tech-short:m sting-bold-short:h sting-minimal-short:s sting-airy-short:s",
  grow: "transform-grow:m data-bar-grow:m transform-inflate:s",
  fall: "faller-1s-strong:m data-decrease-short:m faller-1s-soft:s faller-2s-soft:s",
  tech: "digital-scan-clear:m digital-process-clear:m digital-hacker:h digital-process-subtle:s digital-scan-subtle:s",
  "power-up": "digital-power-up:m",
  lock: "mechanical-lock-heavy:m mechanical-lock-light:s",
  splash: "props-splash:m props-drip:s",
  page: "props-page-turn:m props-book-close:m",
  scissors: "props-scissors:m",
  check: "writing-pen-tick:m writing-marker-tick:m",
  highlight: "writing-highlighter:m",
  appear: "appear-materialise:m appear-poof:m appear-burst:h",
};

const INT: Record<string, Intensity> = { s: "soft", m: "medium", h: "hard" };

/** Every kit sound the editor uses (scripts/sfx-kit.ts downloads these). */
export const kitIds = () => [...new Set(Object.values(KIT_MAP).flatMap((v) => (v ?? "").split(/\s+/).filter(Boolean).map((e) => e.split(":")[0]!)))];

/** Categories whose sounds are played in order (list steps rise in pitch), not picked at random. */
export const ORDERED = new Set<SoundCategory>(["step"]);

interface KitRecord {
  id: string;
  file: string;
  duration: number;
  sync: { at: number };
  level: { lufs: number };
  under_voiceover_db: number;
  adapt?: { rate?: [number, number] };
  sha256?: string;
}

export const kitDir = () => path.resolve(/*turbopackIgnore: true*/ process.env.SFX_KIT_DIR || "assets/sfx/wyzowl");
export const proDir = () => path.resolve(/*turbopackIgnore: true*/ process.env.SFX_PRO_DIR || "assets/sfx/pro");

async function loadKit(): Promise<SoundFile[]> {
  const dir = kitDir();
  const manifest = path.join(dir, "sounds.json");
  if (!existsSync(manifest)) return [];
  const data = JSON.parse(await readFile(manifest, "utf8")) as { sounds?: KitRecord[] };
  const byId = new Map((data.sounds ?? []).map((s) => [s.id, s]));
  const out: SoundFile[] = [];
  for (const cat of SOUND_CATEGORIES) {
    for (const entry of (KIT_MAP[cat] ?? "").split(/\s+/).filter(Boolean)) {
      const [id, tier] = entry.split(":") as [string, string];
      const s = byId.get(id);
      if (!s) continue;
      const file = path.join(dir, s.file);
      if (!existsSync(file)) continue;
      const span = CATEGORY[cat].align === "peak" ? s.sync.at : s.duration;
      out.push({
        id: `kit:${id}`,
        category: cat,
        file,
        duration: s.duration,
        sync: s.sync.at,
        lufs: s.level.lufs,
        underVoice: s.under_voiceover_db ?? -3,
        intensity: INT[tier] ?? "medium",
        source: "kit",
        rate: s.adapt?.rate ?? [1, 1],
        fits: span,
      });
    }
  }
  return out;
}

/** A sound in our own pack, described in assets/sfx/pro/manifest.json (sync and lufs measured like the kit's). */
interface ProRecord {
  id: string;
  category: string;
  file: string;
  duration: number;
  sync: number;
  lufs: number;
  intensity?: Intensity;
  underVoice?: number;
}

async function loadPro(): Promise<SoundFile[]> {
  const manifest = path.join(proDir(), "manifest.json");
  if (!existsSync(manifest)) return [];
  const data = JSON.parse(await readFile(manifest, "utf8")) as { sounds?: ProRecord[] };
  return (data.sounds ?? [])
    .filter((s) => isCategory(s.category) && existsSync(path.join(proDir(), s.file)))
    .map((s) => ({
      id: `pro:${s.id}`,
      category: s.category as SoundCategory,
      file: path.join(proDir(), s.file),
      duration: s.duration,
      sync: s.sync,
      lufs: s.lufs,
      underVoice: s.underVoice ?? -3,
      intensity: s.intensity ?? "medium",
      source: "pro" as const,
      rate: [0.95, 1.05] as [number, number],
      fits: CATEGORY[s.category as SoundCategory].align === "peak" ? s.sync : s.duration,
    }));
}

/* ---------------- built-in sounds (generated once per machine) ---------------- */

const BUILTIN_VERSION = 1;

/** Measures a finished sound the way the kit measures its own: sync point by the category's rule, K-weighted level. */
export function measure(st: Stereo, category: SoundCategory): { sync: number; lufs: number; duration: number } {
  const a = analyse(st);
  const sync = CATEGORY[category].align === "peak" ? a.peak : audibleStart(st);
  return { sync: Math.round(sync * 1000) / 1000, lufs: Math.round(loudness150(st) * 10) / 10, duration: Math.round(a.duration * 1000) / 1000 };
}

/** The seed each built-in sound has always been made with (one per variant, in catalogue order), so a sound is the
 * same whichever categories are generated. */
function builtinSeed(category: SoundCategory, variant: number): number {
  let seed = 1;
  for (const c of SOUND_CATEGORIES) {
    if (c === category) return seed + variant;
    seed += DESIGNS[c]?.variants ?? 0;
  }
  return seed + variant;
}

/**
 * Built-in sounds for the given categories, generated once per machine and kept in the work dir. Only categories no
 * other source covers are asked for: with the kit installed that's the handful it lacks (scratch, slide-up,
 * heartbeat, drumroll, crash); without it, everything.
 */
async function loadBuiltin(categories: SoundCategory[]): Promise<SoundFile[]> {
  const dir = path.join(config.workDir, `sfx-builtin-v${BUILTIN_VERSION}`);
  await mkdir(dir, { recursive: true });
  const out: SoundFile[] = [];
  for (const cat of categories) {
    const d = DESIGNS[cat];
    if (!d) continue;
    const manifest = path.join(dir, `${cat}.json`);
    if (existsSync(manifest)) {
      const list = JSON.parse(await readFile(manifest, "utf8")) as SoundFile[];
      if (list.length && list.every((s) => existsSync(s.file))) {
        out.push(...list);
        continue;
      }
    }
    const list: SoundFile[] = [];
    for (let v = 0; v < d.variants; v++) {
      const st = finish(d.make(rng(builtinSeed(cat, v) * 7919), v));
      const m = measure(st, cat);
      const file = path.join(dir, `${cat}-${v + 1}.wav`);
      await writeWav(file, st);
      list.push({ id: `builtin:${cat}-${v + 1}`, category: cat, file, ...m, underVoice: -3, intensity: "medium", source: "builtin", rate: [0.94, 1.06], fits: CATEGORY[cat].align === "peak" ? m.sync : m.duration });
    }
    await writeFile(manifest, JSON.stringify(list, null, 1));
    out.push(...list);
  }
  return out;
}

/* ---------------- the library ---------------- */

export interface SoundLibrary {
  sounds: SoundFile[];
  byCategory: Map<SoundCategory, SoundFile[]>;
  /** How many sounds came from each source. */
  counts: Record<SoundFile["source"], number>;
}

let loading: Promise<SoundLibrary> | null = null;

/** Loaded once per process. The best source that has a category serves it; the others are not mixed in. */
export function soundLibrary(): Promise<SoundLibrary> {
  loading ??= (async () => {
    const [pro, kit] = await Promise.all([loadPro().catch(() => []), loadKit().catch(() => [])]);
    const covered = new Set([...pro, ...kit].map((s) => s.category));
    const builtin = await loadBuiltin(SOUND_CATEGORIES.filter((c) => !covered.has(c)));
    const byCategory = new Map<SoundCategory, SoundFile[]>();
    for (const source of [pro, kit, builtin]) {
      for (const s of source) {
        if (byCategory.has(s.category) && byCategory.get(s.category)![0]!.source !== s.source) continue;
        const list = byCategory.get(s.category) ?? [];
        list.push(s);
        byCategory.set(s.category, list);
      }
    }
    const sounds = [...byCategory.values()].flat();
    const counts = { pro: 0, kit: 0, builtin: 0 } as Record<SoundFile["source"], number>;
    for (const s of sounds) counts[s.source]++;
    return { sounds, byCategory, counts };
  })();
  loading.catch(() => {
    loading = null;
  });
  return loading;
}

/** For tests: forget the loaded library (after adding the kit, say). */
export function resetSoundLibrary() {
  loading = null;
}

export interface PickOptions {
  intensity?: Intensity;
  /** Length of moment to fit (risers, count-ups, typing). */
  span?: number;
  /** Position in a sequence (ORDERED categories). */
  index?: number;
  random: () => number;
  /** Sounds used recently, to avoid back-to-back repeats. */
  recent?: string[];
}

/** The sound for a category: right intensity, best fit for the moment, not the one just used. Falls back along CATEGORY[c].fallback. */
export function pickSound(lib: SoundLibrary, category: SoundCategory, o: PickOptions): SoundFile | null {
  let cat: SoundCategory | undefined = category;
  for (let hops = 0; cat && hops < 5; hops++) {
    const list = lib.byCategory.get(cat);
    if (list?.length) {
      if (ORDERED.has(cat)) return list[(o.index ?? 0) % list.length]!;
      const want = o.intensity ?? "medium";
      const ranked = [...list].sort((a, b) => score(a) - score(b));
      function score(s: SoundFile) {
        const tier = s.intensity === want ? 0 : (s.intensity === "medium" || want === "medium") ? 1 : 2.5;
        const fit = o.span ? Math.abs(Math.log(Math.max(0.05, s.fits) / Math.max(0.05, o.span))) * 2 : 0;
        const repeat = o.recent?.includes(s.id) ? 1.2 + (o.recent.indexOf(s.id) === o.recent.length - 1 ? 2 : 0) : 0;
        return tier + fit + repeat;
      }
      // Among the equally good ones, vary.
      const best = score(ranked[0]!);
      const pool = ranked.filter((s) => score(s) <= best + 0.35);
      return pool[Math.floor(o.random() * pool.length)]!;
    }
    cat = CATEGORY[cat].fallback;
  }
  return null;
}

/** Gain (dB) that brings a sound onto the kit's loudness scale for its category and intensity. */
export function levelGain(s: SoundFile, category: SoundCategory, intensity: Intensity = "medium"): number {
  // Kit sounds are already matched to each other; their intensity tiers are deliberate.
  if (s.source === "kit") return s.intensity === intensity ? 0 : Math.max(-4, Math.min(4, INTENSITY_DB[intensity] - INTENSITY_DB[s.intensity]));
  return CATEGORY[category].level + INTENSITY_DB[intensity] - s.lufs;
}

/* ---------------- decoding (cached per process) ---------------- */

const pcm = new Map<string, Promise<Stereo>>();
export function soundPcm(file: string): Promise<Stereo> {
  let p = pcm.get(file);
  if (!p) {
    p = readWav(file);
    pcm.set(file, p);
    p.catch(() => pcm.delete(file));
    if (pcm.size > 400) pcm.delete(pcm.keys().next().value!);
  }
  return p;
}
