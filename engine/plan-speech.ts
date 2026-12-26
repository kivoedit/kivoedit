import { z } from "zod";
import { generate, ThinkingLevel } from "./ai";
import type { DraftPlan, PlanContext } from "./plan-common";
import { looseText } from "./plan-ai";
import { fillerToken, hookFromNote, jumpCut } from "./plan-rules";
import { brollAvailable } from "./broll";
import { referenceContractFor } from "./editor-skills";
import { EMOJIS } from "./emoji";
import { GRAPHIC_TYPES, shotDuration, type Broll, type EDL, type Graphic, type Shot, type Usage, type Word } from "./types";
import { clamp, overlap } from "./util";

/**
 * The AI editor for talking videos (talking head, podcast, enhance). The planner reads the transcript as numbered
 * sentences and decides the story: which sentences to keep, an optional teaser opener, the hook title, and motion
 * graphics anchored to the sentence (or word) they belong to. The word-exact jump cuts are then made inside the
 * chosen sentences, and every graphic is placed where its words land in the final cut.
 */

export interface Sentence {
  id: string;
  assetId: string;
  start: number;
  end: number;
  text: string;
  words: Word[];
}

const MAX_SENTENCE = 12;
const endsSentence = (w: Word) => /[.!?]["')\]]?$/.test(w.text);

/** Sentences the planner may use: never footage the user removed, nor what an earlier Short of the same batch used. */
export function usableSentences(ctx: PlanContext): Sentence[] {
  return buildSentences(ctx).filter((s) => !ctx.options.exclude.some((x) => x.assetId === s.assetId && overlap(x.start, x.end, s.start, s.end) > 0.4 * (s.end - s.start)));
}

/** Transcript words grouped into sentences (end punctuation or a pause over 0.7 s); long ones split at their best pause. */
export function buildSentences(ctx: PlanContext): Sentence[] {
  const out: Sentence[] = [];
  for (const asset of ctx.assets) {
    const words = ctx.analyses.find((a) => a.assetId === asset.id)?.words ?? [];
    const push = (ws: Word[]) => {
      if (!ws.length) return;
      if (ws[ws.length - 1]!.end - ws[0]!.start > MAX_SENTENCE && ws.length > 4) {
        let best = -1;
        let bestScore = -1;
        for (let i = Math.floor(ws.length * 0.2); i < Math.ceil(ws.length * 0.8) && i < ws.length - 1; i++) {
          const score = ws[i + 1]!.start - ws[i]!.end + (/[,;:]$/.test(ws[i]!.text) ? 0.3 : 0);
          if (score > bestScore) {
            bestScore = score;
            best = i;
          }
        }
        if (best >= 0) {
          push(ws.slice(0, best + 1));
          push(ws.slice(best + 1));
          return;
        }
      }
      out.push({ id: `s${out.length + 1}`, assetId: asset.id, start: ws[0]!.start, end: ws[ws.length - 1]!.end, text: ws.map((w) => w.text).join(" "), words: ws });
    };
    let cur: Word[] = [];
    for (const w of words) {
      const prev = cur[cur.length - 1];
      if (prev && w.start - prev.end > 0.7) {
        push(cur);
        cur = [];
      }
      cur.push(w);
      if (endsSentence(w)) {
        push(cur);
        cur = [];
      }
    }
    push(cur);
  }
  return out;
}

const SPEECH_GRAPHICS = GRAPHIC_TYPES.filter((t) => t !== "hook" && t !== "progress");

function responseSchema(fixedCut: boolean, dense: boolean, extras: { broll: boolean } = { broll: false }) {
  return {
    type: "object",
    properties: {
      ...(extras.broll
        ? {
            broll: {
              type: "array",
              description: "B-roll cutaways: stock footage shown while the speaker keeps talking.",
              items: {
                type: "object",
                properties: {
                  sentence: { type: "string", description: "Id of the sentence." },
                  word: { type: "string", description: "The spoken word the cutaway starts on (the thing named)." },
                  query: { type: "string", description: "2-5 word English stock-footage search for what the shot shows." },
                  seconds: { type: "number", description: "1.5 to 3." },
                },
                required: ["sentence", "word", "query"],
              },
            },
          }
        : {}),
      title: { type: "string", description: "Short internal title for this edit (max 6 words)." },
      keywords: {
        type: "array",
        description: "Words to colour in the captions: in each kept sentence that has one, the ONE spoken word that carries its point.",
        items: {
          type: "object",
          properties: { sentence: { type: "string", description: "Id of the sentence." }, word: { type: "string", description: "The word exactly as it appears in that sentence." } },
          required: ["sentence", "word"],
        },
      },
      emojis: {
        type: "array",
        description: "Emoji pops above the captions, on a spoken word that names what the emoji shows.",
        items: {
          type: "object",
          properties: {
            sentence: { type: "string", description: "Id of the sentence." },
            word: { type: "string", description: "The word exactly as it appears in that sentence." },
            emoji: { type: "string", description: "One of the emoji names listed in the instructions." },
          },
          required: ["sentence", "word", "emoji"],
        },
      },
      fillers: { type: "array", items: { type: "string" }, description: "Hesitation sounds in this transcript that mean nothing wherever they occur (e.g. um, uh, euh, ähm), exactly as written. Empty if none." },
      ...(fixedCut
        ? {}
        : {
            opener: { type: "string", description: "Optional teaser: id of ONE punchy sentence (max 6 s) from later in the video to play first. Empty string for none." },
            keep: { type: "array", items: { type: "string" }, description: "Ids of the sentences to keep, in the order they were said." },
          }),
      hook: { type: "string", description: "On-screen hook title for the first 2.5 s: 3-7 punchy words based only on what is said. No emojis or hashtags." },
      graphics: {
        type: "array",
        items: {
          type: "object",
          properties: {
            type: { type: "string", enum: SPEECH_GRAPHICS },
            sentence: { type: "string", description: "Id of the sentence it belongs to." },
            word: {
              type: "string",
              description: dense ? "The spoken word the graphic lands on: for a number the word it's said with, for a callout or emphasis the first spoken word of its phrase." : "number only: the spoken word the number appears on, e.g. '4,289' or 'thousand'.",
            },
            text: { type: "string", description: "callout / emphasis / cta text, the number's 1-3 word label, or the list title. Max 7 words." },
            value: { type: "string", description: "number only: e.g. $4,289, 10K, 73%." },
            items: { type: "array", items: { type: "string" }, description: "list only: 2-5 items, max 5 words each." },
          },
          required: ["type", "sentence", "text"],
        },
      },
    },
    required: fixedCut ? ["title", "hook", "graphics"] : ["title", "keep", "hook", "graphics"],
  };
}

// Cleaned, not rejected: one malformed optional field (e.g. "items": {}) must not throw away the whole story plan.
const ResponseSchema = z.object({
  title: looseText(80).transform((t) => t ?? ""),
  opener: looseText(20),
  keep: z.array(z.coerce.string()).optional().catch(undefined),
  hook: looseText(80).transform((t) => t ?? ""),
  graphics: z
    .array(
      z.object({
        type: z.coerce.string(),
        sentence: z.coerce.string(),
        word: looseText(40),
        text: looseText(90).transform((t) => t ?? ""),
        value: looseText(24),
        items: z.preprocess((v) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 5) : undefined), z.array(z.string()).optional()),
      }),
    )
    .catch([])
    .default([]),
  broll: z
    .array(z.object({ sentence: z.coerce.string(), word: looseText(40), query: looseText(80), seconds: z.coerce.number().optional().catch(undefined) }))
    .catch([])
    .default([]),
  keywords: z
    .array(z.object({ sentence: z.coerce.string(), word: looseText(40) }))
    .catch([])
    .default([]),
  emojis: z
    .array(z.object({ sentence: z.coerce.string(), word: looseText(40), emoji: z.coerce.string() }))
    .catch([])
    .default([]),
  fillers: z.array(z.coerce.string()).catch([]).default([]),
});

/** Where a moment of a source clip plays in the final cut (null when that moment was cut out). */
export function outputTime(shots: Shot[], assetId: string, t: number): number | null {
  let acc = 0;
  for (const s of shots) {
    if (s.assetId === assetId && t >= s.in - 0.02 && t <= s.out + 0.02) return acc + (clamp(t, s.in, s.out) - s.in) / s.speed;
    acc += shotDuration(s);
  }
  return null;
}

const digits = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Sentences a previous version plays, in its playback order (a sentence counts when most of it is in a shot). */
function sentencesIn(previous: EDL, sentences: Sentence[]): string[] {
  const out: string[] = [];
  for (const shot of previous.shots) {
    for (const s of sentences) {
      if (s.assetId !== shot.assetId || out.includes(s.id)) continue;
      const covered = Math.min(s.end, shot.out) - Math.max(s.start, shot.in);
      if (covered >= 0.5 * (s.end - s.start)) out.push(s.id);
    }
  }
  return out;
}

/**
 * `fixedShots`: the cut is already decided (enhance mode keeps the whole video), so the AI only writes the hook and
 * graphics. Otherwise it also picks the sentences. `revise`: a change to an existing version; everything the request
 * doesn't mention stays as it was.
 */
export async function planSpeechWithAi(ctx: PlanContext, usage: Usage, fixedShots: Shot[] | null = null, revise?: { previous: EDL; instruction: string }): Promise<DraftPlan> {
  const { options, preset } = ctx;
  const sentences = fixedShots ? buildSentences(ctx) : usableSentences(ctx);
  if (!sentences.length) throw new Error(ctx.options.exclude.length ? "Every moment of this video is already used" : "No transcript to plan from");
  const speechTotal = sentences.reduce((s, x) => s + (x.end - x.start), 0);
  const target = options.length;
  const fixedCut = Boolean(fixedShots);
  // A style wants a beat on every key phrase, not a few graphics per video.
  const dense = options.design !== "none" && options.graphics !== "off";
  const referenceContract = referenceContractFor(options.design);
  const beatCount = Math.max(4, Math.round(Math.min(target, speechTotal) / (options.graphics === "rich" ? 2.6 : 3.4)));
  // B-roll is only asked for when it can be delivered (a stock source).
  const wantBroll = options.broll && options.design === "none" && brollAvailable();
  const brollCount = Math.max(1, Math.min(6, Math.round(Math.min(target, speechTotal) / (options.graphics === "rich" ? 9 : 12))));
  const revision = revise
    ? [
        "This is a change to an existing edit.",
        `It currently plays these sentences, in this order: ${sentencesIn(revise.previous, sentences).join(", ") || "(none)"}.`,
        `Its graphics: ${JSON.stringify((revise.previous.graphics ?? []).filter((g) => g.type !== "progress").map((g) => ({ type: g.type, text: g.text, value: g.value })))}.`,
        `The user asked: ${JSON.stringify(revise.instruction)}`,
        "Keep everything the request doesn't ask to change (same sentences in the same order, same hook and graphics); change only what it asks for.",
      ]
    : [];

  const rules = fixedCut
    ? ["The cut is fixed: the whole video plays in order. Only write the hook title and choose motion graphics."]
    : [
        options.shorts
          ? `Choose the sentences of ONE moment, up to ${target} seconds of speech (each sentence's length is given; pauses and filler words are removed afterwards). Shorter is fine when the moment is complete; never pad it with other parts of the video.`
          : `Choose the sentences to keep so the edit has about ${target} seconds of speech (each sentence's length is given; pauses and filler words are removed afterwards).`,
        speechTotal <= target * 1.15
          ? "There is about as much speech as the target: keep nearly everything, dropping only false starts, repeated takes and filler-only sentences."
          : "There is more speech than fits: keep the most engaging, self-contained stretch.",
        "Rules:",
        "1. The first line the viewer hears must grab attention and make sense with no context. If the video already opens strong (a bold claim, a question, a funny line), start there. If it starts slowly, set opener to ONE punchy sentence (max 6 s) from later on; it plays first as a teaser.",
        "2. Keep sentences in the order they were said. Never drop a sentence the next kept one depends on (one starting with 'so', 'that's why', 'and then', 'this').",
        "3. Drop false starts, repeated takes of the same line (keep the last complete one), off-topic tangents and filler-only sentences.",
        "4. End on a complete thought: a punchline, takeaway or call to action, never mid-story.",
        ...(options.shorts ? ["Shorts: this is ONE Short taken from a longer video. Keep a single self-contained moment (a story, a tip, a joke or an insight) that makes sense with no context, opening on its strongest line. Don't stitch together distant parts of the video."] : []),
        "5. If the user note asks for something specific, follow it. styleBrief describes the format the user picked: follow its pacing, order and look, but never copy its words into on-screen text (the hook and labels must come from the footage).",
      ];
  const prompt = [
    "You are an expert short-form video editor (Reels, TikTok, Shorts) cutting a talking video from its transcript.",
    ...rules,
    ...(dense
      ? [
          `Motion graphics: follow the selected look's reference contract. Plan a visual beat about every ${options.graphics === "rich" ? "2-3" : "3-4"} seconds of kept speech (about ${beatCount} in total, spread evenly from start to end). A beat may be a keyword, evidence graphic, speaker card, or short scene according to that look. Anchor each to its sentence and spoken word:`,
          "- callout: the key phrase of that moment in 1-4 words, taken from what is said (the claim, thing, name or result the sentence is about). When the speaker counts points ('first', 'number one', 'tip 2'), the callout for that point starts with its number and ' · ' followed by a 2-4 word summary.",
          "- number: when a number that matters is spoken (money, results, counts, percentages); value + 1-3 word label, and word = the spoken word it appears on. Not for numbers that are part of a name or a list position.",
          "- list: only when several short items are named in one breath (title + items). When the speaker explains points one at a time, use the numbered callouts instead, never both.",
          "- emphasis: ONE word for a punchline or the strongest moments, about two or three per minute.",
        ]
      : [
          `Motion graphics: '${options.graphics}' ('off' = none, 'subtle' = up to 3, 'rich' = up to 6). Anchor each to the sentence it belongs to:`,
          "- callout: when the speaker counts points ('first', 'second', 'number one', 'tip 2'), one callout per point on that sentence, numbered with a 2-4 word summary (e.g. '1 · Hook beats camera'). Also for a place, person or product.",
          "- number: when a number that matters is spoken (money, results, counts, percentages); value + 1-3 word label, and word = the spoken word it appears on. Not for numbers that are part of a name or a list position.",
          "- list: when the speaker lists tips or steps (title + items).",
          "- emphasis: ONE word from or about what is said, at a peak or funny moment. Use sparingly.",
        ]),
    "- cta: only for 'rich', on the last kept sentence: a short ask that fits the video (follow, save, try it). Write every text for THIS video; never reuse wording from these instructions.",
    "Captions (in the language spoken, whatever it is):",
    "- keywords: in each kept sentence that has one, the ONE word a pro editor would colour: a number, a name, a result or the strongest word of the point. Skip sentences with nothing worth it; never a filler or a little word (and, the, is, hai, ki, que, de).",
    `- emojis: about one every 4-6 seconds of kept speech, on a word that names what the emoji shows (money, time, a feeling, an idea, an action): never two in a row with the same emoji, not in the first 2 seconds. emoji is one of: ${EMOJIS.map((e) => e.id).join(", ")}.`,
    "- fillers: hesitation sounds the transcript contains that mean nothing anywhere they occur (um, uh, euh, ähm and the like in the language spoken). Never real words.",
    "Copy every word exactly as it appears in its sentence.",
    ...(wantBroll
      ? [
          `B-roll: pick up to ${brollCount} moments (about one every 10-14 seconds of kept speech, spread out) where the speaker names something concrete a camera could film: a place, an object, an activity or a scene. For each: the sentence, the word it starts on, a 2-5 word English stock-footage search describing the shot (what you would see, e.g. an activity or a scene, never an abstract idea), and 1.5-3 seconds. Not in the first 3 seconds or on the last sentence, never for people's names or logos.`,
        ]
      : []),
    "Never invent facts, names or numbers that aren't in the transcript.",
    ...(referenceContract ? [`Selected look: ${options.design}. Reference contract:\n${referenceContract}`] : []),
    ...revision,
    "",
    JSON.stringify({
      targetSeconds: target,
      vibe: { name: preset.label, style: preset.description },
      userNote: options.note || null,
      styleBrief: options.brief || null,
      sentences: sentences.map((s) => ({ id: s.id, clip: s.assetId, seconds: Number((s.end - s.start).toFixed(1)), text: s.text })),
    }),
  ].join("\n");

  const { res } = await generate({
    task: "plan",
    contents: prompt,
    config: { responseMimeType: "application/json", responseJsonSchema: responseSchema(fixedCut, dense, { broll: wantBroll }), temperature: 0.5, seed: options.seed },
    thinking: ThinkingLevel.MEDIUM,
    timeoutMs: 90_000,
    usage,
  });
  if (!res.text) throw new Error("The speech planner returned an empty response");
  const plan = ResponseSchema.parse(JSON.parse(res.text));
  // The hesitations the AI heard, as single short words the transcript really has (never a phrase or a long word).
  const spoken = new Set(sentences.flatMap((s) => s.words.map((w) => fillerToken(w.text))));
  const heard = new Set(
    plan.fillers
      .map(fillerToken)
      .filter((f) => f && f.length <= 8 && spoken.has(f))
      .slice(0, 8),
  );
  if (process.env.DEBUG_PLAN) console.log("[plan-speech]", JSON.stringify({ broll: plan.broll, wantBroll }));

  // 1. The story: chosen sentences in the order they were said, with the optional teaser moved to the front.
  const byId = new Map(sentences.map((s) => [s.id, s]));
  const order = new Map(sentences.map((s, i) => [s.id, i]));
  let chosen: Sentence[] = sentences;
  if (!fixedCut) {
    const keep = [...new Set(plan.keep ?? [])]
      .map((id) => byId.get(id))
      .filter((s): s is Sentence => Boolean(s))
      .sort((a, b) => order.get(a.id)! - order.get(b.id)!);
    const opener = plan.opener ? byId.get(plan.opener) : undefined;
    const useOpener = opener && opener.end - opener.start <= 7 && keep[0] !== opener;
    chosen = useOpener ? [opener, ...keep.filter((s) => s !== opener)] : keep;
    const kept = chosen.reduce((s, x) => s + (x.end - x.start), 0);
    // A Short is one complete moment, so it may be well under its length; anything else must be close to its target.
    const least = options.shorts ? Math.min(8, speechTotal * 0.5) : Math.min(target, speechTotal) * 0.4;
    if (kept < least) throw new Error(`The speech planner kept too little (${kept.toFixed(0)}s of ${target}s)`);
  }

  // 2. Word-exact jump cuts inside each chosen sentence (padding never reaches into a neighbouring word).
  let shots: Shot[] = [];
  if (fixedShots) shots = fixedShots;
  else {
    for (const s of chosen) {
      const all = ctx.analyses.find((a) => a.assetId === s.assetId)?.words ?? [];
      const i = all.indexOf(s.words[0]!);
      const j = all.indexOf(s.words[s.words.length - 1]!);
      const before = i > 0 ? all[i - 1]!.end + 0.01 : 0;
      const after = j >= 0 && j < all.length - 1 ? all[j + 1]!.start - 0.01 : Infinity;
      jumpCut(ctx, s.assetId, s.words, shots, Infinity, [before, after], heard);
    }
  }
  if (!shots.length) throw new Error("The speech plan produced no shots");
  const duration = shots.reduce((sum, s) => sum + shotDuration(s), 0);

  // 3. Graphics, placed where their words play in the cut.
  const graphics: Graphic[] = [];
  const hook = hookFromNote(options.note) ?? plan.hook.trim();
  if (hook && options.graphics !== "off") graphics.push({ type: "hook", start: 0, end: Math.min(2.6, duration), text: hook });
  // The spoken word a callout or emphasis names (designed looks): the first word of its phrase, matched in the sentence.
  const phraseAnchor = (s: Sentence, word: string): number | null => {
    const want = word
      .toLowerCase()
      .split(/\s+/)
      .map((w) => w.replace(/[^\p{L}\p{M}\p{N}]/gu, ""))
      .find((w) => w.length >= 2);
    if (!want) return null;
    for (const w of s.words) {
      const d = w.text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
      if (d === want || (want.length >= 4 && d.startsWith(want.slice(0, Math.max(4, want.length - 2))))) {
        const t = outputTime(shots, s.assetId, w.start);
        if (t !== null) return t;
      }
    }
    return null;
  };
  const anchorOf = (s: Sentence, word?: string): number | null => {
    const want = word ? digits(word) : "";
    const matches = (w: Word) => {
      const d = digits(w.text);
      return d.length >= 2 && (d.includes(want) || want.includes(d));
    };
    // The number's own word first (it should pop as it's said), else the sentence's first word still in the cut.
    const words = want ? [...s.words.filter(matches), ...s.words] : s.words;
    for (const w of words) {
      const t = outputTime(shots, s.assetId, w.start);
      if (t !== null) return t;
    }
    return null;
  };
  for (const g of plan.graphics) {
    if (!(SPEECH_GRAPHICS as readonly string[]).includes(g.type) || options.graphics === "off") continue;
    const s = byId.get(g.sentence);
    if (!s || !chosen.includes(s)) continue;
    const type = g.type as Graphic["type"];
    if (type === "cta") {
      graphics.push({ type, start: Math.max(0, duration - 2.2), end: duration, text: g.text });
      continue;
    }
    const start = (dense && g.word && type !== "number" && type !== "list" ? phraseAnchor(s, g.word) : null) ?? anchorOf(s, type === "number" ? (g.word ?? g.value) : undefined);
    if (start === null) continue;
    const sentenceEnd = outputTime(shots, s.assetId, s.end) ?? start + 2.5;
    const length = { number: 2, callout: dense ? 2 : 2.2, emphasis: dense ? 1.2 : 1, list: clamp(sentenceEnd - start, 2.5, 5) }[type as "number" | "callout" | "emphasis" | "list"] ?? 2;
    graphics.push({ type, start, end: Math.min(duration, start + length), text: g.text, value: g.value, items: g.items });
  }

  // 4. B-roll, anchored to the word it starts on (so it follows it through later edits).
  const wordIn = (s: Sentence, word: string | undefined): Word | undefined => {
    const want = (word ?? "").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
    if (!want) return undefined;
    return s.words.find((w) => {
      const d = w.text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
      return d === want || (want.length >= 4 && d.startsWith(want.slice(0, Math.max(4, want.length - 2))));
    });
  };
  const r3 = (n: number) => Math.round(n * 1000) / 1000;
  const broll: Broll[] = [];
  for (const b of wantBroll ? plan.broll : []) {
    const s = byId.get(b.sentence);
    if (!s || !chosen.includes(s) || !b.query?.trim()) continue;
    const w = wordIn(s, b.word) ?? s.words[0]!;
    const t = outputTime(shots, s.assetId, w.start);
    if (t === null || t < 2.5 || t > duration - 2) continue;
    const start = Math.max(0, t - 0.12);
    broll.push({ start: r3(start), end: r3(Math.min(duration - 0.5, start + clamp(b.seconds ?? 2.2, 1.4, 3))), query: b.query.trim().slice(0, 80), layout: "full", anchor: `${s.assetId}@${r3(w.start)}` });
  }
  // 5. Key words and emoji moments, anchored to their spoken words like the B-roll (the finishing layer places them).
  const anchorIn = (sentence: string, word: string | undefined): string | null => {
    const s = byId.get(sentence);
    if (!s || !chosen.includes(s)) return null;
    const w = wordIn(s, word);
    return w && outputTime(shots, s.assetId, w.start) !== null ? `${s.assetId}@${r3(w.start)}` : null;
  };
  const known = new Set(EMOJIS.map((e) => e.id));
  const picks: NonNullable<DraftPlan["picks"]> = {
    keywords: [...new Set(plan.keywords.map((k) => anchorIn(k.sentence, k.word)).filter((k): k is string => Boolean(k)))],
    emojis: plan.emojis.flatMap((e) => {
      const at = known.has(e.emoji) ? anchorIn(e.sentence, e.word) : null;
      return at ? [{ at, emoji: e.emoji }] : [];
    }),
  };
  return { shots, texts: [], graphics, title: plan.title || `${preset.label} edit`, jumpCut: true, broll, picks };
}
