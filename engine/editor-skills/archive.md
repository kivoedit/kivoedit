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

## Reference contract

Reference: after-vox-collage.mp4. Treat the voiceover as a paper collage story, without inventing a presenter. Build a layered sky, skyline and street from paper-cut assets or original vector shapes. Let a large navy serif number or keyword enter with short torn-paper text labels; add moving cut-outs tied to the narration. A location becomes a real map, pin and route; a date becomes a timeline. Keep every page filled, readable and factual. Use the voiceover rhythm for every reveal.

## Worked examples

# Archive: five more example edits

Each example gives the voiceover, the cut, what goes on screen phrase by phrase, and the note to the creator. The Draws column is what the look really draws on those words: the word or figure of each phrase (with its label or italic line where it matters), each new picture, and what comes into the world. Every figure, year and place is one the speaker said.

What they share:
- Most phrases get no mark: the look picks the word and the picture from what's said.
- The marks steer: a word the look picked badly, one map for a journey told across lines, a height chart for a rise, a pie kept off a percent that isn't a share.
- An opening year said alone ("In 1927,") is a phrase of its own, with its timeline; the rest of the sentence is the next phrase.
- No captions, no end card, no B-roll, no zooms: the finish is the same each time.

## 1. A history: "Alone over the Atlantic"

**The voiceover** (an audio file, 33 s): "In 1927, no one had flown alone across the Atlantic. A prize of 25,000 dollars waited for the first. Charles Lindbergh was, uh, Charles Lindbergh was 25 years old. He took off from New York with no radio. He flew for 33 hours without sleep. Then, um, then the lights of Paris came up. Thousands of people ran onto the field. One flight, and the ocean felt smaller."

**The draft** had a hook title over the first line and a number on the prize.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over the first "Charles Lindbergh was,": a retake.
3. cut_range over the first "then,": a stutter.

Then get_transcript for the new times. The hook title goes (remove_text): the look's own words open the film. The prize number stays as the look would draw it, so it goes too.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–0.8 | "In 1927," | nothing | number 1927 + timeline: 1910 to 1940, the bar runs to 1927 |
| 0.8–3.9 | "no one had flown alone across the Atlantic." | nothing | word Atlantic: "flown alone across the" on its label + map: a pin on the Atlantic |
| 4.1–7.6 | "A prize of 25,000 dollars waited for the first." | nothing | number 25,000: "dollars waited for the first" under it + world: the sky, then the city builds |
| 7.8–10.2 | "Charles Lindbergh was 25 years old." | nothing | number 25 |
| 10.3–13.9 | "He took off from New York with no radio." | callout "New York to Paris" with variant map, items ["New York", "Paris"], 10.3–19.8 | word New York + map: a pin on New York |
| 14.0–16.8 | "He flew for 33 hours without sleep." | (the same map) | number 33: the route starts to draw |
| 17.0–19.8 | "Then the lights of Paris came up." | (the same map) | word Paris: a pin on Paris, at the route's end |
| 19.9–22.7 | "Thousands of people ran onto the field." | emphasis "Thousands", 19.9–22.7 | word Thousands: "of people ran onto the field" under it + world: a crowd along the street |
| 22.9–25.7 | "One flight, and the ocean felt smaller." | nothing | word Smaller: a plane crosses the sky |

**Finish:** no zooms, emojis or B-roll; music and sound effects on. 25.9 s.

**Note:** "I cut a retake and a stutter. Your story runs on its own words: the year on a timeline, the flight drawn as one route from New York to Paris, and the crowd on the street when they run onto the field."

## 2. A city: "The race to the sky"

**The voiceover** (an audio file, 36 s): "In 1930, New York was racing to the sky. On Wall Street, a tower rose to 283 meters. Then the Chrysler Building raised a hidden spire to 319. A year later, on Fifth Avenue, the Empire State reached 381. It went up in 410 days. But the Depression had hit. Three quarters of its offices stood empty. New Yorkers called it the, the Empty State Building. It stayed the tallest for almost 40 years."

**The draft** had a hook title and three numbers, one on each height.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over the first "the,": a stumble.

Then get_transcript. The three numbers become one height chart over the race (remove_text on two, edit_text on the last), and the hook title goes.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–0.8 | "In 1930," | nothing | number 1930 + timeline: the bar runs to 1930 |
| 0.8–3.6 | "New York was racing to the sky." | emphasis "racing", 1.0–3.6 | word Racing: "New York was" on its label, "to the sky" under it + world: the city builds at once |
| 3.7–4.8 | "On Wall Street," | nothing | word Wall Street + map: a street plan, a pin on Wall Street |
| 4.8–7.3 | "a tower rose to 283 meters." | number value "381", text "meters", variant height, items ["283", "319", "381"], 4.8–15.7 | number 283 + height: a column for 283 |
| 7.4–9.2 | "Then the Chrysler Building raised" | (the same chart) | word Chrysler Building |
| 9.3–11.3 | "a hidden spire to 319." | (the same chart) | number 319: a second column |
| 11.5–13.6 | "A year later, on Fifth Avenue," | (the same chart) | word Fifth Avenue: "A year later" on its label |
| 13.7–15.7 | "the Empire State reached 381." | (the same chart) | number 381: the third column, the tallest, in blue |
| 15.9–18.3 | "It went up in 410 days." | nothing | number 410 + world |
| 18.4–20.5 | "But the Depression had hit." | nothing | word Depression |
| 20.6–23.4 | "Three quarters of its offices stood empty." | nothing | word Empty + pie: 3/4, at dusk ("empty" is a dark word) |
| 23.6–26.7 | "New Yorkers called it the Empty State Building." | nothing | word Empty State Building + world: a tower rises behind the skyline |
| 26.9–30.0 | "It stayed the tallest for almost 40 years." | nothing | number 40: no chart, 40 years is a length of time |

**Finish:** no zooms, emojis or B-roll; music and sound effects on. 30.3 s.

**Note:** "I cut one stumble. The race to the sky is one height chart that grows a column with each tower as you name it, and the empty offices turn the city to dusk."

## 3. A company's rise and fall: "The store that said no"

**The voiceover** (a screen recording whose sound is the voiceover, 29 s): "In 1985, Blockbuster opened its first store in Dallas. Twenty years later, it had 9,000 of them. In 2000, a small company asked for 50 million dollars. Its name was Netflix. Blockbuster, um, Blockbuster laughed them out of the room. Then people stopped driving to rent movies. In 2010, Blockbuster went bankrupt. Today, one store is left, in Bend, Oregon. So, yeah."

**The draft** had a hook title, two numbers and a callout on "Netflix".

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over the first "Blockbuster,": a restart.
3. cut_range over "So, yeah.": it trails off after the ending.

Then get_transcript. The picture of the recording is never shown, so nothing else needs cutting for it. The hook title, the numbers and the callout go: the look draws all three better on its own.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–0.8 | "In 1985," | nothing | number 1985 + timeline: 1970 to 2020, the bar runs to 1985 |
| 0.8–3.6 | "Blockbuster opened its first store in Dallas." | nothing | word Dallas: "opened its first store in" on its label + map: a pin on Dallas |
| 3.7–6.9 | "Twenty years later, it had 9,000 of them." | number value "9,000", text "stores", variant height, items ["1", "9,000"], 3.7–6.9 | number 9,000: "Twenty years later" on its label + height: a stub for the first store, a tall blue column for 9,000 |
| 7.0–7.8 | "In 2000," | nothing | number 2000 + timeline |
| 7.8–10.9 | "a small company asked for 50 million dollars." | nothing | number 50M + world: the sky, a factory rising, then the city |
| 11.1–12.8 | "Its name was Netflix." | nothing | word Netflix |
| 12.9–15.7 | "Blockbuster laughed them out of the room." | emphasis "laughed", 12.9–15.7 | word Laughed: "them out of the room" under it |
| 15.9–18.7 | "Then people stopped driving to rent movies." | nothing | word Movies: coins on the street |
| 18.8–19.6 | "In 2010," | nothing | number 2010 + timeline: at dusk, for the dark line after it |
| 19.6–20.9 | "Blockbuster went bankrupt." | nothing | word Bankrupt |
| 21.0–24.2 | "Today, one store is left, in Bend, Oregon." | nothing | word Bend, Oregon: "one store is left" on its label + map: a pin on Bend, Oregon |

**Finish:** no zooms, emojis or B-roll; music and sound effects on. 24.4 s.

**Note:** "I cut a restart and the trailing 'so, yeah'. Each year gets its moment on the same timeline, the 9,000 stores rise as a chart, and the bankruptcy turns it to dusk."

## 4. A number explained: "One percent a day"

**The voiceover** (an audio file, 27 s): "Get 1 percent better every day. It sounds like nothing. After a year, you are not 365 percent better. You are, you are 37 times better. Each day builds on the one before. Now flip it. Get 1 percent worse every day. After a year, you are down to almost zero. Small habits grow, both ways."

**The draft** had a hook title, a number on "37" and a number on "1 percent".

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over the first "you are,": a stutter.

Then get_transcript. Left alone, "1 percent better" would draw a pie, but it isn't a share of anything: both "1 percent" lines get variant scene, so the world shows instead. The "37" becomes a height chart against the 1 you start from.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.4 | "Get 1 percent better every day." | number value "1%", text "better every day", variant scene, 0.0–2.4 | number 1% + world: the sky, then the city builds |
| 2.6–4.3 | "It sounds like nothing." | emphasis "nothing", 2.6–4.3 | word Nothing: "It sounds like" on its label |
| 4.4–8.0 | "After a year, you are not 365 percent better." | nothing | number 365%: "you are not" on its label (a "not" is never left out) |
| 8.1–10.2 | "You are 37 times better." | number value "37", text "times better", variant height, items ["1", "37"], 8.1–10.2 | number 37 + height: a stub for 1, a tall blue column for 37 |
| 10.3–13.1 | "Each day builds on the one before." | nothing | word Builds + world: a tower rises |
| 13.3–14.3 | "Now flip it." | nothing | word Flip |
| 14.3–16.8 | "Get 1 percent worse every day." | number value "1%", text "worse every day", variant scene, 14.2–16.8 | number 1% |
| 17.0–20.5 | "After a year, you are down to almost zero." | nothing | word Zero |
| 20.7–22.7 | "Small habits grow, both ways." | nothing | word Habits |

**Finish:** no zooms, emojis or B-roll; music and sound effects on. 23.0 s.

**Note:** "I cut a stutter. Each line gets its figure counting up, the 37 stands as a column next to the 1 you start from, and the city builds a tower as each day builds on the last."

## 5. A how-it-works: "From the farm to your cup"

**The voiceover** (an audio file, 32 s): "Every cup of coffee starts on a farm. A third of it grows in Brazil. Pickers fill baskets by hand. The beans dry in the sun for two weeks. A ship carries them across the ocean to Hamburg. A roaster heats them to, uh, to 200 degrees. In twelve minutes, green turns brown. Your cup is 98 percent water. The other 2 percent traveled 10,000 kilometers."

**The draft** had a hook title, a list of the steps and two numbers.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over the first "to,": a stumble.

Then get_transcript. The steps are told one per line, so the look's own pictures show them better than a list: the list, the hook and the numbers go. One map carries the ship from Brazil to Hamburg.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–3.2 | "Every cup of coffee starts on a farm." | nothing | word Farm + world: the city builds at once, a cup on the street |
| 3.3–6.1 | "A third of it grows in Brazil." | nothing | word Brazil: "A third of it grows in" on its label + map: a pin on Brazil |
| 6.3–8.3 | "Pickers fill baskets by hand." | nothing | word Hand + world |
| 8.5–12.0 | "The beans dry in the sun for two weeks." | nothing | word Two weeks: the sun in the sky |
| 12.2–15.7 | "A ship carries them across the ocean to Hamburg." | callout "Brazil to Hamburg" with variant map, items ["Brazil", "Hamburg"], 12.2–15.7 | word Hamburg + map: a pin on Brazil, then on Hamburg, the route between |
| 15.9–18.7 | "A roaster heats them to 200 degrees." | nothing | number 200 + world |
| 18.8–21.2 | "In twelve minutes, green turns brown." | nothing | word Brown: a clock in the sky |
| 21.4–23.8 | "Your cup is 98 percent water." | nothing | number 98% + pie |
| 23.9–26.7 | "The other 2 percent traveled 10,000 kilometers." | nothing | number 10,000 + pie: the other 2% |

**Finish:** no zooms, emojis or B-roll; music and sound effects on. 27.0 s.

**Note:** "I cut one stumble. Every step gets its picture as you say it: the farm, Brazil on the map, the sun, the ship's route to Hamburg, the roaster's clock, and the cup that's nearly all water."

## Premium platform rules (2026-12-26, PR20 review 7.5/10)
- Shared premium enforcement applies to this skill exactly as to all nine templates, AI Decides and Polish/hand edit: hero inside 86% width with 7% margins, head overlap at most 12%, no edge-clipped or repeated ticker text.
- Full-screen takeover at most 0.9s, then subject returns; no frozen empty frame, no ghost crossfade (whip/cut, fade at most 0.12s).
- No duplicated text across hero, card and caption layers; bold bottom karaoke captions, 1-3 words, phone-readable.
- Supporting graphic every 2-3 thoughts (5s cadence), punch-in/camera move on keyword beats, staggered entrances, depth/glow/grain finish.
- Premium SFX on every visible beat: whoosh/riser into landings, impact on keyword, pop/click/tick on graphics, count-up on numbers, music ducked under speech, about -14 LUFS, no clipping or dead air.
- Quality bar: professional-editor grade. A basic flat card, clipped hero or silent graphic is a defect to fix in the renderer, not a style choice.
