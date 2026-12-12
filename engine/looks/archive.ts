/**
 * Archive: a story film from a voiceover alone, no one on screen. Every phrase gets one huge navy serif word (or a
 * number counting up) with a paper label of the words before it and a line in italic after it, and a picture that
 * acts the words out on paper:
 *
 *  world     the paper city building itself layer by layer (sky and clouds, skyline, street), then what a line is
 *            about appearing in it: a tower rising, a plane crossing, a house, a factory, coins, a station clock;
 *            the sky turns to dusk on a dark line (empty, lost, closed...)
 *  map       an old map sheet (a sea chart, or a street plan for a street or an avenue) with a pin on each place said
 *            and a route drawing between them
 *  timeline  a paper strip with a ruler of the years told, a blue bar running to the year
 *  pie       a paper card with a pie chart, the share in blue
 *  height    a height chart: paper columns rising to the figures, the last one blue
 *
 * The stages under the pictures (paper, sky, city, dusk, sea chart, street plan) are the look's sets: each a still,
 * drawn once (engine/look.ts holds it with FFmpeg), crossfading as the story moves. A picture's own drawing has only
 * what moves: a piece of the world flying in until its stage takes over, a pin, a bar, a hand of the clock. Nothing is
 * downloaded: every picture is drawn in code (engine/looks/archive-page.ts), and each world object sits in a slot a
 * cut-out image can later take.
 *
 * The edit's graphics steer it (archiveWay): a variant asks for a picture, an emphasis or a number sets the phrase's
 * word. Without graphics the look reads the words: a named place makes a map, a year a timeline, a share a pie, a word
 * of growth a height chart, the rest the world.
 */
import { bare, giantAt, isStop, keyWord, phraseHints, sequence, type Beat, type Scene } from "../design";
// engine/design.ts dispatches to this file and this file uses its phrase tools: only ever inside functions (never while
// the modules load), so the two can import each other.
import type { SfxEvent } from "../sfx";
import type { EDL, Graphic, Word } from "../types";

/** How Archive draws a graphic: the phrase's word, a number counting up, or a picture. */
export type ArchiveWay = "word" | "number" | "world" | "map" | "timeline" | "pie" | "height";

/** The stages, in variant order (DESIGN_INFO.archive.variants is their count). */
export const ARCHIVE_STAGES = ["paper", "sky", "city", "dusk", "chart", "plan"] as const;
export type ArchiveStage = (typeof ARCHIVE_STAGES)[number];
const STAGE = Object.fromEntries(ARCHIVE_STAGES.map((s, i) => [s, i])) as Record<ArchiveStage, number>;

/** What can appear in the world (a slot each), in the order a line is matched against them. */
export const ARCHIVE_HEROES = ["tower", "coins", "phone", "cup", "sun", "clock", "house", "factory", "book", "crowd", "plane"] as const;
export type ArchiveHero = (typeof ARCHIVE_HEROES)[number];

/**
 * Timing (seconds), shared with the page. A build step (the sky, the city) flies in over `build`; its stage takes over
 * `settle` after it starts (the crossfade, SCENE_FADE, is then under pieces already in place), and the step's drawing
 * lets go of the pieces once the stage is fully in. `count`: a number counting up. `pin`: a map's pin drops this long
 * after its place is said.
 */
export const ARCHIVE = { build: 0.9, settle: 1.1, release: 1.4, count: 0.9, lead: 0.1, pin: 0.15 };

const clean = (t: string) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{M}\p{N}']/gu, "");
const r3 = (x: number) => Math.round(x * 1000) / 1000;
const NUM_WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, hundred: 100 };
const numOf = (w: string) => (/^\d+(\.\d+)?$/.test(w) ? Number(w) : NUM_WORDS[w]);

/** A year as said ("1929", "1990s"), not a figure with a unit after it ("2000 people"). */
const YEAR = /^(1[5-9]\d\d|20\d\d)(s|'s)?$/;
const UNIT_AFTER = new Set(
  "people persons dollars bucks euros pounds rupees yen km kilometers kilometres miles feet ft meters metres kg kilos lbs times steps calories words views followers subscribers users customers employees units cars homes houses jobs items pieces hours minutes seconds days weeks months years".split(" "),
);
function yearsIn(p: readonly Word[]): string[] {
  const out: string[] = [];
  p.forEach((w, i) => {
    const b = bare(w.text);
    if (YEAR.test(b) && !UNIT_AFTER.has(clean(p[i + 1]?.text ?? ""))) out.push(b.replace(/'?s$/, ""));
  });
  return out;
}

/** A share said ("25%", "40 percent", "half of", "a third", "one in five", "3 out of 10"): its size (0-100) and label. */
export function shareOf(text: string): { value: number; label: string } | null {
  const t = ` ${text.toLowerCase().replace(/[’‘]/g, "'")} `;
  const pc = /(\d+(?:\.\d+)?)\s?(%|percent\b|per cent\b)/.exec(t);
  if (pc) {
    const v = Number(pc[1]);
    return v > 0 && v <= 100 ? { value: v, label: `${pc[1]}%` } : null;
  }
  const inN = /\b(one|1|a) (?:in|out of) (two|three|four|five|six|seven|eight|nine|ten|\d+)\b/.exec(t);
  if (inN) {
    const n = numOf(inN[2]!);
    if (n && n >= 2 && n <= 100) return { value: 100 / n, label: `1 in ${n}` };
  }
  const ofN = /\b(two|three|four|five|six|seven|eight|nine|\d+) out of (three|four|five|six|seven|eight|nine|ten|\d+)\b/.exec(t);
  if (ofN) {
    const a = numOf(ofN[1]!);
    const b = numOf(ofN[2]!);
    if (a && b && a < b) return { value: (100 * a) / b, label: `${a} in ${b}` };
  }
  const frac: Array<[RegExp, number, string]> = [
    [/\btwo thirds\b/, 66.7, "2/3"],
    [/\bthree quarters\b/, 75, "3/4"],
    [/\b(a|one) third\b/, 33.3, "1/3"],
    [/\b(a|one) quarter (of|the)\b/, 25, "1/4"],
    [/\bhalf (of|the|their|your|our|his|her|its|all|my)\b/, 50, "half"],
  ];
  for (const [re, value, label] of frac) if (re.test(t)) return { value, label };
  return null;
}

/** Growth or comparison: what a height chart acts out. */
const RISE = /\b(doubled|doubles|tripled|triples|soared|soars|surged|surges|jumped|skyrocketed|climbed|climbs|rose|increased|increases|outgrew|grew(?! up)|growth)\b/;
/** A comparison by size: a height chart only with figures to compare ("the tallest at 1,046 feet"). */
const BIGGER = /\b(tallest|taller|highest|higher|biggest|bigger|largest|larger)\b/;
/** How long, not how big: a figure with one of these after it is no bar ("for almost 40 years"). */
const DURATION = /^(years?|months?|weeks?|days?|hours?|minutes?|seconds?|decades?|centuries)$/;
/**
 * A height chart's bars, when a phrase acts one out: growth (its figures, or rising bars of its own when it has no
 * figure or says "doubled"), or a comparison by size with a figure to show ("the tallest at 381 meters"); a year or a
 * length of time is never a bar.
 */
function heightOf(p: readonly Word[], text: string): Word[] | null {
  const lower = text.toLowerCase();
  const figures = p.filter((w, i) => /\d/.test(bare(w.text)) && !YEAR.test(bare(w.text)) && !DURATION.test(clean(p[i + 1]?.text ?? "")));
  const plainRise = RISE.test(lower) && (figures.length > 0 || /\b(doubled|doubles|tripled|triples)\b/.test(lower) || !/\d/.test(lower.replace(/\b(1[5-9]\d\d|20\d\d)\b/g, "")));
  return plainRise || (BIGGER.test(lower) && figures.length) ? figures : null;
}
/** A named place after one of these ("in Paris", "to New York", "on Fifth Avenue"). */
const PLACE_PREP = new Set("in to from at across near through into toward towards around via on".split(" "));
const NOT_PLACE = new Set(
  "i i'm i've i'll i'd monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december god christmas easter instagram youtube tiktok google".split(" "),
);
const STREET = /^(street|st|avenue|ave|road|rd|lane|boulevard|blvd|square|bridge|park|station|plaza)$/i;
function placesIn(p: readonly Word[]): Array<{ text: string; at: number }> {
  const out: Array<{ text: string; at: number }> = [];
  for (let i = 0; i < p.length - 1; i++) {
    if (!PLACE_PREP.has(clean(p[i]!.text)) || /[.!?;:,]$/.test(p[i]!.text.trim())) continue;
    let j = i + 1;
    if (clean(p[j]!.text) === "the") j++;
    const name: Word[] = [];
    while (j < p.length && name.length < 3) {
      const b = bare(p[j]!.text);
      if (!/^\p{Lu}/u.test(b) || NOT_PLACE.has(clean(b))) break;
      name.push(p[j]!);
      if (/[.!?;:,]$/.test(p[j]!.text.trim())) break;
      j++;
    }
    // "Bend, Oregon": the larger place said after it, past its comma, is part of its name.
    const more = p[j + 1];
    if (name.length && /,$/.test(name[name.length - 1]!.text.trim()) && more && /^\p{Lu}/u.test(bare(more.text)) && !NOT_PLACE.has(clean(more.text)) && !isStop(bare(more.text))) name.push(more);
    if (name.length) out.push({ text: name.map((w, k) => bare(w.text) + (k < name.length - 1 && /,$/.test(w.text.trim()) ? "," : "")).join(" "), at: name[0]!.start });
  }
  return out;
}

/** What appears in the world for a line, in order: the first that matches. */
const HERO_WORDS: Array<[ArchiveHero, RegExp]> = [
  ["tower", /\b(towers?|skyscrapers?|tallest|taller|built|build|builds|building|buildings|floors|storeys|stories|construction|skyline|downtown|empire)\b/],
  ["coins", /[$₹€£]\d|\b(money|cash|salary|salaries|income|savings?|saved|save|spend|spent|spending|paid|pay|pays|debt|debts|loans?|rich|wealth|wealthy|invest|investing|investment|budget|prices?|costs?|banks?|profits?|revenue|dollars?|bucks|rupees|euros|pounds|paycheck|rent|afford)\b/],
  ["phone", /\b(phones?|screens?|scroll|scrolling|apps?|notifications?|texts?|texting|instagram|tiktok|youtube|online|internet|emails?)\b/],
  ["cup", /\b(coffee|tea|water|drink|drinks|drank|drinking|cups?|glass|caffeine|breakfast)\b/],
  ["sun", /\b(sun|sunlight|sunrise|sunset|sunny|sunshine|daylight|outside|outdoors|summer)\b/],
  ["clock", /\b(morning|mornings|routines?|hours?|minutes?|clock|alarm|o'clock|daily|schedule|wake|woke|deadline)\b/],
  ["house", /\b(home|homes|house|houses|family|families|apartments?|mortgage|kitchen|bedroom|neighbou?rhood|tenants?|landlords?)\b/],
  ["factory", /\b(company|companies|factory|factories|business|businesses|industry|industries|brands?|startups?|offices?|workers?|employees?|jobs?|career|boss|corporation|production|manufactur\w*)\b/],
  ["book", /\b(books?|read|reading|learn|learned|learning|study|studied|studying|school|college|university|lessons?|teachers?|students?|knowledge)\b/],
  ["crowd", /\b(people|everyone|everybody|crowds?|population|citizens|public|customers|users|fans|audience|strangers)\b/],
  ["plane", /\b(fly|flew|flight|flights|planes?|airport|travel|travell?ed|trips?|abroad|overseas|holiday|vacation|journey|tourists?)\b/],
];
/** What can stand in the sky alone (before the street is in), or rise from behind the horizon. */
const SKY_THINGS = new Set<ArchiveHero>(["clock", "sun", "plane", "tower", "factory"]);
/** Every thing a line is about, in that order. */
const heroesOf = (text: string): ArchiveHero[] => HERO_WORDS.filter(([, re]) => re.test(text.toLowerCase())).map(([h]) => h);
/** A dark line turns the city to dusk. */
const DUSK = /\b(empty|alone|lonely|dark|darkness|night|lost|fell|crash|crashed|collapsed?|died|dead|death|closed|broke|bankrupt|failed|failure|gone|worst|disaster|ruined|abandoned|nobody|silence)\b/;

/**
 * How Archive draws a graphic: the variant asked for (map, timeline, pie, height; scene is the world, chip the
 * phrase's word, steps a timeline, chart a height chart, crowd a pie), when it has what it needs (a pie needs a share);
 * else its type's way: a number counts up, a list is a timeline of its items, the rest set the phrase's word.
 */
export function archiveWay(g: Graphic): ArchiveWay | null {
  if (g.type === "progress") return null;
  switch (g.variant) {
    case "map":
      return "map";
    case "timeline":
    case "steps":
      return "timeline";
    case "height":
    case "chart":
      return "height";
    case "pie":
    case "crowd":
      if (shareOf(`${g.value ?? ""} ${g.text ?? ""}`)) return "pie";
      break;
    case "scene":
      return "world";
    case "chip":
      return "word";
  }
  if (g.type === "number") return g.value && /\d/.test(g.value) ? "number" : "word";
  if (g.type === "list") return "timeline";
  return "word";
}

type Picture = "world" | "map" | "timeline" | "pie" | "height";

/** One phrase of the voiceover (or a graphic with no words under it): its word, and what it acts out. */
interface Idea {
  a: number;
  b: number;
  words: Word[];
  g?: Graphic;
  hero: string;
  kicker: string;
  tail: string;
  /** A number shown counting up (or a year, shown as it is). */
  value?: string;
  picture: Picture;
  /** map: the places; timeline: the years or the items; height: the bars. */
  marks: Array<{ text: string; at: number }>;
  share?: string;
  label?: string;
  street?: boolean;
  /** What it brings into the world (the first not there yet). */
  things?: ArchiveHero[];
  dusk?: boolean;
}

const cap = (s: string) => (s && /^\p{Ll}/u.test(s) ? s.charAt(0).toUpperCase() + s.slice(1) : s);
/** A word shown huge: as said, its first letter capitalised; a figure as it is ("$2M"). */
const shown = (t: string) => (/\d/.test(t) ? t : cap(t.toLowerCase() === t || t.toUpperCase() === t ? t.toLowerCase() : t));
const plain = (ws: readonly Word[]) => ws.map((w) => bare(w.text)).filter(Boolean).join(" ");
/** At most n words, cut at the end (or at the start: `fromEnd`), never longer than `chars`. */
function trimWords(ws: readonly Word[], n: number, chars: number, fromEnd = false): string {
  let pick = fromEnd ? ws.slice(-n) : ws.slice(0, n);
  while (pick.length > 1 && plain(pick).length > chars) pick = fromEnd ? pick.slice(1) : pick.slice(0, -1);
  // A name isn't cut in two ("in New | York"): the part of it that would show goes too.
  if (pick.length < ws.length) {
    if (fromEnd) {
      const before = ws[ws.length - pick.length - 1];
      while (pick.length && capital(before) && capital(pick[0])) pick = pick.slice(1);
    } else {
      const next = ws[pick.length];
      while (pick.length && capital(next) && capital(pick[pick.length - 1])) pick = pick.slice(0, -1);
    }
    // Cut short, it doesn't hang on a small word ("into savings the day you"): those go from the cut end.
    if (fromEnd) while (pick.length > 1 && LEAN.has(clean(pick[0]!.text)) && !/^(a|an|the)$/i.test(clean(pick[0]!.text))) pick = pick.slice(1);
    else while (pick.length > 1 && (isStop(clean(pick[pick.length - 1]!.text)) || LEAN.has(clean(pick[pick.length - 1]!.text)))) pick = pick.slice(0, -1);
  }
  const s = plain(pick);
  return s.length > chars ? "" : s;
}
/** A word written with a capital (a name, or a sentence's first word), not "I". */
const capital = (w?: Word) => Boolean(w && /^\p{Lu}/u.test(bare(w.text)) && !NOT_PLACE.has(clean(bare(w.text))));
const isCount = (v: string) => /\d/.test(v) && !YEAR.test(v);

/** The graphic a phrase belongs to: the one overlapping it most (at least a third of the phrase or of the graphic). */
function graphicOf(gs: Graphic[], a: number, b: number): Graphic | undefined {
  let best: Graphic | undefined;
  let top = 0;
  for (const g of gs) {
    const o = Math.min(b, g.end) - Math.max(a, g.start);
    if (o <= 0 || o < 0.33 * Math.min(b - a, g.end - g.start)) continue;
    if (o > top) {
      top = o;
      best = g;
    }
  }
  return best;
}

/** The words before and after a phrase's word (from..to), as its paper label and its italic line. */
/** Words a phrase can't be cut right after ("Three | quarters", "the | beans"), and words it can't start on ("them"). */
const DETERMINER = new Set("a an the this that these those every each no my your his her its our their one two three four five six seven eight nine ten".split(" "));
const OBJECT = new Set("them it him her us me".split(" "));
/**
 * The label over a word: the words said before it in its clause, whole when they fit (6 words, 32 letters), else the
 * longest end of them that starts a phrase ("dry in the sun for", not "beans dry in the sun for").
 */
function labelOf(ws: readonly Word[]): string {
  const fits = (x: readonly Word[]) => x.length <= 6 && plain(x).length <= 32;
  if (fits(ws)) return plain(ws);
  for (let s = 1; s < ws.length; s++) {
    let k = s;
    while (k < ws.length - 1 && LEAN.has(clean(ws[k]!.text)) && !/^(a|an|the)$/.test(clean(ws[k]!.text))) k++;
    const x = ws.slice(k);
    const prev = clean(ws[k - 1]!.text);
    if (!fits(x) || x.length < 2 || DETERMINER.has(prev) || /^\d/.test(prev) || OBJECT.has(clean(ws[k]!.text)) || (capital(ws[k - 1]) && capital(ws[k]))) continue;
    return plain(x);
  }
  return trimWords(ws, 4, 30, true);
}

function around(p: readonly Word[], from: number, to: number): { kicker: string; tail: string } {
  // Within its own clause: the label starts after the last stop before the word, the line ends at the first after it.
  const ends = (w: Word) => /[,.;:!?]["')\]]?$/.test(w.text.trim());
  const before = p.slice(0, from);
  const cut = before.reduce((c, w, i) => (ends(w) ? i + 1 : c), 0);
  const after = p.slice(to + 1);
  let stop = ends(p[to]!) ? 0 : after.findIndex(ends) + 1 || after.length;
  // A place after it ("... in New York") is the map's to tell: the line stops before it.
  const place = after.findIndex((w, i) => PLACE_PREP.has(clean(w.text)) && capital(after[i + 1]));
  if (place >= 0) stop = Math.min(stop, place);
  // Words that say nothing alone make no label ("the", "and so"), nor one small word a line ("it").
  const says = (t: string) => (t.split(/\s+/).some((w) => w && !isStop(clean(w)) && !LEAN.has(clean(w))) ? t : "");
  const tail = trimWords(after.slice(0, stop), 6, 32);
  let kicker = says(labelOf(before.slice(cut)));
  // A "not" just before the word is never left out: "you are not | 365% | better" (the label alone would say the opposite).
  const own = before.slice(cut);
  if (own.some((w) => NEGATION.test(clean(w.text))) && !kicker.split(/\s+/).some((w) => NEGATION.test(clean(w)))) kicker = trimWords(own, 5, 30, true);
  if (!kicker && cut > 0) {
    // Words that say nothing before it ("In one year, that's over 6,000"): a short clause before is its label.
    const from = before.slice(0, cut - 1).reduce((c, w, i) => (ends(w) ? i + 1 : c), 0);
    if (cut - from <= 4) kicker = says(trimWords(before.slice(from, cut), 4, 30, true));
  }
  return { kicker, tail: tail.includes(" ") ? tail : says(tail) };
}
/** Words that turn a line around. */
const NEGATION = /^(not|no|never|none|nobody|nothing|neither|nor|without|cannot)$|n't$/;
/** Small words that say little huge on their own ("off", "like", "one", "almost"). */
const WEAK = /^(off|up|out|on|in|no|yes|too|now|all|got|get|did|was|way|lot|bit|own|end|ok|okay|like|one|both|almost|nearly|about|around|over|under|just|still|even|also|some|much|very|really|said|says|say|have|has|had|will|would|can|could|should|must|might|does|done|been|being|am|is|are|were)$/i;
/** The phrase's word, as Headline picks it (a marked word, a figure, else a strong word late in it), never a small one. */
function archiveKey(p: readonly Word[], hints: Set<string>, last: string): number {
  let best = 0;
  let top = -Infinity;
  p.forEach((w, i) => {
    const b = bare(w.text);
    const c = clean(b);
    if (!c) return;
    const token = clean(giantAt(p, i).text);
    let v = Math.min(10, c.length) + (6 * i) / Math.max(1, p.length - 1);
    if (isStop(b) || WEAK.test(b) || (c.length < 3 && !/\d/.test(c))) v -= 20;
    if (/\d/.test(token)) v += 10;
    if (hints.has(c) || hints.has(token)) v += 40;
    if (token === last) v -= 30;
    if (v >= top) {
      top = v;
      best = i;
    }
  });
  return giantAt(p, best).from;
}

/** When each of a graphic's items is said: the first word that starts like the item's first strong word, else spread. */
function itemTimes(g: Graphic, items: string[], spoken: readonly Word[]): Array<{ text: string; at: number }> {
  let after = g.start - 0.3;
  const span = Math.max(0.6, g.end - g.start);
  return items.map((text, i) => {
    const key = text.split(/\s+/).map(clean).find((w) => w.length >= 3 && !isStop(w)) ?? clean(text.split(/\s+/)[0] ?? "");
    const hit = key ? spoken.find((w) => w.start >= after && w.start <= g.end + 0.5 && clean(bare(w.text)).startsWith(key.slice(0, 5))) : undefined;
    const at = hit ? hit.start : g.start + (span * (i + 0.25)) / items.length;
    after = at + 0.2;
    return { text, at: r3(at) };
  });
}

function ideaOf(edl: EDL, p: Word[], g: Graphic | undefined, last: string, spoken: readonly Word[]): Idea {
  const a = p.length ? p[0]!.start : g!.start;
  const b = p.length ? p[p.length - 1]!.end : g!.end;
  const said = plain(p);
  const way = g ? archiveWay(g) : null;
  const gText = (g?.text ?? "").trim();
  let hero = "";
  let kicker = "";
  let tail = "";
  let value: string | undefined;
  if (p.length) {
    const hints = phraseHints(edl, a, b);
    let k = archiveKey(p, hints, last);
    let at = giantAt(p, k);
    // A place said with no figure is the word, as the map shows it ("from New York", "in Bend, Oregon").
    const hinted = p.some((w) => hints.has(clean(bare(w.text))));
    const place = (!g || way === "map") && !hinted && !/\d/.test(said) ? placesIn(p)[0] : undefined;
    const from = place ? p.findIndex((w) => w.start === place.at) : -1;
    if (place && from >= 0) {
      const n = place.text.split(/\s+/).length;
      at = { text: place.text, from, to: from + n - 1 };
      k = from;
    }
    // A length of time said in words is one ("two weeks", "twelve minutes").
    if (DURATION.test(clean(p[k]!.text)) && at.to === at.from && k > 0 && NUM_WORDS[clean(p[k - 1]!.text)] && !/[.!?;:,]$/.test(p[k - 1]!.text.trim())) {
      at = { text: `${bare(p[k - 1]!.text)} ${bare(p[k]!.text)}`, from: k - 1, to: k };
    }
    // A share said in words is shown as one ("98 percent" → "98%").
    if (/^\d[\d.,]*$/.test(at.text) && /^percent$/.test(clean(p[at.to + 1]?.text ?? ""))) at = { text: `${at.text}%`, from: at.from, to: at.to + 1 };
    // A name said in a few words shows whole ("Fifth Avenue", "New York").
    if (!/\d/.test(at.text) && capital(p[k])) {
      const open = (i: number) => !/[.!?;:,]$/.test(p[i]!.text.trim());
      let i = k;
      let j = k;
      while (i > 0 && capital(p[i - 1]) && open(i - 1) && !isStop(bare(p[i - 1]!.text))) i--;
      while (j < p.length - 1 && capital(p[j + 1]) && open(j)) j++;
      const name = p.slice(i, j + 1).map((w) => bare(w.text)).join(" ");
      if (j > i && name.length <= 22) at = { text: name, from: i, to: j };
    }
    const raw = at.to > at.from ? at.text : bare(p[k]!.text);
    hero = /\d/.test(at.text) ? at.text : shown(raw);
    ({ kicker, tail } = around(p, at.from, at.to));
    if (/\d/.test(hero)) value = hero;
  }
  // A graphic's word or figure goes on the phrase that says it (or its first phrase, when no phrase does); the other
  // phrases under a long graphic keep their own words.
  const under = g ? spoken.filter((w) => w.end > g.start - 0.3 && w.start < g.end + 0.3) : [];
  const mine = (match: (w: Word) => boolean) => {
    if (!p.length || !under.length) return true;
    const hit = under.find(match);
    return p.includes(hit ?? under[0]!);
  };
  // The edit's own word for the phrase: an emphasis or a callout of a few words shows whole, a longer one its key word.
  if (g && (way === "word" || way === "number") && (g.type !== "number" || !g.value)) {
    const w = gText.split(/\s+/).filter(Boolean);
    const own = w.length && w.length <= 3 && gText.length <= 18 ? gText : keyWord(gText);
    const says = (x: Word) => clean(bare(x.text)) === clean(own.split(/\s+/)[0]!);
    // A call to action shows only where it's said: one that isn't (the rule-based "Follow for more" over the last
    // line) would hide what is, so that line keeps its own word.
    if (own && (g.type !== "cta" || !under.length || under.some(says)) && mine(says)) {
      const first = clean(own.split(/\s+/)[0]!);
      const k = p.findIndex((x) => clean(bare(x.text)) === first);
      hero = shown(own.length > 3 && own === own.toUpperCase() ? own.toLowerCase() : own);
      value = /\d/.test(own) && own.split(/\s+/).length === 1 ? own : undefined;
      // Its label and line come from around it as said; a word that isn't said has none.
      if (k >= 0) ({ kicker, tail } = around(p, k, k + own.split(/\s+/).length - 1));
      else kicker = tail = "";
    }
  }
  const v0 = clean(g?.value ?? "");
  if (g?.type === "number" && g.value && /\d/.test(g.value) && mine((x) => clean(bare(x.text)) === v0 || (Boolean(v0) && clean(bare(x.text)).startsWith(v0)))) {
    value = g.value.trim();
    hero = value;
    const v = clean(value);
    const k = p.findIndex((x) => clean(bare(x.text)) === v || (v && clean(bare(x.text)).startsWith(v)));
    const lbl = gText.toLowerCase().includes(value.toLowerCase()) ? gText.replace(new RegExp(value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), "").trim() : gText;
    if (k >= 0) ({ kicker, tail } = around(p, k, k));
    else kicker = tail = "";
    if (lbl && lbl.length <= 30) tail = lbl;
  }
  if (!hero) hero = shown(keyWord(gText) || "…");

  // What the phrase acts out.
  const marks: Idea["marks"] = [];
  let picture: Picture = "world";
  let share: string | undefined;
  let street: boolean | undefined;
  const text = `${said} ${gText} ${g?.value ?? ""}`;
  const places = placesIn(p);
  const years = yearsIn(p);
  const gWay = way === "map" || way === "timeline" || way === "pie" || way === "height" || way === "world" ? way : null;
  if (gWay && g) {
    picture = gWay;
    const items = (g.items ?? []).map((s) => s.trim()).filter(Boolean);
    // Marks are timed over the whole graphic, so every phrase under it gives the same ones (their picture is one).
    const timed = (named: string[], n: number) => marks.push(...itemTimes(g, named.slice(0, n), spoken));
    if (gWay === "map") {
      const named = items.length ? items : places.length ? places.map((x) => x.text) : [gText || hero];
      timed(named, 4);
      for (const m of marks) m.at = places.find((x) => x.text === m.text)?.at ?? m.at;
      street = marks.some((m) => STREET.test(m.text.split(/\s+/).pop() ?? ""));
    } else if (gWay === "timeline") {
      const inText = yearsIn(`${gText} ${g.value ?? ""}`.split(/\s+/).map((t) => ({ text: t, start: a, end: a })));
      timed(items.length ? items : inText.length ? inText : years, 5);
    } else if (gWay === "height") timed(items.length ? items : g.value ? [g.value] : [], 4);
    else if (gWay === "pie") share = shareOf(`${g.value ?? ""} ${gText}`)?.label;
  } else if (places.length) {
    picture = "map";
    marks.push(...places.slice(0, 4));
    street = places.some((m) => STREET.test(m.text.split(/\s+/).pop() ?? ""));
  } else if (years.length) {
    picture = "timeline";
    for (const y of years) marks.push({ text: y, at: p.find((w) => bare(w.text).startsWith(y))?.start ?? a });
  } else if (shareOf(text)) {
    picture = "pie";
    share = shareOf(text)!.label;
  } else if (heightOf(p, text)) {
    picture = "height";
    for (const w of heightOf(p, text)!.slice(0, 4)) marks.push({ text: bare(w.text), at: w.start });
  }
  const things = picture === "world" ? heroesOf(text) : [];
  return {
    a,
    b,
    words: p,
    ...(g ? { g } : {}),
    hero,
    kicker,
    tail,
    ...(value ? { value } : {}),
    picture,
    marks,
    ...(share ? { share } : {}),
    ...(gText && gWay && gWay !== "world" && g?.type !== "number" ? { label: gText } : {}),
    ...(street ? { street } : {}),
    ...(things.length ? { things } : {}),
    ...(DUSK.test(text.toLowerCase()) ? { dusk: true } : {}),
  };
}

/** A picture needs this long on screen to read (seconds): a shorter one takes time from the world after it. */
const READ: Record<Picture, number> = { world: 1.2, map: 2.4, timeline: 2.2, pie: 2.2, height: 2.4 };

function beat(kind: Beat["kind"], z: Beat["z"], start: number, end: number, more: Partial<Beat> = {}): Beat {
  return { id: 0, kind, z, text: "", start: r3(start), end: r3(end), slot: z === "front" ? "top" : "behind", scene: 0, variant: 0, tone: 0, ...more };
}

/**
 * Archive's beats: a word (or number) in front for every phrase, and its pictures behind (engine/looks/archive-page.ts
 * draws both). Ideas next to each other that act out the same thing share one picture: the world goes on building,
 * one map takes every place said, one timeline every year.
 */
/**
 * An idea's length: a clause of 1.4 s or more (an opening year or name said alone from .6 s: "In 1927,"), a sentence of
 * a second or more, at most 3.8 s or 11 words.
 */
const IDEA = { pause: 0.3, clause: 1.4, min: 1, alone: 0.6, max: 3.8, words: 11 };
const SENTENCE_END = /[.!?;:…]["'”’)\]]*$/;
const COMMA = /,["'”’)\]]*$/;
/** Words a long sentence splits before ("… | and the ocean felt smaller"), and words a part shouldn't end or start on. */
const JOINS = new Set("and but so then because until while when where which who after before".split(" "));
const LEAN = new Set("a an the of to in on at for with from by into onto as and or but so than that if my your his her its our their is are was were be been will would can could should have has had do does did very not no".split(" "));
const CARRY = new Set("is are was were will would can could should have has had do does did than of".split(" "));

/**
 * The voiceover cut into Archive's ideas, one picture each: sentences (to a sentence's end or a pause), then clauses
 * (to a comma) of a second or more; a shorter clause joins its neighbour in the sentence unless it's a year, a figure or
 * a name said on its own ("In 1927,", "in Bend,"), and a sentence too long for one idea splits near its middle, at a
 * comma or before a joining word if it can.
 */
export function archivePhrases(spoken: readonly Word[]): Word[][] {
  const len = (p: readonly Word[]) => p[p.length - 1]!.end - p[0]!.start;
  const sentences: Word[][] = [];
  let cur: Word[] = [];
  for (const w of spoken) {
    const prev = cur[cur.length - 1];
    if (prev && (w.start - prev.end >= IDEA.pause || SENTENCE_END.test(prev.text.trim()))) {
      sentences.push(cur);
      cur = [];
    }
    cur.push(w);
  }
  if (cur.length) sentences.push(cur);
  const out: Word[][] = [];
  for (const s of sentences) {
    // Its clauses, the short ones joined to a neighbour.
    const parts: Word[][] = [];
    let c: Word[] = [];
    for (const w of s) {
      c.push(w);
      if (COMMA.test(w.text.trim())) {
        parts.push(c);
        c = [];
      }
    }
    if (c.length) parts.push(c);
    const alone = (p: readonly Word[], first: boolean) =>
      len(p) >= IDEA.alone && COMMA.test(p[p.length - 1]!.text.trim()) && p.some((w, i) => /\d/.test(w.text) || ((i > 0 || !first) && capital(w)));
    for (let i = 0; i < parts.length && parts.length > 1; i++) {
      const p = parts[i]!;
      if (len(p) >= IDEA.clause || alone(p, i === 0)) continue;
      const next = parts[i + 1];
      const prev = parts[i - 1];
      const fitsNext = next && len([...p, ...next]) <= IDEA.max + 0.4;
      const fitsPrev = prev && len([...prev, ...p]) <= IDEA.max + 0.4 && (len(p) < IDEA.min || !alone(prev, i === 1));
      if (!fitsNext && prev && !fitsPrev && len(p) >= IDEA.min) continue;
      // An opening clause ("Then food,") leads into the next; a closing one ("Oregon.") ends the last.
      if (fitsNext && (COMMA.test(p[p.length - 1]!.text.trim()) || !fitsPrev)) {
        parts.splice(i, 2, [...p, ...next]);
        i--;
      } else if (fitsPrev) {
        parts.splice(i - 1, 2, [...prev, ...p]);
        i -= 2;
      }
    }
    // Clauses too long for one idea split near their middle.
    const split = (p: Word[]): void => {
      if (len(p) <= IDEA.max && p.length <= IDEA.words) {
        out.push(p);
        return;
      }
      let best = -1;
      let top = -Infinity;
      for (let j = 1; j < p.length; j++) {
        const before = p.slice(0, j);
        const after = p.slice(j);
        if (len(before) < IDEA.min || len(after) < IDEA.min || giantAt(p, j - 1).to >= j) continue;
        const ends = clean(p[j - 1]!.text);
        const starts = clean(p[j]!.text);
        let v = -Math.abs(len(before) - len(after));
        if (JOINS.has(starts)) v += 1.2;
        if (LEAN.has(ends) || CARRY.has(starts)) v -= 3;
        if (v > top) {
          top = v;
          best = j;
        }
      }
      if (best < 0) {
        out.push(p);
        return;
      }
      split(p.slice(0, best));
      split(p.slice(best));
    };
    parts.forEach(split);
  }
  // A short sentence left alone ("Yes.") joins the closer neighbour a moment away.
  for (let i = 0; i < out.length; i++) {
    const p = out[i]!;
    if (len(p) >= IDEA.min || out.length < 2 || COMMA.test(p[p.length - 1]!.text.trim())) continue;
    const next = out[i + 1];
    const prev = out[i - 1];
    const toNext = next ? next[0]!.start - p[p.length - 1]!.end : Infinity;
    const toPrev = prev ? p[0]!.start - prev[prev.length - 1]!.end : Infinity;
    if (next && toNext <= toPrev && toNext < 0.6 && len([...p, ...next]) <= IDEA.max + 0.4) {
      out.splice(i, 2, [...p, ...next]);
      i--;
    } else if (prev && toPrev < 0.6 && len([...prev, ...p]) <= IDEA.max + 0.4) {
      out.splice(i - 1, 2, [...prev, ...p]);
      i -= 2;
    }
  }
  return out;
}

export function archiveBeats(edl: EDL): Beat[] {
  const D = edl.duration;
  const spoken = (edl.words ?? []).filter((w) => w.end > 0 && w.start < D && bare(w.text));
  const gs = (edl.graphics ?? []).filter((g) => g.type !== "progress" && g.start < D);
  const phrases = archivePhrases(spoken);
  const ideas: Idea[] = [];
  let last = "";
  for (const p of phrases) {
    const a = p[0]!.start;
    const b = p[p.length - 1]!.end;
    // A word isn't the next phrase's too, but a figure can be ("over 100 meters", then "over 100 kilometers").
    const idea = ideaOf(edl, p, graphicOf(gs, a, b), p.some((w) => /\d/.test(w.text)) ? "" : last, spoken);
    ideas.push(idea);
    last = clean(idea.hero);
  }
  // Graphics with no words under them (a silent stretch, or an edit without words) are ideas of their own.
  for (const g of gs) {
    if (ideas.some((x) => x.g === g) || spoken.some((w) => w.start < g.end && w.end > g.start)) continue;
    ideas.push(ideaOf(edl, [], g, "", spoken));
  }
  ideas.sort((x, y) => x.a - y.a);
  if (!ideas.length) ideas.push({ a: 0.2, b: Math.max(0.2, D - 0.2), words: [], hero: "", kicker: "", tail: "", picture: "world", marks: [] });

  // The words, in front: each up a moment before it's said and on until the next.
  const fronts: Beat[] = [];
  ideas.forEach((x, i) => {
    if (!x.hero) return;
    const next = ideas[i + 1];
    // A word said right after a short one ("In 1927, | no one…") waits until that one has had its moment.
    const before = fronts[fronts.length - 1];
    const start = Math.max(0, x.a - ARCHIVE.lead, before ? before.start + 0.95 : 0);
    const end = Math.min(D, next ? Math.min(next.a - ARCHIVE.lead - 0.04, x.b + 2.2) : x.b + 1.4);
    const count = x.value && x.value === x.hero;
    fronts.push(
      beat(count ? "number" : "big", "front", start, Math.max(end, start + 0.9), {
        text: count ? x.tail : x.hero,
        ...(count ? { value: x.value } : {}),
        ...(x.kicker ? { kicker: x.kicker } : {}),
        ...(!count && x.tail ? { tail: x.tail } : {}),
        tone: i,
      }),
    );
  });
  fronts.forEach((f, i) => {
    const next = fronts[i + 1];
    if (next && f.end < next.start - 0.06 && next.start - f.end < 0.4) f.end = r3(next.start - 0.06);
  });

  // The pictures, behind: runs of ideas acting out the same thing, each held until the next.
  type Run = { picture: Picture; a: number; ideas: Idea[] };
  const runs: Run[] = [];
  for (const x of ideas) {
    const prev = runs[runs.length - 1];
    const joins = prev && prev.picture === x.picture && x.picture !== "pie" && !(x.g && x.g !== prev.ideas[prev.ideas.length - 1]!.g && x.picture !== "world");
    if (joins) prev.ideas.push(x);
    else runs.push({ picture: x.picture, a: x.a, ideas: [x] });
  }
  // A chart, a map or a timeline gets the time it needs to read, from the world after it.
  for (let i = 0; i < runs.length - 1; i++) {
    const r = runs[i]!;
    const next = runs[i + 1]!;
    const want = r.a + READ[r.picture];
    if (r.picture !== "world" && next.picture === "world" && next.a < want) {
      const after = runs[i + 2]?.a ?? D;
      if (after - want < READ.world) {
        r.ideas.push(...next.ideas);
        runs.splice(i + 1, 1);
        i--;
      } else next.a = want;
    } else if (r.picture !== "world" && next.picture !== "world" && next.a < want) {
      // Chart after chart ("In 1927," then a map): the first stays up as long as the next still has its time.
      const after = runs[i + 2]?.a ?? D;
      const at = Math.min(want, after - READ[next.picture]);
      if (at >= r.a + 1.2) next.a = Math.max(next.a, at);
      else if (next.a - r.a < 1.2) {
        next.a = r.a;
        next.ideas.unshift(...r.ideas);
        runs.splice(i, 1);
        i = Math.max(-1, i - 2);
      }
    } else if (r.picture === "world" && next.picture !== "world" && next.a - r.a < 1.2) {
      // A moment of city before a chart: the chart comes in at once.
      next.a = r.a;
      next.ideas.unshift(...r.ideas);
      runs.splice(i, 1);
      i = Math.max(-1, i - 2);
    }
  }
  const years = [...new Set(ideas.filter((x) => x.picture === "timeline").flatMap((x) => x.marks.map((m) => m.text)).filter((t) => /^\d{4}$/.test(t)).map(Number))].sort((x, y) => x - y);
  const range = years.length ? decades(years) : null;
  const behind: Beat[] = [];
  let built = false;
  runs.forEach((r, i) => {
    const start = Math.max(0, r.a - ARCHIVE.lead);
    const end = Math.min(D, runs[i + 1] ? runs[i + 1]!.a - ARCHIVE.lead - 0.04 : D);
    if (end - start < 0.6) return;
    const first = r.ideas[0]!;
    const marks = r.ideas.flatMap((x) => x.marks).filter((m, k, all) => all.findIndex((o) => o.text.toLowerCase() === m.text.toLowerCase()) === k);
    switch (r.picture) {
      case "world": {
        const steps: Array<{ text: string; at: number }> = [];
        let ready = start + 0.15;
        // While only the sky is up, the first line's thing can come if it belongs in the sky or rises from the horizon.
        let skyOnly = false;
        let cityReady = 0;
        if (!built) {
          // The city builds itself: the sky on the first line, the skyline and the street on the second (both at once
          // on a short first stretch).
          const second = r.ideas[1];
          if (second && second.a - start >= 1.3 && end - second.a >= 1.6) {
            steps.push({ text: "sky", at: r3(start + 0.12) }, { text: "city", at: r3(second.a) });
            ready = start + 0.12 + ARCHIVE.build;
            cityReady = second.a + ARCHIVE.build;
            skyOnly = true;
          } else {
            steps.push({ text: "city", at: r3(start + 0.12) });
            ready = start + 0.12 + ARCHIVE.build + 0.3;
          }
          built = true;
        }
        // Then each line brings what it's about into the city as its word comes up (the page keeps two at a time), and a
        // dark line turns it to dusk: on the line's own word, so the words change colour with the sky.
        const things = new Set<ArchiveHero>();
        let dusk = false;
        let duskAt = 0;
        for (const [n, x] of r.ideas.entries()) {
          if (n === 1) ready = Math.max(ready, cityReady);
          const said = r3(x.a - ARCHIVE.lead);
          const at = r3(Math.max(ready, said));
          if (x.dusk && !dusk && at === said && at < end - 1.2) {
            steps.push({ text: "dusk", at });
            dusk = true;
            duskAt = at;
          } else if (dusk && !x.dusk && at === said && at - duskAt >= 3.5 && at < end - 1.2) {
            // The dark stretch is over: day again.
            steps.push({ text: "day", at });
            dusk = false;
          }
          const thing = x.things?.find((h) => !things.has(h) && (!skyOnly || n > 0 || SKY_THINGS.has(h)));
          if (thing && at + 0.15 <= x.b && at < end - 1.1) {
            steps.push({ text: thing, at: r3(at + 0.15) });
            things.add(thing);
            // A plane crosses the sky: the next thing waits until it's nearly gone.
            ready = Math.max(ready, at + (thing === "plane" ? 2.6 : 0.8));
          }
        }
        steps.sort((x, y) => x.at - y.at);
        const what = steps.map((s) => s.text);
        behind.push(beat("world", "behind", start, end, { text: what.join(" "), items: steps, ...(steps.some((s) => s.text === "sky" || s.text === "city") ? { value: "build" } : {}) }));
        break;
      }
      case "map":
        behind.push(beat("map", "behind", start, end, { text: first.label ?? marks.map((m) => m.text).join(" → "), items: landings(marks.slice(0, 4), start, end, { first: 0.5, gap: 0.3, by: 1.6, shift: ARCHIVE.pin, lead: true }), value: r.ideas.some((x) => x.street) ? "plan" : "chart" }));
        break;
      case "timeline": {
        const yearMarks = marks.every((m) => /^\d{4}$/.test(m.text));
        behind.push(beat("timeline", "behind", start, end, { tone: r.ideas.some((x) => x.dusk) ? 1 : 0, text: first.label ?? "", items: landings(marks.slice(0, 5), start, end, { first: 0.45, gap: 0.3, by: 1.4 }), ...(yearMarks && range ? { value: `${range[0]}–${range[1]}` } : {}) }));
        break;
      }
      case "pie":
        behind.push(beat("pie", "behind", start, end, { tone: r.ideas.some((x) => x.dusk) ? 1 : 0, text: first.label ?? "", value: first.share ?? "50%" }));
        break;
      case "height":
        behind.push(beat("height", "behind", start, end, { text: first.label ?? "", items: landings(marks.slice(0, 4), start, end, { first: 0.35, gap: 0.28, by: 2 }) }));
        break;
    }
  });
  const pictures = sequence(behind);
  const words = sequence(fronts);
  return [...pictures, ...words].sort((x, y) => x.start - y.start || (x.z === "behind" ? -1 : 1)).map((b, id) => ({ ...b, id }));
}

/**
 * When each of a chart's items lands: as it's said, in order (`gap` apart, the first `first` in), and in time to be seen
 * before the picture goes (`by` before its end): a figure said at the very end of its line comes with the line's word.
 */
function landings(marks: ReadonlyArray<{ text: string; at: number }>, start: number, end: number, o: { first: number; gap: number; by: number; shift?: number; lead?: boolean }): Array<{ text: string; at: number }> {
  let prev = -Infinity;
  return marks.map((m, k) => {
    // `lead`: the first lands as the picture comes (a map's first pin: the word above already names the place).
    const said = o.lead && k === 0 ? start : Math.min(m.at + (o.shift ?? 0), end - o.by);
    const at = Math.max(start + o.first + k * o.gap, prev + o.gap, said);
    prev = at;
    return { text: m.text, at: r3(at) };
  });
}

/** The decades around the years told, a decade of room each side, at least 30 years wide. */
function decades(years: number[]): [number, number] {
  let lo = Math.floor(years[0]! / 10) * 10 - 10;
  let hi = Math.ceil(years[years.length - 1]! / 10) * 10 + 10;
  while (hi - lo < 30) lo -= 10;
  return [lo, hi];
}

/**
 * The stages under the pictures (the sets), from the pictures: bare paper until the city is built (the sky, then the
 * city, each once its pieces are in place), the city (dusk from a dark line to the end of its stretch), a map's own
 * sheet, paper under a height chart; a timeline and a pie lie on whatever is there (paper or the city, not a map).
 */
export function archiveScenes(beats: Beat[], duration: number): Scene[] {
  const marks: Array<[number, number]> = [[0, STAGE.paper]];
  let stage: number = STAGE.paper;
  let built = false;
  const go = (t: number, s: number) => {
    if (s === stage) return;
    marks.push([r3(Math.max(0, t)), s]);
    stage = s;
  };
  for (const b of beats.filter((x) => x.z === "behind").sort((x, y) => x.start - y.start)) {
    if (b.kind === "world") {
      const steps = b.items ?? [];
      const builds = steps.filter((s) => s.text === "sky" || s.text === "city");
      if (builds.length) {
        go(b.start, STAGE.paper);
        for (const s of builds) go(s.at + ARCHIVE.settle, s.text === "sky" ? STAGE.sky : STAGE.city);
        built = true;
      } else go(b.start, STAGE.city);
      // Dusk (and day after it) comes on a word's start (archiveBeats puts it there), so the word is drawn for the sky
      // it's on.
      for (const s of steps) if (s.text === "dusk" || s.text === "day") go(s.at, s.text === "dusk" ? STAGE.dusk : STAGE.city);
    } else if (b.kind === "map") go(b.start, b.value === "plan" ? STAGE.plan : STAGE.chart);
    else if (b.kind === "height") go(b.start, STAGE.paper);
    // A timeline or a pie on a dark line (tone 1) lies on the city at dusk.
    else if (b.tone === 1 && built) go(b.start, STAGE.dusk);
    else if (stage === STAGE.chart || stage === STAGE.plan || stage === STAGE.dusk) go(b.start, built ? STAGE.city : STAGE.paper);
  }
  // Changes too close together keep the later one (the earlier would only flash); the first stage starts at 0.
  marks.sort((x, y) => x[0] - y[0]);
  const kept: Array<[number, number]> = [];
  for (const [t, s] of marks) {
    const prev = kept[kept.length - 1];
    if (prev && t - prev[0] < 0.7) kept.pop();
    const before = kept[kept.length - 1];
    if (!before || before[1] !== s) kept.push([before ? t : 0, s]);
  }
  return kept.filter(([t]) => t < duration).map(([start, variant], i, all) => ({ start, end: all[i + 1]?.[0] ?? duration, variant }));
}

/**
 * Archive's sounds: paper as each word's label lands, a count for a number, a whoosh as the sky drops and a slide as
 * the city rises, a sound for each thing that appears, a page turning onto a map, a pop for each pin, ticks along a
 * timeline, a pop and a count for a pie, rising steps for a height chart; a page turn on a stage change with nothing
 * else on it.
 */
export function archiveSfx(beats: Beat[], scenes: Scene[]): SfxEvent[] {
  const ev: SfxEvent[] = [];
  const THING: Record<ArchiveHero, SfxEvent["kind"]> = { tower: "grow", coins: "coin", phone: "notify", cup: "pop", sun: "shine", clock: "clock", house: "pop", factory: "thump", book: "page", crowd: "pop", plane: "whoosh" };
  for (const b of beats) {
    switch (b.kind) {
      case "big":
        ev.push({ t: b.start + 0.04, kind: "paper", intensity: "soft", gain: 0.55, priority: 1, why: `word ${b.text}` });
        break;
      case "number":
        if (b.value && isCount(b.value)) {
          ev.push({ t: b.start + 0.12, kind: "countup", span: ARCHIVE.count - 0.15, priority: 2, why: `${b.value} counting up` });
          ev.push({ t: b.start + ARCHIVE.count + 0.04, kind: "number-land", priority: 2, why: `${b.value} lands` });
        } else ev.push({ t: b.start + 0.1, kind: "stamp", intensity: "soft", gain: 0.7, priority: 2, why: `${b.value}` });
        break;
      case "world": {
        const steps = b.items ?? [];
        if (!steps.length || steps[0]!.at > b.start + 0.7) ev.push({ t: b.start + 0.05, kind: "page", intensity: "soft", gain: 0.6, priority: 2, why: "back to the city" });
        for (const s of steps) {
          if (s.text === "sky") ev.push({ t: s.at + 0.45, kind: "whoosh", intensity: "soft", gain: 0.8, priority: 2, why: "the sky drops in" });
          else if (s.text === "city") ev.push({ t: s.at + 0.3, kind: "slide-up", intensity: "medium", priority: 2, why: "the city rises" });
          else if (s.text === "dusk") ev.push({ t: s.at, kind: "swell", intensity: "soft", gain: 0.7, priority: 2, why: "dusk" });
          else if (s.text === "day") ev.push({ t: s.at + 0.05, kind: "shine", intensity: "soft", gain: 0.7, priority: 2, why: "day again" });
          else if (s.text in THING) ev.push({ t: s.at + (s.text === "plane" ? 1.1 : 0.12), kind: THING[s.text as ArchiveHero], intensity: "soft", ...(s.text === "clock" ? { span: 1 } : {}), priority: 2, why: s.text });
        }
        break;
      }
      case "map":
        ev.push({ t: b.start + 0.05, kind: "page", intensity: "medium", priority: 2, why: "a map" });
        (b.items ?? []).forEach((m, i) => {
          ev.push({ t: m.at + 0.18, kind: "pop", intensity: "soft", index: i, priority: 2, why: `pin ${m.text}` });
          if (i > 0) ev.push({ t: m.at - 0.25, kind: "swoosh", intensity: "soft", gain: 0.7, priority: 1, why: "the route" });
        });
        break;
      case "timeline":
        ev.push({ t: b.start + 0.1, kind: "slide-up", intensity: "soft", gain: 0.8, priority: 2, why: "a timeline" });
        (b.items ?? []).forEach((m, i) => ev.push({ t: m.at + 0.3, kind: "tick", index: i, priority: 2, why: `to ${m.text}` }));
        break;
      case "pie":
        ev.push({ t: b.start + 0.12, kind: "pop", intensity: "soft", priority: 2, why: "a pie chart" });
        ev.push({ t: b.start + 0.45, kind: "countup", span: 0.7, priority: 1, why: `${b.value} filling` });
        break;
      case "height":
        ev.push({ t: b.start + 0.1, kind: "grow", intensity: "soft", priority: 2, why: "a height chart" });
        (b.items ?? []).forEach((m, i) => ev.push({ t: m.at + 0.2, kind: "step", index: i, priority: 1, why: `bar ${m.text}` }));
        break;
    }
  }
  for (const s of scenes.slice(1)) if (!ev.some((e) => Math.abs(e.t - s.start) < 0.5)) ev.push({ t: s.start, kind: "page", intensity: "soft", gain: 0.7, priority: 2, why: "new stage" });
  return ev.sort((x, y) => x.t - y.t);
}
