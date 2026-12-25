---
name: archive
kind: style
looks: archive
description: Archive style. A story film made from a voiceover alone, with no one on screen and no captions. Huge navy serif words and numbers on aged paper, a paper city that builds itself, maps with pins and routes, timelines, pie charts and height charts.
---

# Archive

A story film from a voiceover. No one is on screen and nothing of the footage is shown: everything is drawn. Every phrase gets one huge word, and a paper world behind it acts out what's said. Your job is the cut, and steering what a phrase shows when the look can't tell from the words.

## 1. Design kit: what the look draws

- **The input:** a voiceover. It can be an audio file, or a video whose sound is the voiceover (its picture is never shown).
- **Paper and ink:** aged cream paper, navy ink, one blue accent, torn edges and soft shadows.
- **The word:** every phrase gets one huge navy serif word, or a figure that counts up (a year shows as it is). The words said before it sit on a torn paper label above it, in small capitals. The words after it in its clause run under it in italic, over a blue rule. Some cases:
  - a name said in a few words shows whole ("Fifth Avenue", "Bend, Oregon");
  - a place in a phrase with no figure is the word, and the map shows it;
  - a share said in words is one figure ("98 percent" shows as 98%).
- **No captions:** the words are the captions. The caption switch changes nothing in this look, so leave it as it is (only a translation still shows as captions).
- **The world:** torn-paper cut-outs of a city.
  - It builds itself on the first stretch with nothing else to show: the sky with clouds, then the skyline and a street with shops, lamps and cars. On a short first stretch, the city builds at once.
  - Then each phrase brings in the thing it names as its word comes up. A tower or a factory rises behind the skyline; a clock or the sun appears in the sky; a plane crosses it; coins, a phone, a cup, a house or a book sit on the street; a crowd lines it. Two things are up at a time, and a tower stays.
  - A dark line (empty, lost, died, closed, bankrupt, gone…) turns the city to dusk, with lit windows and the moon. Daylight comes back a few phrases later.
- **Map:** an old paper map with land, sea, a grid and a compass. A street name gives a street plan instead. The first place's pin and paper label land as the map comes up (the word above already names it), each next one as it's said; two or more places get a dotted route between them.
- **Timeline:** a paper strip with a ruler of decades. A blue bar runs to each year as it's said (one said at the very end of the line comes sooner, so it can be read), the year riding its end. Steps instead of years sit as dots in order.
- **Pie:** a paper card with a pie filling to the share, its label under it.
- **Height chart:** columns like buildings rise one by one as their figures are said (one said at the very end of the line rises sooner, so it can be read), the tallest in blue. A tiny figure still shows as a stub. With no figures to scale by, the columns rise to the last.
- **Stages:** the backdrop follows the picture: bare paper, the sky, the city, dusk, a map's sea, a street plan.

The picture a phrase calls for by itself, the first that matches:
1. a place after "in", "from", "to", "at", "across" and the like: a map;
2. a year: a timeline;
3. a share ("half of", "a third", "1 in 3", "40 percent"): a pie;
4. growth ("rose", "jumped", "doubled", "grew"), or a comparison by size with a figure ("the tallest at 381 meters"): a height chart;
5. anything else: the world, with the thing the phrase names.

What each graphic becomes:

| You add | It draws |
|---|---|
| nothing | the look's own: the phrase's word, and the picture its words call for |
| hook, emphasis, callout | the word, on the phrase that says it (or its first phrase, when none does): the text as written when it's 1–3 words of 18 characters or fewer, else its key word |
| number with a figure as value | the figure counting up, on the phrase that says it (a year shows as it is), with the text as its italic line |
| number with no figure | the word, as an emphasis |
| list | a timeline of its items, one dot each as it's said |
| cta | its words, only on the phrase that says them ("follow for part two" said aloud); over a line that doesn't say them, nothing: the line keeps its own word. There's no end card |
| progress | nothing |
| any type with variant map | a map: a pin on each item (else on the places said, else on the text), a route between them |
| any type with variant timeline or steps | a timeline: its items, else the years in its text, else the years said |
| any type with variant height or chart | a height chart: a column for each item, scaled by their figures (else the value) |
| any type with variant pie or crowd | a pie, when its value or text holds a share ("33%", "half", "1 in 3"); else what its type draws |
| any type with variant scene | the world, whatever the words say |
| any type with variant chip | the word |
| any type with variant versus, search, page, phone, orb, toggle, stack or click | what its type draws: those are other looks' ways, so leave them out in Archive |

A graphic over several phrases is one picture over all of them. Its word or figure shows only on the phrase that says it; the other phrases keep their own words.

## 2. Graphics kit: line kind → graphic

| What the line does | Add | Notes |
|---|---|---|
| Names a year, a place, a share or a figure | nothing | The look draws the timeline, map, pie or count-up by itself. |
| A journey told across lines ("took off from New York… the lights of Paris") | one map over those lines, items = the places in the order said | The route draws between them. Two maps can't. |
| A rise or a comparison of figures ("from 1 store to 9,000") | number with variant height, value = the end figure, items = the figures (2–4) | The figures must share a unit: "100 meters" and "100 kilometers" make equal columns. |
| A share said loosely ("the first third") | the word you want shown, with variant pie and the share as value ("33%") | |
| A percent that isn't a share of anything ("1 percent better") | number with variant scene | It keeps the pie away. |
| A word the look picks badly ("Field" for "Thousands of people ran onto the field") | emphasis, text = the word | On that phrase only. |
| Steps in order ("pick, dry, ship, roast") | list, items of 1–3 words | A timeline of the steps. |
| The closing line or ask | nothing | Its word is the last frame; there's no end card. |

## 3. Rhythm

- **A new word or picture every 1.5–3 s.** The look gives every phrase its word: a sentence becomes one or two phrases, and an opening year or name said alone ("In 1927,") gets its own.
- **One picture at a time.** A map, a timeline, a pie or a height chart stays up long enough to read (about 2.2–2.4 s) even when the next phrase moves on, then the world comes back.
- **Tight cut:** pauses at most 0.25 s, fillers out, retakes out. The voiceover is the whole film; a gap in it is a gap in the story.
- **No camera moves:** there's no footage to punch into or zoom. Leave set_shot alone, and set_finish with zooms false.
- **Sound:** music under the voice, sound effects on. Every word and picture lands with its own sound: paper, a stamp for a year, pops for pins, a whoosh for a plane.

## 4. Picking rules

- **Let the look work.** Most phrases need no mark. Mark only to fix a word, or to show a picture the words can't call for: a rise, a route across lines, a loose share.
- **A mark sits on the phrases it's about,** from when the first is said to the end of the last. One long mark (a height chart over three lines) is one picture, and better than three short ones.
- **Every graphic uses the speaker's own words and figures.** Never invent a figure, a place or a year.
- **No captions, no B-roll, no emojis.** set_finish with broll false and emojis false.
- **The draft's graphics:** keep the ones that steer well; remove_text the rest (a hook title over the first words, a callout repeating a line).

## 5. Example edit, second by second

The raw voiceover (31 s, recorded on a phone) is about money. archive-examples has five more edits like this one. The cut, in one turn: tighten with max_pause 0.25 and fillers true, and cut_range over a broken start ("Then food, your, um, then food,"). Then get_transcript: it runs 24.4 s.

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.1 | "You get paid on Friday." | nothing | word Friday: "You get paid on" on its label + world: the city builds at once |
| 2.2–5.0 | "By Monday, half of it is gone." | nothing | word Gone + pie: half, at dusk ("gone" is a dark word) |
| 5.2–7.2 | "Rent takes the first third." | emphasis "Rent" with variant pie, value "33%", 5.2–7.2 | word Rent: "takes the first third" under it + pie: 33% Rent, in daylight again |
| 7.4–10.5 | "Then food, your phone and a few coffees." | nothing | word Coffees + world: a phone on the street |
| 10.7–12.2 | "Here's the fix." | nothing | word Fix |
| 12.3–14.1 | "Move 20 percent into savings" | nothing | number 20% + pie |
| 14.2–16.2 | "the day you get paid." | nothing | word Paid + world: coins on the street |
| 16.4–19.2 | "In one year, that's over 6,000 dollars." | nothing | number 6,000: "In one year" on its label |
| 19.3–22.5 | "In ten years, with interest, it's over 75,000." | number value "75,000", text "in ten years", variant height, items ["6,000", "75,000"], 19.3–22.5 | number 75,000 + height: a column for 6,000, then a tall blue one for 75,000 |
| 22.6–24.1 | "Start this Friday." | nothing | word Friday + world |

Finish:
- no captions to set: the look shows the words;
- set_finish with zooms false, emojis false, broll false;
- set_audio with music true and sfx true;
- finish.

## 6. Check: the frames after the render

- **First frame:** paper, the first word big and readable, the world or a chart building behind it.
- **Words:** never cut off at an edge; the label and the italic line readable; never two words on screen at once.
- **Pictures:** each matches what's said at that moment. Maps have their pins and labels, the timeline's year is the one said, a height chart's columns are in the order said.
- **Nothing else:** no person, no footage, no captions.
- **Content:** every figure, year and place is one the speaker said.

## Mistakes to avoid

- Marking every phrase: the look already gives each one its word, and marks that only repeat it change nothing.
- A pie on a percent that isn't a share of a whole ("1 percent better every day").
- A height chart over figures in different units, or over a length of time ("for 40 years").
- Two maps for one journey: one map with both places as items draws the route.
- Turning captions on to help: there are none in this look.
- Graphics placed before the final cut. Cut, then get_transcript, then place.


## Power upgrade v2 (2026-12-25) — director rules

Motif: engraving plate + evidence ledger. Palette base #EDE8D8, ink #183334, accent #9B4229, depth #D8D4BE. Display type: Fraunces.

Layout: Cream drafting stock, engraved object study upper, evidence ledger fills lower half (date, source, stat rows). Narration-led: label after object appears, slow scale change, never empty lower frame.

Timing grammar (frame-based, 30 fps clock): hero lands on the first frame of the spoken keyword, enter 267ms ease-out, hold through the thought (minimum 1.2s), exit on the cut with a 200ms whip — never a crossfade ghost. Chips stagger 167ms, max 4. Annotation marks land 200ms after keyword. Punch-in to 103% on emphasis.

Five layers every thought: tight cuts (no silence over 250ms, breaths 120-180ms), display typography (one keyword, one accent, hero max 86% frame width), motion graphics (supporting proof every 2-3 thoughts), SFX on keyword landing + music ducked 10dB under voice, camera move or state change. Alternate subject state with evidence/diagram state; never three identical states in a row.

Captions: 1-3 words, karaoke highlight, break on 350ms pause, never duplicate the hero word at the same moment, density guard — captions present through speech, not sparse. Hindi/Hinglish preserved, Devanagari shaped natively, never split a matra/conjunct.

QA before export: face/eyes clear, hero ink overlap with subject under 12%, no stacked-word clutter (max two display text layers), no empty frame or empty lower third, chips never over torso/mic, loudness -14 LUFS, true peak at most -1.5 dBTP, no dead air, no black/frozen frames.


## Power v3 variation (single-file update)
Vary layout, palette shift, motion family, caption style and music mood per video inside this skill identity; never repeat the previous edit fingerprint.
Topic-specific concept first: graphics must show this video's subject (product, place, number, process), not generic decoration. Supporting graphic every 2-3 thoughts, subtle animation throughout, bottom karaoke captions unless this look draws every word, no outline echo duplicate, hero max 86% in every state, exit on cut/whip. All-rounder: adapt pacing/music/effects to detected type (car/bike phonk beat-sync, gaming, product ad, travel, podcast, documentary) while keeping this skill's identity.
