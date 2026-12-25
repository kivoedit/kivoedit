---
name: pulse
kind: style
looks: pulse
description: Pulse style. A fast talking reel with a glowing electric-blue word scrolling behind the speaker on every phrase, captions on every word with the key word boxed in blue italic serif, a live pill, search bars, toggles, numbered rows, counters, pulse charts, crowds, button clicks and full-screen night scenes.
---

# Pulse

A fast, electric reel. Every phrase gets a glowing word behind the speaker, every word gets a caption, and the graphics act the words out. Your job is the cut, the marks that steer the words, and the choice of what to show on each line.

## 1. Design kit: what the look draws

- **The room:** the footage graded dark and cool, the speaker cut out the whole time, one colour: electric blue.
- **The marquee:** a phrase's word in heavy capitals, repeated across the frame behind the speaker, solid and outlined in turn, glowing blue.
  - A new word on every phrase, so one every 1.5–3 s. It blur-zooms in, steps along with each word said, flares as its own word is said, and blur-zooms out.
  - It sits just above the head, the head covering its lower part. On a close-up the face covers its middle and it shows either side. Odd sections tilt it and run it the other way.
  - The word: the one you mark on that phrase (a hook's or an emphasis's), else the phrase's strongest word: a word one of your graphics uses then, a figure with its unit ("10 MINUTES"), or a long word near the end. Never a filler ("cannot", "maybe"), nor the word the phrase before showed.
- **Captions:** the look draws its own captions on every word, low: white bold words popping in as they're said, a few at a time.
  - A caption's strongest word goes in a blue box, in italic serif. A word your graphics use then is always boxed; otherwise the marquee's word as it's said, a long word or a figure, on every other caption at most.
  - They follow the caption switch. Keep them on, and turn them off only when the footage has captions burned in.
- **Live pill:** a small dark pill top left: a pulsing blue dot, the words typing in (a number's figure first).
- **Search bar:** a dark bar with a blue magnifier. The words are typed as they're said, a caret blinks after them, and the bar lights up as it's sent.
- **Toggle:** a dark pill with the words and a switch that flips on, blue, as its key word is said.
- **Numbered rows:** dark rows, "01", "02", "03", each lighting up as its item is said, the ones before dimming.
- **Counter:** the figure counting up on dark glass, its label under it, a ring pulsing out as it lands.
- **Pulse chart:** a heartbeat line on a dark grid climbing beat by beat to the value, counting with it. It falls when the value starts with "-".
- **Crowd:** rows of figures on dark glass, one lit blue, rings pulsing out of it, the count over them if you give one.
- **Button click:** a glowing blue button with the words. Our cursor glides in and clicks it as its key word is said, and a ring ripples out.
- **Scene:** a full-screen night scene (a glowing grid floor, a blue horizon) coming in with a blur-zoom.
  - It shows a small line, a glowing headline, and a line in a blue box; a number scene shows the figure counting up; the end card shows a round button, clicked.
  - While it's up the speaker is hidden, so it acts as a cutaway. The voice carries on underneath.

What each graphic becomes:

| You add | It draws |
|---|---|
| hook | the marquee word on the phrase it covers: the text as written when it's 1–2 words of 12 characters or fewer ("10 minutes"), else its longest word that isn't a common word or a bare number |
| emphasis | the marquee word on its phrase, as written up to two words and 14 characters ("thirty days"), else its key word |
| callout | the live pill |
| number | a counter when it has a value; the pill when not |
| list | numbered rows, with two or more items (at most 5 show); the pill with one |
| cta | a scene: the end card, its button clicked |
| any type with variant scene | a scene (never before 1.5 s) |
| any type with variant chip, crowd, search, toggle or click | the pill, a crowd, a search bar, a toggle, a button click |
| any type with variant stack or steps | numbered rows, when it has two or more items: its items, or its text split at commas, arrows or "then" |
| any type with variant chart | a pulse chart, when its value or text holds a number; otherwise it draws as its type does |

A mark goes to the phrase that says its word, else to the phrase it covers most, one mark a phrase. A search bar types its text word by word as the speaker says those words, so write the question as said.

## 2. Graphics kit: line kind → graphic

| What the line does | Add | Notes |
|---|---|---|
| The opening promise (first 1–3 s) | hook, text = the promise in 1–2 words when you can ("Two minutes") | It becomes the first marquee word. |
| A phrase whose own pick would be weak or repeat | emphasis, text = the word as said | It steers that phrase's marquee word and boxes it in the captions. |
| A question, something looked up, "what about…" | callout with variant search, text = the question as said | Typed as it's said. |
| A choice, a yes or no, a rule switched on ("do it now", "stop applying") | callout with variant toggle | It flips on as its key word is said. |
| Steps, a how-to, a sequence, a list | list (numbered rows), items of 1–3 words | Each row lights as its first strong word is said. |
| An action: send, sign up, try, buy | callout with variant click, text = the button's words | The click lands on its key word. |
| A plain figure ("40 things", "$8") | number, value + 1–3 word label | A counter. |
| Growth or a trend, "from X to Y", "doubled" | number with variant chart, value = the end figure | Use "-40%" for a fall. |
| One among many, "most people", an audience | callout with variant crowd, value = the count if said ("50K") | Text: who the crowd is. |
| A fact, a name, a tool, a place | callout (the pill), 1–4 words | Top left, out of the way. |
| The big line: a bold claim, the turn, a strong feeling, the biggest number | any type with variant scene | 1.5–2.5 s; a headline of 7 words or fewer. |
| The ending ask | cta (scene), or with variant chip when a scene just played | The last 1.5–2.5 s. |

## 3. Rhythm

- **The marquee changes on every phrase by itself.** You add a graphic every 2–4 s on top of it, not on every line.
- **Scenes:**
  - at most one every 6 s, never two in a row;
  - never in the first 1.5 s;
  - 1.5–2.5 s each;
  - a 30 s reel usually has 2–3 scenes, the CTA counted.
- **One centre graphic at a time.** Search bars, toggles, rows, counters, charts, crowds and buttons don't overlap one another. The pill sits top left and may share the screen with the marquee.
- **Tight cut:** pauses at most 0.2 s, fillers out, retakes out. Pulse is fast.
- **Motion:**
  - a punch-in on every other jump cut, hiding the cut (set_shot effect punch_in);
  - a zoom or blur transition into the shot after a scene;
  - set_finish with zooms false (your punch-ins replace them) and emojis false.
- **B-roll:** keep it off unless the speaker names something the viewer must see. Scenes are the cutaways here.

## 4. Picking rules

- **Let the marquee pick most words.** Mark one only where the pick would be weak ("THING", "STUFF") or where the point has a better word than its longest one.
- **Act the words out.** A question gets a search bar, a yes or no gets a toggle, steps get rows, an action gets a button click, a figure gets a counter or a chart, a group gets a crowd.
- **Every graphic uses the speaker's own words, or the obvious short form of them.** Never invent a fact, a figure or a name.
- **Text:** title-like, no full sentences except a search bar's question, no hashtags or emojis, no ending full stop. A scene headline breaks into 2–3 short lines on its own.
- **The scene goes to the line people would screenshot.**

## 5. Example edit, second by second

The raw take (31 s) is a productivity tip. pulse-examples has five more edits like this one. The cut, in one turn: tighten with max_pause 0.2 and fillers true, and cut_range over a false start. Then get_transcript: it runs 25 s.

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.3 | "If it takes two minutes, do it now." | hook "Two minutes", 0.0–2.3 | marquee TWO MINUTES: the hook as written |
| 2.5–4.6 | "Most people write it on a list instead." | callout "Most people write it down" with variant crowd, 2.6–4.6 | marquee PEOPLE + crowd: the look's word on the phrase, then the crowd |
| 4.8–7.2 | "Then the list grows to forty things." | number value "40", text "things on the list", 5.0–7.2 | marquee FORTY + number: the counter runs to 40 |
| 7.3–9.4 | "Should you reply to that email later?" | callout "Do it now" with variant toggle, 7.5–10.6 | marquee LATER + toggle: it flips on at "Now" |
| 9.6–10.6 | "No. Now." | nothing | marquee REPLY: this phrase runs on into "Reply" |
| 10.8–13.9 | "Reply, file it, or delete it. Done." | list "Three moves", items ["Reply", "File", "Delete"], 10.8–13.9 | stack + marquee DELETE: each row lights as it's said |
| 14.1–16.6 | "I tried this for thirty days." | emphasis "thirty days", 14.1–16.6 | marquee THIRTY DAYS |
| 16.8–19.4 | "My list went from forty to six." | number value "6", text "from forty", with variant scene, 16.8–19.4 | scene: 6 counting up full screen, "from forty" over it |
| 19.6–22.1 | "And I stopped dreading my inbox." | nothing | marquee DREADING: it comes in as the scene goes |
| 22.3–25.2 | "Follow for one rule a day." | cta "Follow for one rule a day", 22.6–25.2 | scene: the end card, its button clicked |

Motion:
- set_shot punch_in on every other shot;
- set_shot transition zoom on the shot right after 19.4 s.

Finish:
- captions stay on (the look draws them on every word);
- set_finish with zooms false, emojis false, broll false;
- set_audio with music true and sfx true;
- finish.

## 6. Check: the frames after the render

- **First frame:** the speaker's face, the marquee glowing behind the head, a caption low.
- **The marquee:** readable either side of the head, never over the face, a new word on each phrase.
- **Captions:** low and on every word, the boxed word visible, never more than one box at a time.
- **Graphics:** not over the face, not cut off at an edge, one at a time; the pill top left.
- **Scenes:** full-screen, headline readable and not cut off, spaced as above.
- **Content:** every graphic matches what's said at that moment, and every figure is one the speaker said.

## Mistakes to avoid

- Marking every phrase: the marquee picks a word itself. Mark only to steer.
- A search bar with words the speaker doesn't say: it types as they're said, so it would sit empty.
- Scenes too often, or too long (over 3 s), so the face disappears.
- Two centre graphics at once.
- Invented numbers, or labels that say more than the speaker did.
- Captions turned off on footage without burned-in captions: Pulse's captions are half the look.
- Graphics placed before the final cut. Cut, then get_transcript, then place.


## Power upgrade v2 (2026-12-25) — director rules

Motif: electric echo rings + waveform bars + hard slam. Palette base #100D22, ink #FFF7FF, accent #D3A4FF, depth #392365. Display type: Barlow Condensed.

Layout: Distinct identity: hero slams with echo copies decaying in 150ms, waveform bars pulse on voice energy, single electric accent. No soft lavender glow, no crossfade.

Timing grammar (frame-based, 30 fps clock): hero lands on the first frame of the spoken keyword, enter 133ms ease-out, hold through the thought (minimum 1.2s), exit on the cut with a 200ms whip — never a crossfade ghost. Chips stagger 167ms, max 4. Annotation marks land 200ms after keyword. Punch-in to 106% on emphasis.

Five layers every thought: tight cuts (no silence over 250ms, breaths 120-180ms), display typography (one keyword, one accent, hero max 86% frame width), motion graphics (supporting proof every 2-3 thoughts), SFX on keyword landing + music ducked 10dB under voice, camera move or state change. Alternate subject state with evidence/diagram state; never three identical states in a row.

Captions: 1-3 words, karaoke highlight, break on 350ms pause, never duplicate the hero word at the same moment, density guard — captions present through speech, not sparse. Hindi/Hinglish preserved, Devanagari shaped natively, never split a matra/conjunct.

QA before export: face/eyes clear, hero ink overlap with subject under 12%, no stacked-word clutter (max two display text layers), no empty frame or empty lower third, chips never over torso/mic, loudness -14 LUFS, true peak at most -1.5 dBTP, no dead air, no black/frozen frames.


## Power v3 variation (single-file update)
Vary layout, palette shift, motion family, caption style and music mood per video inside this skill identity; never repeat the previous edit fingerprint.
Topic-specific concept first: graphics must show this video's subject (product, place, number, process), not generic decoration. Supporting graphic every 2-3 thoughts, subtle animation throughout, bottom karaoke captions unless this look draws every word, no outline echo duplicate, hero max 86% in every state, exit on cut/whip. All-rounder: adapt pacing/music/effects to detected type (car/bike phonk beat-sync, gaming, product ad, travel, podcast, documentary) while keeping this skill's identity.
