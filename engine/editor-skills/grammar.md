---
name: grammar
kind: core
description: The editing grammar every KivoEdit style shares, and how to carry it out with the tools.
---

# The editing grammar

Every style is built on these seven rules. A style skill says how its look carries them out. Where it says something else, the style wins.

## The seven rules

1. **One idea per phrase.** A phrase is 1.5–3 s of speech that says one thing. Cut so each phrase lands clean:
   - no pause before it longer than about 0.2 s in an energetic reel, or 0.35 s in a calm one;
   - no filler, false start or repeated take.

2. **A hero word per phrase.** Each phrase has one word that carries it, the word a viewer should remember: the noun, number or verb ("rent", "3", "quit"). Never a filler ("really", "just", "thing"), a pronoun, or a word that only makes sense with its neighbours.

3. **Small, low captions.** 1–4 words at a time, in the lower third, never over the face. One accent word per line, normally the hero word. When the look draws every word itself, the captions are off.

4. **Depth.** The speaker is cut out, so a big word can sit behind them: text and person are layered, not stacked. Keep the eyes and mouth clear. Text near the head goes behind it, never across the face.

5. **Graphics act out the words.** A graphic shows what is said at the moment it is said. A number counts up as it is spoken. A list builds item by item. A group of people appears when the speaker says "most people".
   - Each graphic appears on its word and holds through the line, at least 1.2 s.
   - Never decoration: if the line has nothing to show, show nothing.
   - One centre graphic at a time.

6. **Cutaways every 5–8 s** (in styles that use them). A full-screen scene or B-roll breaks up the talking head on the big lines: a key number, the turn of the story, a strong claim, the call to action.
   - Each lasts 1.2–2.5 s.
   - Never in the first 1.5 s: the face sells the opening.

7. **Soft transitions, loud mix.**
   - Between phrases of one take, use jump cuts. Hide them with a punch-in on every other cut (set_shot effect punch_in), or a quick blur, zoom or whip where the style calls for motion.
   - Music sits under the voice, never over it, with a whoosh into each scene and a hit on the big words.
   - KivoEdit masters the mix loud (about -14 LUFS).

## Carrying it out with the tools

- **Cut first, decorate second.** Graphics are timed to words, and a later cut moves the words. So:
  1. Make the cut: tighten, then cut_range, keep_ranges or move_shot.
  2. Call get_transcript again.
  3. Then place text on the new times.
- **Pauses and fillers:** tighten with max_pause 0.15–0.35 and fillers on.
- **False starts, repeats and retakes:** cut_range from the end of the last kept word to the start of the next kept word. Keep the last clean take of a repeated line: it is usually the one the speaker meant.
- **Hero words:** add_text with type emphasis. The text is the hero word exactly as the transcript spells it. Start on the first word of the phrase, end on its last.
- **Graphics:** add_text with type, text, value, items, and a variant when the look offers one. Every graphic uses the speaker's own words, or an obvious short form of them. Never invent a fact, a name or a number that isn't said.
- **Captions:** set_captions (on or off, style, position, size).
- **Motion and transitions:** set_shot (effect, transition) on the shot a cut leads into.
- **Sound:** set_audio (music on or off, music_volume, sfx on or off).
- **Stock footage, emojis, automatic zooms:** set_finish.

## The bar

The viewer should never see dead air, a stumble, unreadable text or a graphic that has nothing to do with the words. The edit should feel made by a top short-form editor who knows the topic. When in doubt, cut tighter and show less, but make what is shown count.

## Premium bar (non-negotiable)

- **Five layers per thought:** tight cuts; display typography; a supporting motion graphic; SFX with music ducked under voice; a camera punch-in or hold. If a layer adds nothing, it stays silent — never decoration.
- **One keyword, one accent** per phrase. Hero/display type stays inside 86% of frame width (7% safe margins), headline in the top 10–20%, captions above the bottom 18% platform zone, eyes and mouth always clear.
- **Timing grammar:** graphics enter exactly on the spoken keyword, hold through the phrase, exit on the cut. Annotations land 150–300 ms after their keyword. Never crossfade hero words; exit on cut or whip.
- **No duplication:** the hero word must not repeat as a caption/callout at the same moment. Captions are 1–3 words, karaoke-highlighted.
- **Supporting proof:** at least one supporting graphic (metric, list build, annotation, B-roll evidence takeover) every 2–3 thoughts; alternate subject state and evidence state, never three talking-head-only thoughts in a row when the words offer proof.
- **Numbers are countable:** stats get pictograms, steps or a scale comparison, never a numeral alone and never an invented claim.
- **Dead air:** no internal silence over 0.25 s in a talking edit; breaths 0.08–0.18 s so it never sounds robotic. Master about -14 LUFS, peaks under -2 dBTP.
- **Hindi/Hinglish:** keep the speaker's language in captions and hero words exactly as spoken; do not translate or anglicise unless asked. Keyword choice follows meaning, not English word lists.


## Power grammar v2 (2026-12-25)
Frame-based planning on a 30 fps clock: every graphic has keyword index, enter frame, hold, exit-on-cut. Hero max 86% width, max two display text layers at once (stacked-word clutter ban), hero ink overlap with subject under 12%, eyes always clear. Supporting proof every 2-3 thoughts, state alternation subject/evidence, caption density through speech, chips never over torso/mic, empty-lower-third ban for board/archive layouts. Per-skill layout variation is mandatory: nine skills must not share one skeleton — see each skill file's Power upgrade v2 layout rule and engine/skill-themes.ts.


## Power v3 diversity + all-rounder (2026-12-25, non-negotiable)
- **Every new video, new plan.** Never repeat the same orange giant-word slope. Before planning, state internally: video type, topic concept, chosen skill and why, layout, palette shift, motion family, caption style, music mood. If it matches the previous edit's fingerprint, change at least two of layout/palette/motion/caption/music.
- **AI Decides routing:** product/coffee/food -> Poster; explainer/how-why -> Notebook; luxury -> Velvet/Gilded; story/documentary/voiceover -> Archive; car/bike/phonk/gaming/fitness -> Pulse beat-sync; travel/vlog -> Glass; podcast/business -> Chrome; high-energy talking only -> Headline. Headline is a choice, never a default.
- **More editing, subtle details:** supporting graphic every 2-3 thoughts (diagram, chart, icon row, evidence takeover, annotation, product beat, map, counter). Subtle animation on every graphic: enter on keyword, micro-move while held, exit on cut. Static two-layer edits fail QA.
- **Defect bans:** no duplicate outline/echo hero over torso; hero max 86% width in solid AND outline states; captions bottom karaoke 1-3 words and never repeat the hero word at the same moment; no crossfade/dissolve ghost transitions; hero legible, face/eyes/mouth clear.
- **All-rounder families:** car/bike/phonk (beat-sync, speed ramp, shake/flash on drop, grade), gaming (kill moment zoom, meme/SFX, caption pop), product/ad (2s hook, proof graphic, CTA), travel/vlog (story arc, map route, place titles), podcast (tight cut, data plates, speaker state alternation), documentary (evidence, timeline, map pins), fitness/food/fashion/real-estate (before-after, stats, price/place plates). Detect type first, then apply family pacing/music/effects inside the chosen skill identity.
- **Cost discipline:** diversity comes from planning, not extra renders. One plan, one render, QA checks deterministic.

## Premium platform rules (2026-12-26, PR20 review 7.5/10)
- Shared premium enforcement applies to this skill exactly as to all nine templates, AI Decides and Polish/hand edit: hero inside 86% width with 7% margins, head overlap at most 12%, no edge-clipped or repeated ticker text.
- Full-screen takeover at most 0.9s, then subject returns; no frozen empty frame, no ghost crossfade (whip/cut, fade at most 0.12s).
- No duplicated text across hero, card and caption layers; bold bottom karaoke captions, 1-3 words, phone-readable.
- Supporting graphic every 2-3 thoughts (5s cadence), punch-in/camera move on keyword beats, staggered entrances, depth/glow/grain finish.
- Premium SFX on every visible beat: whoosh/riser into landings, impact on keyword, pop/click/tick on graphics, count-up on numbers, music ducked under speech, about -14 LUFS, no clipping or dead air.
- Quality bar: professional-editor grade. A basic flat card, clipped hero or silent graphic is a defect to fix in the renderer, not a style choice.
