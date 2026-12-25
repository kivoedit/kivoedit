/**
 * Diversity / anti-repeat engine (power v3, 2026-12-25).
 * Ritam's rule: every new video, new plan. The planner must never fall
 * into the same orange giant-word slope for every upload. Pure functions:
 * deterministic seed per job/topic, skill routing for AI Decides, variant
 * rotation inside a skill identity, and a plan fingerprint so a plan that
 * is too similar to the previous edit can be rejected before render.
 */
export const SKILLS = ["headline","chrome","notebook","gilded","velvet","poster","pulse","glass","archive"] as const;
export type SkillId = (typeof SKILLS)[number];
export type VideoKind = "talking"|"product"|"explainer"|"luxury"|"story"|"auto-phonk"|"gaming"|"travel"|"podcast"|"documentary"|"ad"|"fitness"|"food";

/** Stable hash seed from job/topic text (same input, same plan family). */
export function planSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) { h ^= input.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function pickVariant<T>(seed: number, salt: string, options: readonly T[]): T {
  return options[planSeed(`${seed}:${salt}`) % options.length]!;
}
/** Layout / palette / motion / caption / music rotation inside a skill. */
export function variationFor(seed: number, skill: SkillId) {
  return {
    skill,
    layout: pickVariant(seed, "layout", ["top-band","side-column","lower-third-hero","split-evidence","center-stage"] as const),
    paletteShift: pickVariant(seed, "palette", ["signature","deep","bright","mono-accent","warm","cool"] as const),
    motion: pickVariant(seed, "motion", ["whip","rise-settle","slam","drift","type-build"] as const),
    caption: pickVariant(seed, "caption", ["karaoke-bottom","boxed-bottom","minimal-bottom","impact-bottom"] as const),
    musicMood: pickVariant(seed, "music", ["energetic","chill","cinematic","electronic","phonk"] as const),
    transition: pickVariant(seed, "transition", ["whip-blur","punch-cut","flash-cut","match-cut"] as const),
  };
}
const SIGNALS: Array<[VideoKind, SkillId, string[]]> = [
  ["auto-phonk","pulse",["car","bike","motorcycle","drift","exhaust","phonk","race","supercar","wheelie"]],
  ["gaming","pulse",["game","gaming","kill","headshot","valorant","bgmi","fortnite","minecraft","stream"]],
  ["product","poster",["product","coffee","buy","offer","price","discount","shop","brand","unbox","review"]],
  ["explainer","notebook",["how","why","explain","tutorial","learn","steps","science","history","facts"]],
  ["luxury","velvet",["luxury","premium","perfume","watch","hotel","fashion","gold","royal"]],
  ["story","archive",["story","once","journey","voiceover","narration","empire","war"]],
  ["travel","glass",["travel","trip","city","mountain","beach","flight","vlog","explore"]],
  ["podcast","chrome",["podcast","interview","founder","business","money","startup","invest"]],
  ["documentary","archive",["documentary","investigation","truth","evidence","case"]],
  ["ad","gilded",["ad","advertisement","launch","sale","limited","cta","order"]],
  ["fitness","pulse",["gym","fitness","workout","muscle","training","protein"]],
  ["food","poster",["food","recipe","restaurant","taste","cooking","cafe"]],
];
/**
 * AI Decides routing: choose by video type/topic/energy, never default
 * Headline. Headline only wins for high-energy talking with no stronger
 * signal, and even then seed rotation breaks back-to-back repeats.
 */
export function chooseAutoSkill(text: string, seedInput = text, previous?: SkillId): { skill: SkillId; kind: VideoKind; variation: ReturnType<typeof variationFor> } {
  const t = text.toLowerCase();
  let best: [VideoKind, SkillId] = ["talking", "headline"]; let score = 0;
  for (const [kind, skill, words] of SIGNALS) {
    const s = words.reduce((n, w) => n + (new RegExp(`(^|[^\\p{L}\\p{N}])${w}($|[^\\p{L}\\p{N}])`, "iu").test(t) ? 1 : 0), 0);
    if (s > score) { score = s; best = [kind, skill]; }
  }
  const seed = planSeed(seedInput);
  let skill = best[1];
  if (score === 0) skill = pickVariant(seed, "auto-skill", ["poster","chrome","glass","gilded","headline","notebook"] as const);
  // A clear subject match is more important than avoiding the previous template.
  // Variation inside that template supplies a fresh treatment for a new job.
  if (score === 0 && previous && skill === previous) {
    const alt = SKILLS.filter((s) => s !== previous && s !== "archive");
    skill = pickVariant(seed, "anti-repeat", alt);
  }
  return { skill, kind: best[0], variation: variationFor(seed, skill) };
}
export interface PlanFingerprint { skill: string; layout: string; paletteShift: string; motion: string; caption: string; musicMood: string }
/** 0..1 similarity; >=0.8 means same slope, regenerate the plan. */
export function planSimilarity(a: PlanFingerprint, b: PlanFingerprint): number {
  const keys: Array<keyof PlanFingerprint> = ["skill","layout","paletteShift","motion","caption","musicMood"];
  return keys.filter((k) => a[k] === b[k]).length / keys.length;
}
export const diversityOk = (a: PlanFingerprint, b?: PlanFingerprint) => !b || planSimilarity(a, b) < 0.8;
/** Supporting graphics density: at least one per 3 thoughts / 7.5s. */
export const supportingDensityOk = (supportCount: number, thoughts: number) =>
  thoughts <= 3 ? supportCount >= 1 : supportCount >= Math.ceil(thoughts / 3);
