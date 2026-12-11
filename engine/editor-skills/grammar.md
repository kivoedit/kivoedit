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
