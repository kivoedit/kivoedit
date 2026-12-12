import { lockedHead } from "./head-lock";
import { ICONS, guessIcon, type IconName } from "./icons";
import { GILDED_SAYS, gildedBeats, gildedSfx } from "./looks/gilded";
import { VELVET_SAYS, velvetBeats, velvetSfx } from "./looks/velvet";
import { archiveBeats, archiveScenes, archiveSfx } from "./looks/archive";
import type { HeadBox } from "./segment";
import type { SfxEvent } from "./sfx";
import { DESIGNS } from "./types";
import type { CaptionStyleId, EDL, Graphic, GraphicVariant, Word } from "./types";
import { POSTER_SAYS, posterBeats, posterScenes, posterSfx } from "./looks/poster";
import { notebookBeats, notebookFrame, notebookSfx, type NotebookPage } from "./looks/notebook";
import { glassBeats, glassSfx } from "./looks/glass";
import { pulseBeats, pulseSfx } from "./looks/pulse";

/**
 * Designed looks: motion-graphics templates (our own HTML + CSS, drawn by Chrome: engine/design-page.ts) layered
 * around the person, who is cut out of the frame by the matte (engine/segment.ts) so graphics can sit behind them.
 *
 * The planner puts a beat on every key phrase (edl.graphics: hook, labels, numbers, lists, emphasis words); each look
 * turns those beats into its own designs and changes colour with each section, so something new lands every few
 * seconds:
 *
 *  headline   a giant word behind the head on every phrase, the phrase's other words in thin type sliding in above
 *             it as they're said, and the camera locked to the head (engine/head-lock.ts). Words whip in and out
 *             with a motion blur; the first of each section draws its outline, then fills, and leaves a smaller
 *             outlined echo low in front
 *  chrome     a chrome word behind the head on the key lines, with thin lines drawing around it; small captions low
 *             with the strong word in italic serif; glass chips, a crowd, steps and charts; full-screen ribbed scenes
 *  depth      giant words behind the head, one per key phrase, the fill changing with each section
 *  slam       the same giant words slammed in hard, with a hit and a tiny camera jolt
 *  gold       one gold word behind the head per key phrase, with karaoke captions
 *  halo       a glowing ring behind the head that changes colour per section; glass chips, cards, count-ups and lists
 *  studio     a studio set behind the person (one colour per section); gold headings and glass cards
 *  explainer  paper and grid behind the person; marker headings with a highlighter, sticky notes and drawn arrows
 *  ribbon     two scrolling word ribbons cross behind the person; bold slabs slam in
 *  collage    paper cut-outs behind the person, who gets a white sticker outline; ransom-note headings, torn labels
 *             and stamps
 *  poster     a new 1980s poster behind the person on every phrase, its hero word a chunky headline; tiny caps
 *             captions, script on torn paper strips, counters, numbered cards and full-screen posters; film grain,
 *             a vignette and letterbox bars (engine/looks/poster.ts)
 *  pulse      a glowing blue word repeated as a marquee behind the head on every phrase, stepping with each word said;
 *             captions on every word, the key word boxed in blue italic serif; a live pill, counters, pulse charts,
 *             numbered rows, search bars, toggles, clicks and full-screen scenes (engine/looks/pulse.ts)
 *  glass      a neon ribbon and a big italic serif word behind the head; small glass captions with the key word big in
 *             italic serif; frosted cards, numbered card stacks, a search bar typing, a toggle flipping, a cursor
 *             clicking, and full-screen scenes (engine/looks/glass.ts)
 *  archive    no person: a story film from a voiceover (engine/looks/archive.ts). A huge navy serif word or number on
 *             every phrase with a paper label, and a paper world that acts the words out: a city that builds itself,
 *             maps with pins and routes, a timeline, a pie chart, a height chart
 */

export { DESIGNS };
export type Design = (typeof DESIGNS)[number];

export interface DesignInfo {
  label: string;
  blurb: string;
  caption: CaptionStyleId;
  /**
   * Where the person must be cut out: only while a word is behind them, or the whole video. "none": nobody is cut out,
   * the look draws the whole frame over the footage (Archive, a story told by a voiceover: the picture isn't shown).
   */
  matte: "moments" | "always" | "none";
  /** Graphics the look draws (or, like the progress bar, leaves out); the rest stay in the caption layer. */
  handles: Graphic["type"][];
  /** Colour sets the look cycles through, one per section. */
  variants: number;
  /**
   * The editor's live preview can play it: the words sit over the picture there (it has no cut-out), which reads
   * right for words behind the head but not for a new background, so those looks play the last render instead.
   */
  live: boolean;
  /** The giant word's style (the Depth family, and Headline). */
  word?: "depth" | "slam" | "gold" | "headline";
  /**
   * The camera locked to the head, `zoom` times in (engine/head-lock.ts): the head stays where the words were laid out
   * around it, at the size the zoom shows it.
   */
  lock?: { zoom: number };
  /**
   * The look shows every word said (Headline's thin line over each giant word), so the edit's own captions aren't
   * drawn over it (lookSays), unless they're a translation.
   */
  says?: boolean;
  /** A soft shadow around the head while a word is up, so the word reads against any background. */
  shade?: boolean;
  /** A tiny camera jolt as each word lands. */
  jolt?: boolean;
  /** A new background (the person goes over it), one still per section's colour. */
  set?: boolean;
  /** A looping layer behind the person, one per section (the halo ring, the ribbons). */
  loop?: { fps: number; seconds: number };
  /**
   * The loop's soft glow drawn once per section, a still under the loop. Big soft gradients made most of what a loop
   * frame cost to capture and to keep (Halo: 249 ms and 1.5 MB a frame with them, 109 ms and 250 KB without).
   */
  glow?: boolean;
  /** Around the person: a soft shadow on the new background, a white sticker outline. */
  person?: { shadow?: boolean; outline?: boolean };
  /** FFmpeg filters for the footage behind the person (darker and calmer, so the graphics glow). */
  bgGrade?: string;
  /**
   * Full-screen scenes show the section's set alone: the person (and their shadow) is hidden while one is up, and the
   * scene draws only its words over the set, no backdrop of its own (Poster's full-screen posters; Chrome's scenes
   * bring a lit backdrop instead).
   */
  alone?: boolean;
  /** Seconds the sections' sets crossfade (SCENE_FADE when unset; 0 cuts). */
  fade?: number;
  /** FFmpeg filters over the finished look, person and graphics included (Poster's film grain, vignette, letterbox). */
  finish?: string;
  /**
   * The room above the head (a share of the frame's height, over the top 4.5%) a word behind the head needs, or it moves
   * to the chest (0.085 when unset). Poster's letterbox bar takes the top of that room, so it asks for more.
   */
  room?: number;
  /**
   * The footage in cards on the look's page (Notebook): nobody is cut out; the picture goes in a tilted rounded card
   * over the set, moving as the beats say (engine/looks/notebook.ts notebookCards, look.ts cardGraph).
   */
  cards?: boolean;
  /**
   * The rows the look's own captions sit in (fractions of the height), for looks that draw them (`says`), so its other
   * graphics keep clear of them. Chrome's are CHROME_SAYS.
   */
  sayBand?: { top: number; bottom: number };
}

const ALL: Graphic["type"][] = ["hook", "callout", "number", "list", "emphasis", "cta", "progress"];
/** Poster's film: moving grain over everything, a soft vignette, and thin letterbox bars in warm black (5% each). */
const POSTER_FINISH = "format=yuv420p,noise=alls=7:allf=t+u,vignette=angle=PI/5,drawbox=x=0:y=0:w=iw:h=ih*0.05:color=0x16110D:t=fill,drawbox=x=0:y=ih*0.95:w=iw:h=ih*0.051:color=0x16110D:t=fill";

export const DESIGN_INFO: Record<Design, DesignInfo> = {
  headline: { label: "Headline", blurb: "A giant word behind you on every phrase, thin words sliding in, the camera locked on your head", caption: "impact", matte: "moments", handles: ALL, variants: 4, live: false, word: "headline", lock: { zoom: 1.12 }, says: true, shade: true },
  chrome: { label: "Chrome", blurb: "A chrome word behind you on the key lines, small captions with one word in italic, glass chips and full-screen scenes", caption: "classic", matte: "moments", handles: ALL, variants: 2, live: false, says: true, shade: true },
  depth: { label: "Depth word", blurb: "Giant words behind your head on every key phrase", caption: "bold", matte: "moments", handles: ALL, variants: 4, live: true, word: "depth", shade: true },
  slam: { label: "Slam word", blurb: "Giant words slam in behind your head with a hit and a jolt", caption: "impact", matte: "moments", handles: ALL, variants: 4, live: true, word: "slam", jolt: true, shade: true },
  gold: { label: "Gold word", blurb: "A gold word behind your head on every key phrase, karaoke captions", caption: "karaoke", matte: "moments", handles: ALL, variants: 4, live: true, word: "gold", shade: true },
  halo: { label: "Halo", blurb: "A glowing ring behind you; chips, cards and count-ups pop as you talk", caption: "neon", matte: "always", handles: ALL, variants: 4, live: false, loop: { fps: 12, seconds: 4 }, glow: true, bgGrade: "eq=brightness=-0.16:saturation=0.55:contrast=1.05,vignette=angle=PI/3.2" },
  studio: { label: "Studio", blurb: "A studio set behind you that changes each section, gold headings and glass cards", caption: "karaoke", matte: "always", handles: ALL, variants: 4, live: false, set: true, person: { shadow: true } },
  explainer: { label: "Explainer", blurb: "Paper and grid behind you: marker headings, sticky notes and drawn arrows", caption: "marker", matte: "always", handles: ALL, variants: 4, live: false, set: true, person: { shadow: true } },
  ribbon: { label: "Ribbon", blurb: "Two word ribbons scroll behind you, bold slabs slam in", caption: "impact", matte: "always", handles: ALL, variants: 4, live: false, loop: { fps: 12, seconds: 4 }, bgGrade: "eq=brightness=-0.1:saturation=0.75:contrast=1.04,vignette=angle=PI/4" },
  collage: { label: "Collage", blurb: "Paper cut-outs behind you, a sticker outline, ransom-note titles and stamps", caption: "retro", matte: "always", handles: ALL, variants: 4, live: false, set: true, person: { shadow: true, outline: true } },
  poster: { label: "Poster", blurb: "A new retro poster behind you on every phrase, a chunky headline, script strips and film grain", caption: "cinema", matte: "always", handles: ALL, variants: 14, live: false, says: true, set: true, person: { shadow: true }, alone: true, fade: 0.12, finish: POSTER_FINISH, room: 0.125 },
  notebook: { label: "Notebook", blurb: "You in tilted cards on a paper page, big type built word by word, marks drawn by hand", caption: "boxed", matte: "moments", handles: ALL, variants: 2, live: false, says: true, set: true, cards: true },
  gilded: { label: "Gilded", blurb: "A cream word behind you on every thought under a dark gold dusk, small captions with one word in gold italic, 3D page fly-overs and full-screen gold scenes", caption: "cinema", matte: "moments", handles: ALL, variants: 2, live: false, says: true, shade: true },
  velvet: { label: "Velvet", blurb: "A wine-red studio behind you, a glass phone card, bold captions with one word in gold script, a trend line, a gold orb and a heavy word to close", caption: "bold", matte: "always", handles: ALL, variants: 2, live: false, says: true, set: true, person: { shadow: true } },
  pulse: { label: "Pulse", blurb: "A glowing blue word scrolls behind you on every phrase, captions on every word with the key word boxed in blue", caption: "neon", matte: "always", handles: ALL, variants: 2, live: false, says: true, sayBand: { top: 0.655, bottom: 0.755 }, bgGrade: "eq=brightness=-0.12:saturation=0.5:contrast=1.07,colorbalance=rs=-0.05:bs=0.08:rm=-0.03:bm=0.05,vignette=angle=PI/3.6" },
  glass: { label: "Glass", blurb: "A neon ribbon and a big italic word behind you, small glass captions, frosted cards, a search bar, toggles and clicks", caption: "minimal", matte: "always", handles: ALL, variants: 2, live: false, says: true, sayBand: { top: 0.645, bottom: 0.765 }, loop: { fps: 12, seconds: 4 }, glow: true, bgGrade: "eq=brightness=-0.14:saturation=0.45:contrast=1.06,colorbalance=rs=-0.05:gs=0.03:bs=0.03:rm=-0.03:gm=0.02,vignette=angle=PI/3.4" },
  // No one on screen: its sets are its stages (paper, sky, city, dusk, sea chart, street plan: ARCHIVE_STAGES), and it
  // shows the words itself (one huge word a phrase), so captions only come back for a translation.
  archive: { label: "Archive", blurb: "A story film from a voiceover: a paper world that builds itself, maps, charts and huge serif words, no one on screen", caption: "cinema", matte: "none", handles: ALL, variants: 6, live: false, says: true, set: true },
};

export function isDesign(v: unknown): v is Design {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(DESIGN_INFO, v);
}

/** Looks whose giant words are the whole design (Depth word and its variants). */
export const isWordLook = (look: Design) => Boolean(DESIGN_INFO[look].word);

/**
 * What a beat draws. Chrome adds: say (its captions, a few words at a time), scene (a full-screen cutaway), crowd,
 * steps and chart. Headline adds echo (a smaller outlined copy of a section's first giant word, low in front). Pulse and
 * Glass add search (a search bar typing), toggle (a switch flipping on), click (a cursor clicking a button) and stack
 * (numbered cards stacking up). Notebook adds search (a search bar typing a question) and versus (two cards side by
 * side). Gilded and Velvet add page, phone, orb and trend. Archive adds its pictures: world (the paper city building
 * itself, and what acts a line out in it), map, timeline, pie, height.
 */
export type BeatKind = "title" | "heading" | "chip" | "card" | "big" | "number" | "list" | "cta" | "say" | "scene" | "crowd" | "steps" | "chart" | "echo"
  | "search" | "versus" | "page" | "phone" | "orb" | "trend" | "toggle" | "click" | "stack" | "world" | "map" | "timeline" | "pie" | "height";
export type Slot = "top" | "chest" | "left" | "right" | "side" | "behind";
/**
 * Beats that cover the whole picture (Chrome's and Gilded's scenes, Gilded's page fly-over, Velvet's trend line and
 * orb): each sits on a still backdrop (lookDrawings), and nothing else of the look runs under it.
 */
export const FULL_SCREEN = new Set<BeatKind>(["scene", "page", "orb", "trend"]);

export interface Beat {
  id: number;
  kind: BeatKind;
  z: "behind" | "front";
  text: string;
  value?: string;
  /** list: each item and when it's said. */
  items?: Array<{ text: string; at: number; key?: boolean }>;
  icon?: IconName;
  /** The word drawn in the accent colour (lower case). */
  accent?: string;
  start: number;
  end: number;
  slot: Slot;
  scene: number;
  /** The section's colour set (so a beat draws the same on its own as with the rest). */
  variant: number;
  /** Per-beat colour (sticky notes, slabs cycle). */
  tone: number;
  /** Where the head is while this beat is up, when it was measured over time (designData's `heads`); else DesignData.head. */
  head?: HeadBox;
  /** Headline: the first giant word of its section (it draws its outline, then fills, and leaves an echo). */
  lead?: boolean;
  /** Chrome scene: the small line over its headline (`text`), and the one under it. */
  kicker?: string;
  tail?: string;
  /** Notebook: the page while it's up (where the footage card is, the room the type has, what the card shows). */
  page?: NotebookPage;
}

export interface Scene {
  start: number;
  end: number;
  variant: number;
  /** Where the head usually is in this section (its loop is drawn around it), when it was measured over time. */
  head?: HeadBox;
}

/** Where the head was at one moment, `t` seconds into the edit. */
export interface HeadSample {
  t: number;
  head: HeadBox;
}

export interface DesignData {
  look: Design;
  /**
   * "beats" = the beats (the preview draws them all on one page), "set" = one section's background, "loop" = one cycle
   * of a section's loop, "glow" = the still glow under a section's loop (DesignInfo.glow), "shade" = the shade alone
   * (below), for the beats' whole stretch.
   */
  part: "beats" | "set" | "loop" | "glow" | "shade" | "backdrop";
  /**
   * Draw the look's shade with its beats (DesignInfo.shade). An export draws it once, on its own (part "shade", at a
   * quarter of the size: a soft gradient loses nothing), and leaves it out of the beats' drawings, whose frames it made
   * big and slow to capture.
   */
  shade?: boolean;
  /**
   * Headline, export: one beat's giant word or its thin line alone. The line changes with every word said, the giant
   * word only as it comes and goes, so drawn apart the giant word's big frames are captured far fewer times.
   */
  only?: "big" | "thin";
  /** set, loop, glow and backdrop parts: the colour set to draw. */
  variant?: number;
  W: number;
  H: number;
  duration: number;
  head: HeadBox;
  beats: Beat[];
  scenes: Scene[];
  /** Where the captions sit (fractions of the height), so graphics in front keep clear of them. */
  captions: { top: number; bottom: number } | null;
  /** SVG path data for the icons in use. */
  icons: Record<string, string>;
  /** ribbon loops: the words on the ribbons. */
  loopText?: string;
  loopSeconds?: number;
}

const STOP = new Set(
  (
    "the a an and or but to of in on for with my your i you we is are was this that it how what why when do did be so just at by from all get got me our its it's not no " +
    "everything something nothing anything everyone someone always never really actually very much many more most thing things way ways " +
    "changes change makes make made gets goes going will can could would should about into over than then there here " +
    "whatever whenever wherever however whoever because although though through without within also even ever before " +
    "here's there's that's what's let's who's i'm you're we're they're he's she's " +
    "you'll i'll we'll they'll he'll she'll it'll that'll i've you've we've they've i'd you'd we'd they'd he'd she'd " +
    "don't can't won't isn't aren't wasn't weren't doesn't didn't haven't hasn't hadn't wouldn't couldn't shouldn't ain't " +
    "see saw seen say said says think thought know knew want wanted need go went come came take took give gave put feel felt look first"
  ).split(" "),
);
/** A word too common to stand for its phrase: any case, either apostrophe (Whisper writes "you’ll" too), punctuation around it ignored. */
const isStop = (w: string) => STOP.has(w.toLowerCase().replace(/[’‘]/g, "'").replace(/^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu, ""));
/** Its words, punctuation dropped; a comma or point inside a number stays ("10,000", "2.5"), so it matches as said. */
const words = (t: string) =>
  t
    .replace(/[^\p{L}\p{M}\p{N}'’$%₹€£\s-]/gu, (ch, i: number, all: string) => ((ch === "," || ch === ".") && /\d/.test(all[i - 1] ?? "") && /\d/.test(all[i + 1] ?? "") ? ch : " "))
    .split(/\s+/)
    .filter(Boolean);

/** The one word of a phrase worth making giant: the whole phrase if it's short, else its longest meaningful word. */
export function keyWord(text: string): string {
  const w = words(text.toUpperCase());
  if (!w.length) return "";
  if (w.length <= 2 && w.join(" ").length <= 12) return w.join(" ");
  const meaningful = w.filter((x) => !isStop(x) && !/^\d+$/.test(x));
  return (meaningful.length ? meaningful : w).reduce((a, b) => (b.length > a.length ? b : a));
}

/** The word to colour in a label: its longest meaningful word. */
function accentOf(text: string): string | undefined {
  const w = words(text).filter((x) => !isStop(x) && x.length >= 3);
  return w.length ? w.reduce((a, b) => (b.length > a.length ? b : a)).toLowerCase() : undefined;
}

// Not a decimal point: "4.5 hours" isn't item 4.
const NUMBERED = /^\s*(#?\d+|tip\s*\d+|step\s*\d+|no\.?\s*\d+|number\s+\w+)\s*[·.:)\-–](?!\d)\s*/i;
const clean = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");

/** When each list item is said: the first spoken word matching the item's first meaningful word, else evenly spread. */
function itemTimes(g: Graphic, spoken: Word[]): Array<{ text: string; at: number }> {
  const items = (g.items ?? []).filter(Boolean);
  const step = Math.min(0.7, Math.max(0.3, (g.end - g.start - 0.8) / Math.max(1, items.length)));
  let after = g.start + 0.25;
  return items.map((text, i) => {
    const first = words(text).find((w) => clean(w).length >= 3 && !isStop(w) && !STOP.has(clean(w)));
    const key = first ? clean(first) : undefined;
    const hit = key ? spoken.find((w) => w.start >= after - 0.05 && w.start <= g.end + 0.5 && clean(w.text).startsWith(key.slice(0, 5))) : undefined;
    const at = hit ? hit.start : Math.max(after, g.start + 0.35 + i * step);
    after = at + 0.28;
    return { text, at };
  });
}

/**
 * No two beats of one layer on screen at once: each ends just before the next begins (the later one goes if <0.9 s).
 * A list cut short loses the items it no longer has time to show; a giant word's thin line keeps every word (each word
 * said is on screen once: one said late comes in at once).
 */
function sequence(beats: Beat[]): Beat[] {
  const out: Beat[] = [];
  for (const b of [...beats].sort((a, c) => a.start - c.start)) {
    const prev = out[out.length - 1];
    if (prev && b.start < prev.end + 0.06) {
      if (b.start - prev.start < 0.9) continue;
      prev.end = b.start - 0.06;
      if (prev.items && prev.kind !== "big") prev.items = prev.items.filter((x) => x.at < prev.end - 0.2);
    }
    out.push({ ...b });
  }
  return out.filter((b) => b.end - b.start >= 0.6);
}

type RawBeat = Omit<Beat, "id" | "scene" | "variant" | "tone"> & { tone?: number };

/** Headline's phrases: a pause of a quarter second or more ends one, and so does a clause's end; each runs 1.2 to 3 s. */
const PHRASE = { gap: 0.25, min: 1.2, max: 3, words: 7 };
/** A clause's last word: its punctuation, and any closing quote or bracket after it. */
const CLAUSE_END = /[.!?;:,।…]["'”’)\]]*$/;
/** Words that lean on the next one, so a phrase shouldn't end on them ("the", "of", "my", "will"). */
const LEANS = new Set(
  "a an the of to in on at for with from by about into onto over under as and or but so than that if because my your his her its our their i we they he she is are was were am be been will would can could should have has had do does did very really just not no ever".split(" "),
);
/** Words that carry on from the one before, so a phrase shouldn't start on them ("you | will", "more | than"). */
const CARRIES = new Set("is are was were am will would can could should have has had do does did than of".split(" "));

/**
 * The spoken words cut into Headline's phrases: one ends at a pause (a quarter second or more) or a clause's end (its
 * punctuation). One that would run past 3 s or 7 words breaks early, a word to three before the limit if that keeps it
 * from ending on a word that leans on the next ("…a full glass of | water"). One too short to read (under 1.2 s) joins
 * the neighbour it sits closer to, when the two still fit.
 */
export function headlinePhrases(spoken: readonly Word[]): Word[][] {
  const low = (w: Word) => bare(w.text).toLowerCase();
  const out: Word[][] = [];
  let cur: Word[] = [];
  for (const w of spoken) {
    const prev = cur[cur.length - 1];
    if (prev && scaleAfter(prev, w)) {
      // "$2 | million" stays together, a pause between them or not.
    } else if (prev && (w.start - prev.end >= PHRASE.gap || CLAUSE_END.test(prev.text))) {
      out.push(cur);
      cur = [];
    } else if (prev && (w.end - cur[0]!.start > PHRASE.max || cur.length >= PHRASE.words)) {
      const ok = (j: number) => !LEANS.has(low(cur[j - 1]!)) && !CARRIES.has(low(cur[j] ?? w)) && !cutsFigure(cur, j, w);
      let j = cur.length;
      while (j > Math.max(2, cur.length - 3) && !ok(j)) j--;
      if (!ok(j)) j = cur.length;
      out.push(cur.slice(0, j));
      cur = cur.slice(j);
    }
    cur.push(w);
  }
  if (cur.length) out.push(cur);
  const len = (p: Word[]) => p[p.length - 1]!.end - p[0]!.start;
  const fits = (p: Word[]) => len(p) <= PHRASE.max + 0.3 && p.length <= PHRASE.words + 2;
  for (let i = 0; i < out.length; i++) {
    const p = out[i]!;
    if (len(p) >= PHRASE.min) continue;
    const next = out[i + 1];
    const prev = out[i - 1];
    const toNext = next ? next[0]!.start - p[p.length - 1]!.end : Infinity;
    const toPrev = prev ? p[0]!.start - prev[prev.length - 1]!.end : Infinity;
    if (next && toNext <= toPrev && toNext < 0.6 && fits([...p, ...next])) {
      out.splice(i, 2, [...p, ...next]);
      i--;
    } else if (prev && toPrev < 0.6 && fits([...prev, ...p])) {
      out.splice(i - 1, 2, [...prev, ...p]);
      i -= 2;
    }
  }
  return out;
}

/** A spoken word as it's shown: its letters, numbers and money signs, without the punctuation around it. */
const bare = (t: string) => t.replace(/^[^\p{L}\p{M}\p{N}$₹€£]+|[^\p{L}\p{M}\p{N}%]+$/gu, "");

/**
 * A number said with a scale word after it ("$2 million") is one figure: shown giant as one token ("$2M", "2.5B",
 * "10K"), and never cut apart by a phrase or a caption break. The scale word of `w`, if `prev` is its number.
 */
const SCALES: Record<string, string> = { thousand: "K", million: "M", billion: "B", trillion: "T" };
const scaleAfter = (prev: Word | undefined, w: Word | undefined): string | undefined =>
  prev && w && /\d/.test(bare(prev.text)) && !/[.!?;:,]$/.test(prev.text.trim()) ? SCALES[clean(bare(w.text))] : undefined;
/** Whether a break between p[j - 1] and p[j] would cut a figure from its scale word. */
const cutsFigure = (p: readonly Word[], j: number, next?: Word) => Boolean(scaleAfter(p[j - 1], p[j] ?? next));
/**
 * A phrase's giant word at k as shown, and the words it takes: a number with its scale word ("$2M", both words), the
 * scale word picked alone gives the same token; else the word itself.
 */
function giantAt(p: readonly Word[], k: number): { text: string; from: number; to: number } {
  if (k > 0 && scaleAfter(p[k - 1], p[k])) k--;
  const sc = scaleAfter(p[k], p[k + 1]);
  return { text: (bare(p[k]!.text) + (sc ?? "")).toUpperCase(), from: k, to: sc ? k + 1 : k };
}

/** Words the planner marked in the edit's graphics while a phrase is said (its numbers, emphasis words, key words). */
function phraseHints(edl: EDL, a: number, b: number): Set<string> {
  const out = new Set<string>();
  for (const g of edl.graphics ?? []) {
    if (g.end <= a || g.start >= b || g.type === "progress") continue;
    const texts = g.type === "number" ? [g.value ?? ""] : g.type === "list" ? (g.items ?? []) : [g.type === "emphasis" ? (g.text ?? "") : keyWord((g.text ?? "").replace(NUMBERED, ""))];
    for (const t of texts) for (const w of words(t)) if (clean(w)) out.add(clean(w));
  }
  return out;
}

/**
 * The word of a phrase that goes giant: one the planner marked, else a number, else its strongest word (longer, and
 * later: a phrase's stress falls near its end), and not the word the last phrase used.
 */
function phraseKey(p: Word[], hints: Set<string>, last: string): number {
  let best = 0;
  let top = -Infinity;
  p.forEach((w, i) => {
    const b = bare(w.text);
    const c = clean(b);
    if (!c) return;
    const token = clean(giantAt(p, i).text);
    let v = Math.min(10, c.length) + (6 * i) / Math.max(1, p.length - 1);
    if (isStop(b) || (c.length < 3 && !/\d/.test(c))) v -= 20;
    if (/\d/.test(token)) v += 10;
    if (hints.has(c) || hints.has(token)) v += 40;
    if (token === last) v -= 30;
    if (v >= top) {
      top = v;
      best = i;
    }
  });
  // A scale word picked alone ("MILLION") goes giant with its number ("$2M").
  return giantAt(p, best).from;
}

/**
 * The thin line over a giant word: the words that lead into it, which it finishes (it ends its phrase); when words
 * follow it (too few or too weak to be a phrase of their own), the whole phrase, it among them, marked.
 */
function thinWords(p: Word[], k: number): NonNullable<Beat["items"]> {
  const g = giantAt(p, k);
  const ends = g.to === p.length - 1;
  return (ends ? p.slice(0, g.from) : p).flatMap((w, i) => {
    // A figure with its scale word is one word here too ("$2M", marked), at the time its number is said.
    if (i > g.from && i <= g.to) return [];
    const text = i === g.from && g.to > g.from ? g.text : bare(w.text);
    return text ? [{ text, at: w.start, ...(!ends && i === g.from ? { key: true } : {}) }] : [];
  });
}

/**
 * Headline's beats, from the spoken words rather than the planner's graphics: a giant word on every phrase, up a moment
 * before it's said and on until the next one, with the phrase's other words (`items`, as they're said) over it.
 */
/**
 * Words after a giant word become a phrase of their own when they hold a strong word and both parts stay on screen
 * long enough to read (seconds, from each part's first word to the next part's; a shorter beat isn't drawn at all).
 */
const SPLIT_MIN = 0.7;
const strongWord = (w: Word) => {
  const b = bare(w.text);
  const c = clean(b);
  return Boolean(c) && !isStop(b) && (c.length >= 3 || /\d/.test(c));
};

/**
 * Where a phrase breaks so the words after its giant word (k) go on to a phrase of their own: right after it, or up to
 * SPLIT_MORE words later when the words up to it go by too fast to stand alone (a comma first, never after a word that
 * leads into the next, like "the" or "of"). -1: no break, the words after it can't stand alone (no strong word, or
 * too quick).
 */
function splitAfter(p: Word[], k: number): number {
  k = giantAt(p, k).to;
  const ok = (j: number) => {
    const tail = p.slice(j + 1);
    return !cutsFigure(p, j + 1) && tail.some(strongWord) && tail[0]!.start - p[0]!.start >= SPLIT_MIN && tail[tail.length - 1]!.end - tail[0]!.start >= SPLIT_MIN;
  };
  if (k + 1 < p.length && ok(k)) return k;
  const later = Array.from({ length: Math.min(SPLIT_MORE, p.length - k - 2) }, (_, n) => k + 1 + n).filter((j) => !LEADS.has(clean(bare(p[j]!.text))) && ok(j));
  return later.find((j) => /[,;:]$/.test(p[j]!.text.trim())) ?? later[0] ?? -1;
}
const SPLIT_MORE = 2;
const LEADS = new Set("a an the to of and or but so in on at for with from by into my your our their his her its this that these those".split(" "));

function headlineBeats(edl: EDL): Beat[] {
  const D = edl.duration;
  const queue = headlinePhrases((edl.words ?? []).filter((w) => w.end > 0 && w.start < D && bare(w.text)));
  // Each phrase's giant word, and what's on screen with it. The giant word finishes what the thin line says, so the
  // words after it go on to a phrase (and a giant word) of their own when they can stand alone: "AND STEP OUTSIDE FOR
  // 10", then "MINUTES OF SUNLIGHT". When the words up to the giant word go by too fast to stand alone, the break moves
  // a word or two on (at a comma when there's one): "YOU WILL NOT MISS IT," then "AND IN ONE YEAR". Every word said is
  // on screen once, in the thin line or giant.
  const shown: Array<{ p: Word[]; k: number }> = [];
  let last = "";
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i]!;
    const k = phraseKey(p, phraseHints(edl, p[0]!.start, p[p.length - 1]!.end), last);
    const at = splitAfter(p, k);
    if (at >= 0) queue.splice(i + 1, 0, p.slice(at + 1));
    shown.push({ p: at >= 0 ? p.slice(0, at + 1) : p, k });
    last = clean(giantAt(p, k).text);
  }
  const raw: RawBeat[] = [];
  shown.forEach(({ p, k }, i) => {
    const text = giantAt(p, k).text;
    if (!text) return;
    const a = p[0]!.start;
    const b = p[p.length - 1]!.end;
    const next = shown[i + 1];
    const start = Math.max(0, a - 0.08);
    // On until just before the next phrase's word comes in, and at most 0.7 s past its own last word.
    const end = Math.min(D, b + 0.7, next ? next.p[0]!.start - 0.14 : Infinity);
    raw.push({ kind: "big", z: "behind", slot: "behind", text, start, end, items: thinWords(p, k), tone: raw.length });
  });
  return sequence(raw.map((b, i) => ({ ...b, id: 0, scene: 0, variant: 0, tone: b.tone ?? i }) as Beat)).map((b, id) => ({ ...b, id }));
}

/* ---------- Chrome ---------- */

/** Chrome's captions: the rows they sit in (fractions of the height), so its other graphics keep clear of them. */
export const CHROME_SAYS = { top: 0.635, bottom: 0.745 };
/** No full-screen scene before this (seconds): the face sells the first moment. A scene asked for earlier starts here. */
export const SCENE_FROM = 1.5;
/** A caption: a pause or a clause's end closes it, and it holds at most 4 words or 1.7 s. */
const SAY = { gap: 0.25, max: 1.7, words: 4 };
/** Where the edit marked no chrome word for this long either side (seconds), the look picks one itself. */
const WORD_EVERY = 6;

/** How Chrome draws a graphic: "word" (the chrome word behind the head) or a variant. */
export type ChromeWay = "word" | GraphicVariant;

/** A number a chart can draw to: the graphic's value, else a number in its text. */
function chartValue(g: Graphic): string | undefined {
  if (g.value && /\d/.test(g.value)) return g.value.trim();
  return g.text?.match(/[-−]?[$₹€£]?\d[\d,.]*\s?(?:%|[KMBkmb]\b)?/)?.[0]?.trim() || undefined;
}

/** Steps: a list's items, else its text cut at commas or arrows ("Answer → The urge → Stay stuck"). */
function stepItems(g: Graphic): string[] {
  const items = (g.items ?? []).map((s) => s.trim()).filter(Boolean);
  const from = items.length ? items : (g.text ?? "").split(/\s*(?:,|→|->|\bthen\b)\s*/i).map((s) => s.trim()).filter(Boolean);
  return from.slice(0, 5);
}

/** A number's label without the number in it ("30" + "30 days" → "days"; "30 days" + "30 days" → none). */
function numberLabel(g: Graphic, value = g.value): string {
  const text = (g.text ?? "").trim();
  if (!value) return text;
  const v = value.toLowerCase().trim();
  const lt = text.toLowerCase();
  if (!lt || v.includes(lt)) return "";
  if (lt.startsWith(v)) return text.slice(value.trim().length).trim();
  const at = lt.indexOf(v);
  return at >= 0 ? `${text.slice(0, at)} ${text.slice(at + v.length)}`.replace(/\s{2,}/g, " ").trim() : text;
}

/**
 * How Chrome draws a graphic: the variant asked for, when the graphic has what it needs (steps need two items, a chart
 * a number); else its type's way. A hook or an emphasis is the chrome word behind the head (the face sells the first
 * seconds), a callout a chip, a number a chip with the figure and its label (a chart only when asked for: a figure like
 * "$500" isn't a trend, and the planners never set variants), a list steps, a cta the end scene. A scene only where one
 * is asked for, and for the cta.
 */
export function chromeWay(g: Graphic): ChromeWay | null {
  if (g.type === "progress") return null;
  const v = g.variant;
  if (v === "scene" || v === "chip" || v === "crowd") return v;
  if (v === "steps" && stepItems(g).length >= 2) return "steps";
  if (v === "chart" && chartValue(g)) return "chart";
  switch (g.type) {
    case "hook":
    case "emphasis":
      return "word";
    case "callout":
    case "number":
      return "chip";
    case "list":
      return stepItems(g).length >= 2 ? "steps" : "chip";
    case "cta":
      return "scene";
  }
  return null;
}

const tidy = (s: string) => s.trim().replace(/[.,;:]+$/, "");

/**
 * A scene's words: a small line, the headline (the strongest word, and the word beside it when the two make a short
 * phrase: "STOP CHASING"), and what follows in small type. Three words or fewer are all headline.
 */
export function sceneSplit(text: string): { kicker: string; head: string; tail: string } {
  const w = tidy(text).split(/\s+/).filter(Boolean);
  if (w.length <= 3 && w.join(" ").length <= 24) return { kicker: "", head: w.join(" "), tail: "" };
  const weak = (x: string) => isStop(x) || clean(bare(x)).length < 3;
  let k = w.length - 1;
  let top = -Infinity;
  w.forEach((x, i) => {
    const c = clean(bare(x));
    if (!c) return;
    let v = Math.min(10, c.length) + (6 * i) / Math.max(1, w.length - 1);
    if (weak(x) && !/\d/.test(c)) v -= 20;
    if (/\d/.test(c)) v += 8;
    if (v >= top) {
      top = v;
      k = i;
    }
  });
  const short = (i: number, j: number) => w.slice(i, j + 1).join(" ").length <= 15;
  let a = k;
  let b = k;
  if (k > 0 && !weak(w[k - 1]!) && short(k - 1, k)) a = k - 1;
  else if (k + 1 < w.length && !weak(w[k + 1]!) && short(k, k + 1)) b = k + 1;
  return { kicker: tidy(w.slice(0, a).join(" ")), head: tidy(w.slice(a, b + 1).join(" ")), tail: tidy(w.slice(b + 1).join(" ")) };
}

/**
 * Chrome's captions, a few words at a time: a pause (a quarter second) or a clause's end closes one, and one never runs
 * past 4 words or 1.7 s; a long one breaks a word early rather than end on a word that leans on the next ("the", "of").
 */
function sayChunks(spoken: readonly Word[]): Word[][] {
  const low = (w: Word) => bare(w.text).toLowerCase();
  const out: Word[][] = [];
  let cur: Word[] = [];
  for (const w of spoken) {
    const prev = cur[cur.length - 1];
    if (prev && scaleAfter(prev, w)) {
      // "$2 million" stays in one caption.
    } else if (prev && (w.start - prev.end >= SAY.gap || CLAUSE_END.test(prev.text))) {
      out.push(cur);
      cur = [];
    } else if (prev && (cur.length >= SAY.words || w.end - cur[0]!.start > SAY.max)) {
      const j = cur.length > 1 && LEANS.has(low(cur[cur.length - 1]!)) ? cur.length - 1 : cur.length;
      out.push(cur.slice(0, j));
      cur = cur.slice(j);
    }
    cur.push(w);
  }
  if (cur.length) out.push(cur);
  return out;
}

/**
 * Chrome's beats. From the edit's graphics, as chromeWay says: chrome words behind the head, and in front glass chips,
 * crowds, steps, charts and full-screen scenes (never in the first 1.5 s). Where the edit marked no chrome word for a
 * while, the look puts one on the strongest word of a phrase. And from the words said, its captions: a few words at a
 * time, low, the strong last word of every other one or so in italic serif. Nothing runs under a scene but the scene.
 */
function chromeBeats(edl: EDL): Beat[] {
  const D = edl.duration;
  const spoken = (edl.words ?? []).filter((w) => w.end > 0 && w.start < D && bare(w.text));
  const asBeat = (b: RawBeat, i: number) => ({ ...b, id: 0, scene: 0, variant: 0, tone: b.tone ?? i }) as Beat;
  const wordBeats: RawBeat[] = [];
  const front: RawBeat[] = [];
  let side = 0;
  const chipSlot = (): Slot => (["chest", "right", "left"] as Slot[])[side++ % 3]!;
  const iconOf = (g: Graphic) => guessIcon(`${g.text ?? ""} ${g.value ?? ""}`);
  const wordOf = (t: string) => {
    const up = tidy(t).toUpperCase();
    return up.split(/\s+/).length <= 2 && up.length <= 14 ? up : keyWord(t);
  };

  for (const g of edl.graphics ?? []) {
    const way = chromeWay(g);
    if (!way) continue;
    const start = Math.max(0, g.start);
    const end = Math.min(D, Math.max(g.end, start + 1));
    const text = (g.text ?? "").trim();
    const label = text.replace(NUMBERED, "");
    switch (way) {
      case "word": {
        const w = g.type === "emphasis" ? wordOf(text) : keyWord(label);
        if (w) wordBeats.push({ kind: "big", z: "behind", slot: "behind", text: w, start, end: Math.min(D, Math.max(end, start + 1.4), start + 3) });
        break;
      }
      case "scene": {
        const s = Math.max(SCENE_FROM, start);
        const e = Math.min(D, Math.max(g.end, s + 1.4), s + 3.2);
        if (e - s < 0.8) break;
        const value = g.type === "number" ? chartValue(g) : undefined;
        if (value) front.push({ kind: "scene", z: "front", slot: "chest", text: "", value, kicker: numberLabel(g, value), start: s, end: e });
        else if (g.type === "cta") front.push({ kind: "scene", z: "front", slot: "chest", text: tidy(text), icon: "arrow", start: s, end: e });
        else {
          const p = sceneSplit(label || stepItems(g).join(", "));
          if (p.head) front.push({ kind: "scene", z: "front", slot: "chest", text: p.head, kicker: p.kicker, tail: p.tail, start: s, end: e });
        }
        break;
      }
      case "chip": {
        const value = g.type === "number" ? g.value : undefined;
        const t = g.type === "number" ? numberLabel(g) : label || stepItems(g).join(" · ");
        if (t || value) front.push({ kind: "chip", z: "front", slot: chipSlot(), text: t || value!, ...(t && value ? { value } : {}), icon: iconOf(g), accent: accentOf(t), start, end: Math.min(D, Math.max(end, start + 1.4)) });
        break;
      }
      case "crowd":
        front.push({ kind: "crowd", z: "front", slot: "chest", text: g.type === "number" ? numberLabel(g) : label, ...(g.value ? { value: g.value } : {}), start, end: Math.min(D, Math.max(end, start + 1.8)) });
        break;
      case "steps": {
        const items = itemTimes({ ...g, items: stepItems(g) }, spoken);
        front.push({ kind: "steps", z: "front", slot: "chest", text: g.type === "list" ? text : "", items, start, end: Math.min(D, Math.max(end, (items[items.length - 1]?.at ?? start) + 1.2)) });
        break;
      }
      case "chart": {
        const value = chartValue(g)!;
        front.push({ kind: "chart", z: "front", slot: "chest", text: numberLabel(g, value), value, start, end: Math.min(D, Math.max(end, start + 2)) });
        break;
      }
    }
  }

  const fronts = sequence(front.map(asBeat));
  const scenes = fronts.filter((b) => b.kind === "scene");
  // A scene covers the whole picture, its exit included: a chrome word that would run under one is cut short before it
  // (and dropped when that leaves too little), and none starts under it.
  const clear = (b: RawBeat): RawBeat | null => {
    const s = scenes.find((x) => b.start < x.end + BEAT_TAIL && b.end > x.start);
    if (!s) return b;
    if (b.start >= s.start - 0.3) return null;
    return { ...b, end: s.start - 0.02 };
  };
  const marked = wordBeats.map(clear).filter((b): b is RawBeat => Boolean(b) && b!.end - b!.start >= 0.8);
  const picks: RawBeat[] = [];
  let last = "";
  for (const p of headlinePhrases(spoken)) {
    const a = p[0]!.start;
    const e = p[p.length - 1]!.end;
    if ([...marked, ...picks].some((b) => Math.abs(b.start - a) < WORD_EVERY)) continue;
    const k = phraseKey(p, phraseHints(edl, a, e), last);
    const giant = giantAt(p, k).text;
    const c = clean(giant);
    if (c.length < 5 && !/\d/.test(c)) continue;
    const b = clear({ kind: "big", z: "behind", slot: "behind", text: giant, start: Math.max(0, a - 0.08), end: Math.min(D, Math.max(e + 0.45, a + 1.4), a + 2.8) });
    if (!b || b.end - b.start < 0.8) continue;
    picks.push(b);
    last = c;
  }
  const behind = sequence([...marked, ...picks].map(asBeat)).map((b, i) => ({ ...b, tone: i }));

  // Its captions follow the caption switch (off when the footage has its own burned in), and give way to a translation.
  const says: Beat[] = [];
  if (spoken.length && edl.captions?.enabled !== false && !edl.captions?.language) {
    const chunks = sayChunks(spoken);
    let accented = false;
    chunks.forEach((c, i) => {
      const first = c[0]!;
      const lastWord = c[c.length - 1]!;
      let a = Math.max(0, first.start - 0.06);
      // Off just before the next one comes in (it starts a moment before its first word).
      let e = Math.min(D, lastWord.end + 0.45, (chunks[i + 1]?.[0]?.start ?? Infinity) - 0.1);
      const s = scenes.find((x) => a < x.end + BEAT_TAIL && e > x.start);
      if (s) {
        if (a < s.start) e = Math.min(e, s.start - 0.04);
        else a = s.end + BEAT_TAIL;
      }
      if (e - a < 0.3) return;
      // The strong last word in italic serif, on every other caption or so (always when it's long or the edit marked
      // it), never the word the chrome word behind the head shows just then.
      const lw = bare(lastWord.text);
      const lc = clean(lw);
      const strong = (lc.length >= 5 && !isStop(lw)) || (/\d/.test(lc) && lc.length >= 2);
      const hinted = phraseHints(edl, first.start, lastWord.end).has(lc);
      const shown = behind.some((b) => b.start < lastWord.end && b.end > lastWord.start && clean(b.text) === lc);
      const key = strong && !shown && (lc.length >= 7 || hinted || !accented);
      accented = key;
      const items = c.flatMap((w, j) => {
        const t = bare(w.text);
        return t ? [{ text: t, at: w.start, ...(key && j === c.length - 1 ? { key: true } : {}) }] : [];
      });
      says.push({ kind: "say", z: "front", slot: "chest", text: items.map((x) => x.text).join(" "), items, start: a, end: e, id: 0, scene: 0, variant: 0, tone: says.length });
    });
  }
  return [...behind, ...fronts, ...says].sort((a, b) => a.start - b.start).map((b, id) => ({ ...b, id }));
}

/**
 * Every beat a look draws, from the edit's graphics (Depth word when no look is given). Headline's come from the words
 * said; with nothing said, from the graphics like the other word looks. Chrome's from both.
 */
export function designBeats(edl: EDL, look: Design = "depth"): Beat[] {
  if (look === "chrome") return chromeBeats(edl);
  if (look === "poster") return posterBeats(edl);
  if (look === "notebook") return notebookBeats(edl);
  if (look === "gilded") return gildedBeats(edl);
  if (look === "velvet") return velvetBeats(edl);
  if (look === "pulse") return pulseBeats(edl);
  if (look === "glass") return glassBeats(edl);
  if (look === "archive") return archiveBeats(edl);
  if (look === "headline") {
    const phrases = headlineBeats(edl);
    if (phrases.length) return phrases;
  }
  const spoken: Word[] = edl.words ?? [];
  const D = edl.duration;
  const raw: RawBeat[] = [];
  let side = 0; // alternates cards and chips between the sides
  let callouts = 0;
  const nextSide = (): Slot => (side++ % 2 === 0 ? "right" : "left");
  const chipSlot = (): Slot => (["chest", "right", "left"] as Slot[])[side++ % 3]!;
  const add = (b: RawBeat) => raw.push({ tone: raw.length, ...b });
  const iconOf = (g: Graphic) => guessIcon(`${g.text ?? ""} ${g.value ?? ""}`);
  // A list whose points then get their own numbered labels says everything twice: the numbered labels win.
  const numberedAt = (edl.graphics ?? []).filter((g) => g.type === "callout" && NUMBERED.test(g.text ?? "")).map((g) => g.start);
  const hookTexts = new Set((edl.graphics ?? []).filter((g) => g.type === "hook").map((g) => clean(g.text ?? "")));
  const echoed = (g: Graphic) =>
    (g.type === "list" && numberedAt.filter((t) => t >= g.start - 0.5 && t <= g.start + 15).length >= 2) || (g.type === "callout" && hookTexts.has(clean(g.text ?? "")));

  for (const g of edl.graphics ?? []) {
    if (g.type === "progress" || echoed(g)) continue;
    const start = Math.max(0, g.start);
    const end = Math.min(D, Math.max(g.end, start + 1));
    const text = (g.text ?? "").trim();
    const numbered = g.type === "callout" && NUMBERED.test(text);
    const label = numbered ? text.replace(NUMBERED, "") : text;
    const base = { start, end, accent: accentOf(label) };
    const big = (w: string, s: number, e: number) => {
      if (w) add({ ...base, kind: "big", z: "behind", slot: "behind", text: w, start: s, end: e });
    };

    if (isWordLook(look)) {
      if (g.type === "hook" || g.type === "callout" || g.type === "emphasis" || g.type === "cta") big(g.type === "emphasis" ? text.toUpperCase() : keyWord(label), start, Math.max(end, start + 1.3));
      else if (g.type === "number" && g.value) big(g.value.toUpperCase(), start, end);
      else if (g.type === "list") {
        const items = itemTimes(g, spoken);
        items.forEach((it, i) => big(keyWord(it.text), it.at, items[i + 1]?.at ?? end));
      }
      continue;
    }

    const headings = look === "studio" || look === "explainer" || look === "collage";
    // Halo and Studio turn every third short label into a giant word behind the head, so not every beat is a card.
    const shortLabel = g.type === "callout" && !numbered && label.split(/\s+/).length <= 2 && label.length <= 14;
    if (shortLabel && (look === "halo" || look === "studio") && callouts++ % 3 === 2) {
      big(keyWord(label), start, Math.max(end, start + 1.2));
      continue;
    }
    switch (g.type) {
      case "hook":
        if (headings) add({ ...base, kind: "heading", z: "behind", slot: "behind", text, end: Math.max(end, start + 2.2) });
        else add({ ...base, kind: "title", z: "front", slot: "top", text });
        break;
      case "callout":
        if (numbered && headings) add({ ...base, kind: "heading", z: "behind", slot: "behind", text: label || text, end: Math.max(end, start + 2) });
        else if (numbered || label.length > 24) add({ ...base, kind: "card", z: "front", slot: nextSide(), text: label || text, icon: iconOf(g), value: numbered ? (text.match(/\d+/)?.[0] ?? undefined) : undefined });
        else if (look === "halo" || look === "ribbon") add({ ...base, kind: "chip", z: "front", slot: chipSlot(), text: label, icon: iconOf(g) });
        else add({ ...base, kind: "card", z: "front", slot: nextSide(), text: label, icon: iconOf(g) });
        break;
      case "number": {
        if (!g.value) break;
        // The label never repeats the number ("30 days" + "30 days" → no label; "30" + "30 days" → "days").
        const v = g.value.toLowerCase().trim();
        const lt = text.toLowerCase();
        const lbl = !lt || v.includes(lt) ? "" : lt.startsWith(v) ? text.slice(g.value.trim().length).trim() : text;
        add({ ...base, kind: "number", z: "front", slot: "chest", text: lbl, value: g.value, icon: iconOf(g) });
        break;
      }
      case "list": {
        const items = itemTimes(g, spoken);
        if (!items.length) break;
        if (headings && text) add({ ...base, kind: "heading", z: "behind", slot: "behind", text, end: Math.max(end, start + 2) });
        add({ ...base, kind: "list", z: "front", slot: "side", text: headings ? "" : text, items, end: Math.max(end, (items[items.length - 1]?.at ?? start) + 1.2) });
        break;
      }
      case "emphasis":
        if (text) add({ ...base, kind: "big", z: look === "ribbon" ? "front" : "behind", slot: look === "ribbon" ? "chest" : "behind", text: text.toUpperCase(), end: Math.max(end, start + 1.1) });
        break;
      case "cta":
        if (text) add({ ...base, kind: "cta", z: "front", slot: "chest", text, icon: "arrow" });
        break;
    }
  }
  const all = raw.map((b, i) => ({ ...b, id: 0, scene: 0, variant: 0, tone: b.tone ?? i }) as Beat);
  const front = sequence(all.filter((b) => b.z === "front"));
  const behind = sequence(all.filter((b) => b.z === "behind"));
  return [...behind, ...front].sort((a, b) => a.start - b.start).map((b, id) => ({ ...b, id }));
}

/**
 * Sections: a new one starts with each heading, list or ribbon word, and long stretches are split at a sentence start
 * so the colours never sit unchanged for more than ~9 s. Each takes the next colour set.
 */
export function designScenes(spoken: Word[], duration: number, look: Design = "depth", beats: Beat[] = []): Scene[] {
  if (look === "poster") return posterScenes(spoken, duration, beats);
  if (look === "archive") return archiveScenes(beats, duration);
  const marks = isWordLook(look)
    ? []
    : look === "chrome" || look === "gilded" || look === "velvet"
      ? beats.filter((b) => FULL_SCREEN.has(b.kind)).map((b) => b.start)
      : beats.filter((b) => b.kind === "heading" || b.kind === "list" || (b.kind === "card" && b.value) || (look === "ribbon" && b.kind === "big") || (look === "halo" && b.kind === "number")).map((b) => b.start);
  const cuts = [...new Set(marks.filter((t) => t > 2.5 && t < duration - 2.5).map((t) => Math.round(t * 100) / 100))].sort((a, b) => a - b);
  // Sentence starts (after a pause or end punctuation): where a long section can be split.
  const starts = spoken.filter((w, i) => i > 0 && (/[.!?।]$/.test(spoken[i - 1]!.text) || w.start - spoken[i - 1]!.end > 0.45)).map((w) => w.start);
  const all = [0, ...cuts];
  const filled: number[] = [];
  for (let i = 0; i < all.length; i++) {
    const a = all[i]!;
    const b = all[i + 1] ?? duration;
    filled.push(a);
    let t = a;
    while (b - t > 9.5) {
      const want = t + Math.min(7, (b - t) / 2);
      const near = starts.filter((s) => s > t + 3.5 && s < b - 3.5).sort((x, y) => Math.abs(x - want) - Math.abs(y - want))[0];
      const at = near ?? want;
      if (b - at < 3.5) break;
      filled.push(at);
      t = at;
    }
  }
  // At least 3.2 s from the last section kept (not the last one considered, so two close marks still give one change).
  const pts: number[] = [];
  for (const t of filled) if (!pts.length || t - pts[pts.length - 1]! >= 3.2) pts.push(t);
  const n = DESIGN_INFO[look].variants;
  return pts.map((start, i) => ({ start, end: pts[i + 1] ?? duration, variant: i % n }));
}

export function sceneAt(scenes: Scene[], t: number): number {
  let k = 0;
  scenes.forEach((s, i) => {
    if (t >= s.start - 0.01) k = i;
  });
  return k;
}

/**
 * The look on the edit shows every word said itself (Headline), so its captions aren't drawn: unless they're a
 * translation, which the look's words (as said) don't replace.
 */
export function lookSays(edl: Pick<EDL, "design" | "captions" | "words">): boolean {
  return Boolean(edl.design && isDesign(edl.design) && DESIGN_INFO[edl.design].says && edl.words?.length && !edl.captions?.language);
}

/** Where the captions sit, as fractions of the height (engine/captions.ts places them), or null when they're off. */
export function captionBand(edl: EDL): { top: number; bottom: number } | null {
  if (!edl.captions?.enabled || lookSays(edl)) return null;
  const pos = edl.captions.position ?? "bottom";
  const wide = edl.width > edl.height;
  if (pos === "top") return { top: 0.1, bottom: 0.3 };
  if (pos === "middle") return { top: 0.42, bottom: 0.58 };
  return wide ? { top: 0.7, bottom: 0.95 } : { top: 0.6, bottom: 0.78 };
}

/**
 * The room above the head (a fraction of the height): headings sit there, behind the person, when it's tall enough;
 * on a close-up they come in front, on the chest, so the head never hides them.
 */
function roomAbove(head: HeadBox, W: number, H: number): number {
  const top = head.top ?? head.y - (head.w * W * 0.62) / H;
  return top - 0.045;
}

const DEFAULT_HEAD: HeadBox = { x: 0.5, y: 0.3, w: 0.3 };

/**
 * The head over a stretch of the edit, to lay a beat out around: the box every sample from just before it to just after
 * it fits in (the nearest sample when none fall inside), so someone who leans in or moves while it's up never covers it.
 * `step`: the seconds between samples as they were taken (else measured from them), so a trim that moves the first or
 * last sample doesn't change what the other beats look at.
 */
export function headDuring(samples: HeadSample[], a: number, b: number, step?: number): HeadBox | null {
  if (!samples.length) return null;
  const gap = step ?? (samples.length > 1 ? (samples[samples.length - 1]!.t - samples[0]!.t) / (samples.length - 1) : 1);
  let pick = samples.filter((s) => s.t >= a - gap * 0.6 && s.t <= b + gap * 0.6);
  if (!pick.length) {
    const mid = (a + b) / 2;
    pick = [samples.reduce((best, s) => (Math.abs(s.t - mid) < Math.abs(best.t - mid) ? s : best))];
  }
  const left = Math.min(...pick.map((s) => s.head.x - s.head.w / 2));
  const right = Math.max(...pick.map((s) => s.head.x + s.head.w / 2));
  const top = Math.min(...pick.map((s) => s.head.top ?? s.head.y));
  return { x: (left + right) / 2, y: Math.max(...pick.map((s) => s.head.y)), w: Math.min(0.6, right - left), top };
}

/** Where the head usually is across samples (each measure's median). */
export function medianHead(samples: HeadSample[]): HeadBox {
  const med = (v: number[]) => {
    const s = [...v].sort((p, q) => p - q);
    const m = s.length >> 1;
    return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
  };
  return { x: med(samples.map((s) => s.head.x)), y: med(samples.map((s) => s.head.y)), w: med(samples.map((s) => s.head.w)), top: med(samples.map((s) => s.head.top ?? s.head.y)) };
}

/**
 * No room above the head while a beat is up (a close-up, or the person leaning in): headings and giant words come in
 * front, on the chest, so the head never hides them. A heading that only titled a list goes, and the list carries the
 * title instead.
 */
function fitHead(beats: Beat[], look: Design, tight: (b: Beat) => boolean): Beat[] {
  // Word looks (and Chrome's, Gilded's and Velvet's words) sit behind the head however little room there is: it covers
  // their lower part.
  if (isWordLook(look) || look === "chrome" || look === "gilded" || look === "velvet") return beats;
  // Pulse's marquee and Glass's italic word too; their graphics in front are laid out around the head while they're up.
  if (look === "pulse" || look === "glass") return beats;
  const lists = beats.filter((b) => b.kind === "list");
  const out: Beat[] = [];
  let moved = false;
  for (const b of beats) {
    if (b.z !== "behind" || (b.kind !== "heading" && b.kind !== "big") || !tight(b)) {
      out.push(b);
      continue;
    }
    moved = true;
    const list = b.kind === "heading" ? lists.find((l) => Math.abs(l.start - b.start) < 0.3) : undefined;
    if (list) {
      if (!list.text) list.text = b.text;
      continue;
    }
    out.push({ ...b, z: "front", slot: "chest" });
  }
  if (!moved) return beats;
  // Captions a look draws itself (Poster's "say") are a layer of their own: they stay as they are.
  const front = sequence(out.filter((b) => b.z === "front" && b.kind !== "say"));
  return [...out.filter((b) => b.z === "behind" || b.kind === "say"), ...front].sort((a, b) => a.start - b.start).map((b, id) => ({ ...b, id }));
}

/**
 * Everything a look draws, for the whole edit: the beats with their sections and colours, and the head they're placed
 * around (the preview, without a matte, uses where a head usually is). `heads`: where the head was over time (the
 * render's probe, a sample every `step` seconds), so each beat and each section's loop is laid out around the head
 * while it's up.
 */
export function designData(edl: EDL, look: Design, head: HeadBox | null, heads: HeadSample[] = [], step?: number): DesignData {
  // A camera locked to the head keeps it where lockFrame holds it the whole time, at the zoom's size (look.ts locks it
  // only when a head was found).
  const lock = head ? DESIGN_INFO[look].lock : undefined;
  const h = lock && head ? lockedHead(head, lock.zoom, edl.width, edl.height) : (head ?? DEFAULT_HEAD);
  const during = (b: Beat) => (lock ? h : (headDuring(heads, b.start, b.end, step) ?? h));
  const all = designBeats(edl, look);
  const scenes = designScenes(edl.words ?? [], edl.duration, look, all).map((s) => {
    if (lock) return s;
    const inside = heads.filter((x) => x.t >= s.start && x.t < s.end);
    return inside.length ? { ...s, head: medianHead(inside) } : s;
  });
  let beats = fitHead(all, look, (b) => roomAbove(during(b), edl.width, edl.height) < (DESIGN_INFO[look].room ?? 0.085)).map((b) => {
    const scene = sceneAt(scenes, b.start);
    return { ...b, scene, variant: scenes[scene]?.variant ?? 0, ...(heads.length ? { head: during(b) } : {}) };
  });
  if (look === "headline") beats = headlineLeads(beats);
  if (look === "notebook") beats = notebookFrame(edl, beats, h, heads);
  const icons: Record<string, string> = { check: ICONS.check, arrow: ICONS.arrow };
  for (const b of beats) if (b.icon) icons[b.icon] = ICONS[b.icon];
  // Chrome, Poster, Gilded and Velvet draw their own captions (lookSays), low: their other graphics keep clear of those
  // rows. So do the looks with a band of their own (DesignInfo.sayBand: Pulse, Glass).
  const own = look === "chrome" ? CHROME_SAYS : look === "poster" ? POSTER_SAYS : look === "gilded" ? GILDED_SAYS : look === "velvet" ? VELVET_SAYS : DESIGN_INFO[look].sayBand;
  const captions = own && edl.words?.length && !edl.captions?.language ? own : captionBand(edl);
  return { look, part: "beats", W: edl.width, H: edl.height, duration: edl.duration, head: h, beats, scenes, captions, icons, shade: Boolean(DESIGN_INFO[look].shade) };
}

/**
 * Headline's first giant word of each section draws itself (its outline, then the fill) and leaves a smaller outlined
 * echo low in front of the person; so does a word with a number in it. The rest whip in and out.
 */
function headlineLeads(beats: Beat[]): Beat[] {
  const seen = new Set<number>();
  const marked = beats.map((b) => {
    if (b.kind !== "big" || seen.has(b.scene)) return b;
    seen.add(b.scene);
    return { ...b, lead: true };
  });
  const echoes = marked
    .filter((b) => b.kind === "big" && (b.lead || /\d/.test(b.text)) && b.end - b.start >= 0.9)
    .map(({ items: _items, ...b }) => ({ ...b, kind: "echo" as const, z: "front" as const, slot: "chest" as const }));
  if (!echoes.length) return marked;
  return [...marked, ...echoes].sort((a, b) => a.start - b.start || (a.kind === "echo" ? 1 : -1)).map((b, id) => ({ ...b, id }));
}

/** Where the person needs cutting out (seconds): while a beat is behind them, gaps under a second merged. */
export function matteRanges(beats: Beat[]): Array<[number, number]> {
  const r: Array<[number, number]> = [];
  for (const b of beats.filter((x) => x.z === "behind")) {
    const a = Math.max(0, b.start - 0.05);
    const e = b.end + 0.4;
    const last = r[r.length - 1];
    if (last && a - last[1] < 1) last[1] = Math.max(last[1], e);
    else r.push([a, e]);
  }
  return r;
}

/** The words on the ribbons for a section: its giant word or title, else a card's key word, else a line of our own. */
export function ribbonText(beats: Beat[], scene: Scene, idx: number): string {
  const inScene = beats.filter((b) => b.start >= scene.start - 0.05 && b.start < scene.end);
  const pick = inScene.find((b) => b.kind === "big") ?? inScene.find((b) => b.kind === "title") ?? inScene.find((b) => b.kind === "chip" || b.kind === "card");
  const text = pick ? keyWord(pick.text) : "";
  return text || ["WATCH THIS", "KEEP GOING", "LISTEN UP", "REAL TALK"][idx % 4]!;
}

/** When a slammed word lands (the camera jolts then): the end of its entrance. */
export const SLAM_LAND = 0.13;

/**
 * Sound for every beat, landing as it appears: a deep hit under giant words (harder for Slam, a shine for Gold), a
 * whoosh under titles, pops on chips, swooshes on cards (a marker on the explainer, paper on the collage), a count-up
 * that lands with the number (a stamp on the collage), rising steps on list items, and a soft whoosh on each section
 * change with nothing else on it.
 */
export function designSfx(beats: Beat[], scenes: Scene[], look: Design = "depth"): SfxEvent[] {
  if (look === "poster") return posterSfx(beats, scenes);
  if (look === "notebook") return notebookSfx(beats, scenes);
  if (look === "gilded") return gildedSfx(beats, scenes);
  if (look === "velvet") return velvetSfx(beats, scenes);
  if (look === "pulse") return pulseSfx(beats, scenes);
  if (look === "glass") return glassSfx(beats, scenes);
  if (look === "archive") return archiveSfx(beats, scenes);
  const ev: SfxEvent[] = [];
  const card = look === "explainer" ? "scribble" : look === "collage" ? "paper" : "swoosh";
  for (const b of beats) {
    switch (b.kind) {
      case "title":
        ev.push({ t: b.start, kind: look === "ribbon" ? "thump" : "whoosh", intensity: "medium", priority: 3, why: "title" });
        ev.push({ t: b.start + 0.02, kind: "impact", intensity: "soft", priority: 3, gain: 0.8, why: "title lands" });
        break;
      case "heading":
        ev.push({ t: b.start, kind: look === "explainer" ? "scribble" : look === "collage" ? "paper" : "whoosh", intensity: "medium", why: "heading" });
        break;
      case "chip":
        ev.push({ t: b.start, kind: look === "ribbon" ? "thump" : "pop", intensity: look === "ribbon" ? "medium" : "soft", why: "chip" });
        break;
      case "card":
        ev.push({ t: b.start, kind: look === "ribbon" ? "thump" : card, intensity: "soft", why: "card" });
        break;
      case "cta":
        ev.push({ t: b.start, kind: "notify", intensity: "soft", why: "call to action" });
        break;
      case "big":
        if (look === "slam") ev.push({ t: b.start + SLAM_LAND - 0.04, kind: "impact", intensity: "hard", priority: 3, why: `slammed word ${b.text}` });
        else if (look === "gold") ev.push({ t: b.start, kind: "shine", intensity: "medium", why: `gold word ${b.text}` });
        else if (look === "depth") ev.push({ t: b.start, kind: "impact", intensity: "medium", why: `giant word ${b.text}` });
        else if (look === "headline") {
          // A whoosh as each word whips in, and a low hit under the first word of each section (it draws itself).
          const first = b.lead ?? !beats.some((o) => o.kind === "big" && o.scene === b.scene && o.start < b.start - 1e-6);
          ev.push({ t: b.start, kind: "whoosh", intensity: "soft", gain: first ? 0.85 : 0.45, why: `giant word ${b.text}` });
          if (first) ev.push({ t: b.start + 0.03, kind: "boom", intensity: "soft", priority: 3, why: `new section: ${b.text}` });
        } else if (look === "chrome") {
          // A soft whoosh as the chrome word rises, and a shimmer as the light runs across it.
          ev.push({ t: b.start, kind: "whoosh", intensity: "soft", gain: 0.7, why: `chrome word ${b.text}` });
          ev.push({ t: b.start + 0.32, kind: "shine", intensity: "soft", gain: 0.6, priority: 1, why: `light across ${b.text}` });
        }
        else ev.push({ t: b.start, kind: look === "ribbon" ? "impact" : "boom", intensity: look === "ribbon" ? "medium" : "soft", why: `giant word ${b.text}` });
        break;
      case "number":
        if (look === "collage") ev.push({ t: b.start + 0.05, kind: "stamp", intensity: "medium", why: "number stamped" });
        else {
          ev.push({ t: b.start + 0.08, kind: "countup", span: 0.6, why: "number counting up" });
          ev.push({ t: b.start + 0.7, kind: "number-land", why: "number lands" });
        }
        break;
      case "list":
        (b.items ?? []).forEach((it, i) => ev.push({ t: it.at, kind: look === "explainer" ? "check" : "step", index: i, why: `list item ${i + 1}` }));
        break;
      // Chrome's: a riser into each full-screen scene and a hit as it lands, a glassy pop for a chip or a crowd (and a
      // shimmer as its one figure lights), a count-up along a chart's line, a step as the slider reaches each item.
      case "scene":
        ev.push({ t: b.start + 0.1, kind: "riser", span: 0.9, intensity: "soft", priority: 3, why: `scene: ${b.text || b.value}` });
        ev.push({ t: b.start + 0.3, kind: "impact", intensity: "soft", gain: 0.8, priority: 3, why: "scene lands" });
        break;
      case "crowd":
        ev.push({ t: b.start, kind: "pop", intensity: "soft", why: "crowd" });
        ev.push({ t: b.start + CROWD_LIGHT, kind: "shine", intensity: "soft", gain: 0.7, why: "one of them lights up" });
        break;
      case "chart":
        ev.push({ t: b.start, kind: "swoosh", intensity: "soft", gain: 0.8, why: "chart" });
        ev.push({ t: b.start + 0.25, kind: "countup", span: CHART_DRAW - 0.25, why: "the line climbs" });
        ev.push({ t: b.start + CHART_DRAW, kind: "number-land", why: "the value lands" });
        break;
      case "steps":
        ev.push({ t: b.start, kind: "swipe", intensity: "soft", why: "steps" });
        (b.items ?? []).forEach((it, i) => ev.push({ t: it.at, kind: "step", index: i, why: `step ${i + 1}` }));
        break;
    }
  }
  for (const s of scenes.slice(1)) {
    if (!ev.some((e) => Math.abs(e.t - s.start) < 0.35)) ev.push({ t: s.start, kind: "whoosh", intensity: "soft", why: "new section" });
  }
  return ev.sort((a, b) => a.t - b.t);
}

/** Crossfade between sections (seconds). */
export const SCENE_FADE = 0.4;

/** Chrome: how long a chart's line takes to draw to its value, and when a crowd's one figure lights (seconds in). */
export const CHART_DRAW = 1.1;
export const CROWD_LIGHT = 0.75;
/**
 * Chrome's scenes: the lit backdrop is a still (drawn once, held by FFmpeg: drawn into every frame it made the scene's
 * frames megabytes each, and the final pass stalled on them). The scene's own drawing has the blinds (the same glass,
 * unlit, cheap to draw) and the words. The backdrop comes in under the blinds once they're open (`in` seconds after the
 * scene's start, over `fadeIn`), then the blinds fade off it; at the end the blinds fade back over it, and it goes `out`
 * seconds after the scene's end, under them.
 */
export const BACKDROP = { in: 0.4, fadeIn: 0.06, out: 0.12 };

/** How long a beat stays drawn after its end (its exit), by look: the drawn clip runs from its start to end + this. */
export const BEAT_TAIL = 0.45;

/** The camera jolts for Slam word: a quick push-in that settles, at each word's landing. */
export function joltTimes(look: Design, beats: Beat[]): number[] {
  if (!DESIGN_INFO[look].jolt) return [];
  return beats.filter((b) => b.kind === "big").map((b) => b.start + SLAM_LAND);
}

/** Every look in a few words about the speaker ("halo (a glowing ring behind the speaker; ...)"), for agents and the AI. */
export function lookMenu(): string {
  const about = (t: string) => t.replace(/\byour head\b/g, "the speaker's head").replace(/\bbehind you\b/g, "behind the speaker").replace(/\bas you talk\b/g, "as they talk");
  return DESIGNS.map((d) => `${d} (${about(DESIGN_INFO[d].blurb.charAt(0).toLowerCase() + DESIGN_INFO[d].blurb.slice(1))})`).join("; ");
}

/**
 * A designed look asked for by name, in a chat request or the first prompt ("make it a halo edit", "studio look",
 * "text behind me", "no look"), or null. Word looks go first, so "gold words behind me" is Gold word.
 */
const LOOK_WORDS: Array<[Design | "none", RegExp]> = [
  ["none", /\b(no|remove|without|turn off|drop|lose|skip|get rid of)\b( the| this| that| any)? (designed )?(look|design|template|halo|ring|studio( set)?|ribbons?|collage|archive( look| style)?|paper cut-?outs?|explainer( look)?|headline (look|style)|(slam|gold|depth|chrome|pulse|glass) (words?|look)|text behind (me|my head))\b|\bplain (look|edit|video)\b/],
  ["headline", /\bheadline (look|style|edit|template|design)\b/],
  ["chrome", /\bchrome (look|style|edit|template|design|words?|text|titles?)\b|\blayered (talking )?(reel|look|edit|style)\b/],
  ["slam", /\bslam(med|ming)?( in)? (words?|text|titles?)\b|\bslam (word |words )?(look|style|edit)\b|\bwords? (that )?slam\b/],
  ["gold", /\bgold(en)? (words?|text|titles?)\b|\bgold (word |words )?(look|style)\b/],
  ["depth", /\b(text|words?|titles?) behind (me|my head|the (speaker|person|head)|you|your head|him|her|them)\b|\bdepth (words?|look|text|effect|style)\b/],
  ["halo", /\bhalo\b|\bglowing ring\b|\bring behind (me|my head|the (speaker|person|head)|you)\b/],
  ["studio", /\bstudio (look|set|style|background|backdrop|template|edit)\b/],
  ["explainer", /\bexplainer[- ](look|style|template|design|edit|video)\b|\b(make it|turn it into|switch to|use|try|go with|as|like) (an? |the )?explainer\b|\bwhiteboard\b|\bsticky notes?\b|\bpaper and marker\b/],
  ["ribbon", /\bribbons?\b|\bscrolling (words|text|banners?)\b/],
  ["collage", /\bcollage\b|\bpaper cut-?outs?\b|\bransom[- ]note\b|\bscrapbook\b/],
  ["none", /\b(no|remove|without|turn off|drop|lose|skip|get rid of)\b( the| this| that| any)? (retro )?posters?( look| style| edit)?\b/],
  ["poster", /\bposters? (look|style|edit|template|design|backgrounds?|backdrops?)\b|\b(retro|80s|1980s|eighties) posters?\b|\bretro (look|edit)\b|\b(make it|turn it into) (a |the )?poster\b/],
  ["none", /\b(no|remove|without|turn off|drop|lose|skip|get rid of)\b( the| this| that| any)? notebook( look| style| page)?\b/],
  ["notebook", /\bnotebook\b|\b(me|footage|video|clips?) in (little |small )?cards\b|\bcards on (a |the )?(paper|page)\b/],
  ["none", /\b(no|remove|without|turn off|drop|lose|skip|get rid of)\b( the| this| that| any)? (gilded|velvet)( look| style| edit)?\b/],
  ["gilded", /\bgilded\b/],
  ["velvet", /\bvelvet\b/],
  ["pulse", /\bpulse (look|style|edit|template|design)\b|\b(glowing|electric|neon) blue (words?|text|marquee)\b/],
  ["glass", /\bglass (look|style|edit|template|design)\b|\bfrosted (glass|cards?)\b/],
  ["archive", /\barchive (look|style|edit|template|design|film|video)\b|\b(story|documentary) (film|video|edit) from (a|my|the|this) voice-?over\b|\bvox[- ]style\b/],
];
export function lookRequest(text: string): Design | "none" | null {
  const t = text.toLowerCase();
  for (const [look, re] of LOOK_WORDS) if (re.test(t)) return look;
  return null;
}

/** The helpers the looks in engine/looks/ build their beats with (Poster, Gilded, Velvet, Pulse, Glass). */
export { accentOf, bare, chartValue, clean, giantAt, isStop, itemTimes, NUMBERED, numberLabel, phraseHints, phraseKey, sayChunks, sequence, stepItems, tidy, words as wordsOf, SAY, WORD_EVERY };
export type { RawBeat };
