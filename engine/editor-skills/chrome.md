---
name: chrome
kind: style
looks: chrome
description: Chrome style. A layered talking reel with a chrome word behind the speaker on key phrases, small low captions with an italic serif accent, glass chips, full-screen ribbed scenes, crowds, steps and charts.
---

# Chrome

A layered, designed reel. The speaker stays the star, and the screen keeps building around them. Your job is the cut and the choice of what to show on each line.

## 1. Design kit: what the look draws

- **The room:** warm orange footage, with silver and blue accents.
- **The chrome word:** a big condensed silver word behind the speaker (they're cut out), with thin lines drawing around it. It appears on the hook and on the key phrases you mark, not on every phrase. Where nothing is marked for 6 s either side, the look picks a word itself: a phrase's strongest word of 5 letters or more, or a figure, never under a scene. To steer a pick, mark a word in that stretch.
- **Captions:** the look draws its own small captions low: 1–4 words in small capitals, with the strong last word in italic serif under them. They follow the caption switch. Keep captions on, and turn them off only when the footage has captions burned in. Their style is the look's.
- **Glass chip:** a small glass notification card with a short title.
- **Scene:** a full-screen dark ribbed scene with a stacked headline, a big condensed line plus an italic serif line, and optionally a big number. While it's up the speaker is hidden, so it acts as a cutaway. The voice carries on underneath.
- **Crowd:** people icons, one lit up, joined by thin lines.
- **Steps:** a glass slider whose knob moves through the items as they're said.
- **Chart:** a glass card with a line drawing up to the value, or down when the value starts with "-".

What each graphic becomes:

| You add | It draws |
|---|---|
| hook | the chrome word: the text as written when it's 1–2 words of 12 characters or fewer ("10 minutes"), else its longest word that isn't a common word or a bare number |
| emphasis | the chrome word, chosen the same way, as written up to 14 characters ("three weeks") |
| callout | a glass chip |
| number | a glass chip with the figure, or a chart with variant chart |
| list | steps with two or more items (at most 5 show); a chip with one |
| cta | a scene: the end card |
| any type with variant scene | a scene (never before 1.5 s) |
| any type with variant chip or crowd | a chip, or a crowd |
| any type with variant steps | steps, when it has two or more items: its items, or its text split at commas, arrows or "then" (at most 5 show) |
| any type with variant chart | a chart, when its value or text holds a number; otherwise it draws as its type does |

## 2. Graphics kit: line kind → graphic

| What the line does | Add | Notes |
|---|---|---|
| The opening promise (first 1–3 s) | hook, text = the promise in 6 words or fewer | The chrome word is its longest strong word, with the face on screen. For words of your choosing, write just those one or two ("Losing money"). |
| A key phrase (every 4–8 s) | emphasis, text = the hero word as said | The chrome word. Not on every phrase: that's Headline. |
| A fact, tip, name, tool or quote | callout (chip), title in 2–6 words | Hold 1.5–3 s from the moment it's said. |
| A plain figure ("$500", "3 hours") | number (chip), value + 1–3 word label | The value as said, written as a figure. |
| Growth, decline, a trend, "from X to Y" | number with variant chart, value = the end figure | Use "-40%" for a fall. |
| Steps, a how-to, a sequence, "first… then…" | list (steps), items of 1–3 words | The look times each item to when it's said. |
| One among many, "most people", an audience, a network | callout with variant crowd, value = the count if said ("1 in 10", "10K") | Text: what the crowd is ("of creators"). |
| The big line: a bold claim, the turn of the story, a strong feeling, the biggest number | any type with variant scene | 1.5–2.5 s; text 7 words or fewer, written as a headline. |
| The ending ask | cta (scene) | The last 1.5–2.5 s. |

## 3. Rhythm

- **Something changes on screen every 2–4 s:** a chrome word, a chip, a graphic or a scene.
- **Scenes:**
  - at most one every 6 s, never two in a row;
  - never in the first 1.5 s;
  - 1.5–2.5 s each;
  - a 30 s reel usually has 2–4 scenes, the CTA counted.
- **One centre graphic at a time.** Chips, crowds, steps and charts don't overlap one another. The chrome word may share the screen with a chip.
- **Tight cut:** pauses at most 0.25 s, fillers out, retakes out.
- **Motion:**
  - a punch-in on every other jump cut, hiding the cut (set_shot effect punch_in);
  - a blur or zoom transition into the shot after a scene;
  - set_finish with zooms false (your punch-ins replace them) and emojis false.
- **B-roll:** keep it off unless the speaker names something the viewer must see. Scenes are the cutaways here.

## 4. Picking rules

- **Spend the graphics on the lines with the most to show:** numbers, comparisons, steps, groups of people, a bold claim. Lines with nothing to show get only captions, and perhaps a chrome word.
- **Every graphic uses the speaker's own words, or the obvious short form of them.** Never invent a fact, a figure or a name.
- **Text:** title-like, no full sentences, no hashtags or emojis, no ending full stop. A scene headline breaks into 2–3 short lines on its own; give it the words in reading order.
- **The scene goes to the line people would screenshot.**

## 5. Example edit, second by second

The raw take (38 s) is about saving money. chrome-examples has five more edits like this one. The cut, in one turn: tighten with max_pause 0.25 and fillers true, and cut_range over a repeated sentence. Then get_transcript: it runs 29 s.

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.2 | "You're losing money every single month." | hook "Losing money every month", 0.0–2.2 | chrome word LOSING: the hook's longest strong word, behind the face |
| 2.4–4.0 | "Not on rent. On subscriptions." | emphasis "subscriptions", 2.6–4.0 | chrome word SUBSCRIPTIONS |
| 4.2–6.8 | "The average person pays for twelve of them." | number value "12", text "subscriptions", 4.6–6.8 | chip |
| 7.0–8.9 | "And forgets about half." | emphasis "Forgets about half" with variant scene, 6.8–8.8 | scene |
| 9.1–12.5 | "Most people never check their statements." | callout "Never check statements" with variant crowd, 9.4–12.4 | crowd |
| 11.3–12.9 | (the same line) | nothing | chrome word STATEMENTS: the look's own, as nothing is marked within 6 s |
| 12.7–18.0 | "Here's what I do. First, list them. Then cancel two. Then set a reminder." | list "My system", items ["List them", "Cancel two", "Set a reminder"], 12.8–18.0 | steps |
| 18.2–21.5 | "Last year that saved me four hundred dollars." | number value "$400", text "saved last year", with variant chart, 18.4–21.5 | chart |
| 21.7–24.5 | "That's a flight. For free." | emphasis "flight", 21.8–23.4 | chrome word FLIGHT |
| 24.7–29.0 | "Follow for one money fix a day." | cta "Follow for daily money fixes", 26.6–29.0 | scene |

Motion:
- set_shot punch_in on every other shot;
- set_shot transition blur on the shots right after 8.8 s and 26.6 s.

Finish:
- captions stay on (the look draws them);
- set_finish with zooms false, emojis false, broll false;
- set_audio with music true and sfx true;
- finish.

## 6. Check: the frames after the render

- **First frame:** the speaker's face, the chrome word behind them, captions low.
- **Scenes:** full-screen, headline readable and not cut off, spaced as above, none cutting into the first word of a point.
- **Chips and cards:** not over the face, not cut off at an edge, not on top of each other.
- **Captions:** low, short, with the accent word visible.
- **Content:** every graphic matches what's said at that moment, and every figure is one the speaker said.

## Mistakes to avoid

- Scenes too often, so the reel feels like a slideshow, or too long (over 3 s), so the face disappears.
- Invented numbers, or labels that say more than the speaker did.
- Two centre graphics at once, or a chip stacked on a chip.
- The chrome word on every phrase: it loses its punch.
- Graphics placed before the final cut. Cut, then get_transcript, then place.


## Power upgrade v2 (2026-12-25) — director rules

Motif: machined slash bars + frosted data plates. Palette base #121824, ink #EFF6FF, accent #82E0FB, depth #39475D. Display type: Barlow Condensed.

Layout: Metallic hero left-aligned, slash bars sweep on keyword, data plates right column. No dial/gauge motif. Chips max 3, never over torso/mic.

Timing grammar (frame-based, 30 fps clock): hero lands on the first frame of the spoken keyword, enter 233ms ease-out, hold through the thought (minimum 1.2s), exit on the cut with a 200ms whip — never a crossfade ghost. Chips stagger 167ms, max 4. Annotation marks land 200ms after keyword. Punch-in to 104% on emphasis.

Five layers every thought: tight cuts (no silence over 250ms, breaths 120-180ms), display typography (one keyword, one accent, hero max 86% frame width), motion graphics (supporting proof every 2-3 thoughts), SFX on keyword landing + music ducked 10dB under voice, camera move or state change. Alternate subject state with evidence/diagram state; never three identical states in a row.

Captions: 1-3 words, karaoke highlight, break on 350ms pause, never duplicate the hero word at the same moment, density guard — captions present through speech, not sparse. Hindi/Hinglish preserved, Devanagari shaped natively, never split a matra/conjunct.

QA before export: face/eyes clear, hero ink overlap with subject under 12%, no stacked-word clutter (max two display text layers), no empty frame or empty lower third, chips never over torso/mic, loudness -14 LUFS, true peak at most -1.5 dBTP, no dead air, no black/frozen frames.


## Power v3 variation (single-file update)
Rotate plate shapes (slash bars, data plates, step stack); palette steel/cyan/graphite; evidence state every 2-3 thoughts.
Topic-specific concept first: graphics must show this video's subject (product, place, number, process), not generic decoration. Supporting graphic every 2-3 thoughts, subtle animation throughout, bottom karaoke captions unless this look draws every word, no outline echo duplicate, hero max 86% in every state, exit on cut/whip. All-rounder: adapt pacing/music/effects to detected type (car/bike phonk beat-sync, gaming, product ad, travel, podcast, documentary) while keeping this skill's identity.

## Reference contract

Reference: after-layercut.mp4. Start from the source picture, with a fine waveform or luminous trace behind the head and small white spoken text. Move to a condensed silver headline for the first strong claim. Reserve the ribbed, diagonal dark-metal full-screen scene for a major turn, using two or three staggered glass proof chips beneath the headline. Return to the speaker before the scene feels empty. Keep the text within 86% width and give every chip a real fact from the video.

## Worked examples

# Chrome: five more example edits

Each example gives the take, the cut, what goes on screen line by line, and the note to the creator. The Draws column is what the look really draws for those graphics on those words, including the chrome words it adds itself. Every figure is one the speaker said.

What they share:
- One or two scenes plus the end card, never two scenes in a row. When the best line falls just before the end card, it gets the chrome word, or the ask becomes a chip.
- A figure goes in one place: a chip, a chart, or a big-number scene.
- The look adds a chrome word where nothing is marked for 6 s. Mark a word in that stretch when its pick would repeat what a graphic already shows.

## 1. A how-to: "Asleep in ten minutes"

**The take** (one shot, 37 s, a bedroom at night): "Okay. Um, so. I fall asleep in ten minutes every night. It took me years to figure out why. Most people, and I was one of them, most people scroll in bed until their eyes hurt. Here's my routine. Phone out of the, uh... phone out of the room. Lights down an hour before bed. Then write tomorrow's list on paper. So your brain stops replaying it at midnight. My sleep score went from sixty to eighty-five. In three weeks. Save this and try it tonight."

**The draft** had a hook title, a list over the routine, a number on the sleep score, and zooms.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range from the start to "I fall": the warm-up.
3. cut_range from the first "Most" to the second "most". The aside goes and the line stays whole.
4. cut_range over the first "Phone out of the...", a broken take.

Then get_transcript for the new times, and the draft's graphics become the set below: edit_text where one was close, remove_text and add_text where not.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.3 | "I fall asleep in ten minutes every night." | hook "10 minutes", 0.0–2.3 | chrome word 10 MINUTES: a short hook shows as written |
| 2.5–4.4 | "It took me years to figure out why." | nothing | nothing: the captions carry it |
| 4.6–7.0 | "Most people scroll in bed until their eyes hurt." | callout "Most people scroll in bed" with variant crowd, 4.8–7.0 | crowd |
| 7.1–9.9 | "Here's my routine. Phone out of the room." | nothing | chrome word PHONE: the look's own, as nothing is marked within 6 s |
| 7.2–14.4 | the routine, three lines | list "My routine", items ["Phone out", "Lights down", "Write the list"], 7.3–14.4 | steps: each item lands when its first strong word is said |
| 14.6–17.0 | "So your brain stops replaying it at midnight." | emphasis "Your brain stops replaying" with variant scene, 14.6–16.9 | scene: "Your brain" small over STOPS REPLAYING |
| 17.2–19.9 | "My sleep score went from sixty to eighty-five." | number value "85", text "sleep score", with variant chart, 17.3–19.9 | chart: from sixty to eighty-five is a rise |
| 20.1–21.6 | "In three weeks." | emphasis "three weeks", 20.1–21.6 | chrome word THREE WEEKS |
| 21.8–24.6 | "Save this and try it tonight." | cta "Save this for tonight", 22.2–24.6 | scene: the end card |

**Finish:** punch_in on every other shot, and a blur into the shot after the brain scene. Captions on; zooms, emojis and B-roll off; music and sound effects on. 24.9 s.

**Note:** "I cut the warm-up, an aside and a broken take. Your routine builds step by step as you say it, and the line about your brain gets the full screen."

## 2. A story with a turn: "Twelve views"

**The take** (one shot, 40 s, at a desk): "My first video got twelve views. Three of them were my mom. Which, honestly, thanks mom. I posted every day for four months. Still, still under a hundred followers. I was ready to quit. Like, I actually wrote the post saying I'm done. Then I changed one thing. The first second. I started every video with the ending. The next one did two hundred thousand views. I went from ninety followers to eleven thousand. In one month. Follow if you're still at twelve views."

**The draft** had a hook title, two numbers and emojis.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over "Which, honestly, thanks mom.": the joke is the line before it.
3. cut_range over the first "Still,", a stutter.
4. cut_range over "Like, I actually wrote the post saying I'm done.": "I was ready to quit" already lands the low point, and a turn needs one.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.2 | "My first video got twelve views." | hook "12 views", 0.0–2.2 | chrome word 12 VIEWS |
| 2.4–4.3 | "Three of them were my mom." | callout "Three were my mom", 2.6–4.3 | chip |
| 4.5–7.0 | "I posted every day for four months." | number value "4", text "months, every day", 4.9–7.0 | chip: the figure with its label |
| 7.2–9.3 | "Still under a hundred followers." | nothing | nothing: two chips just played |
| 9.5–10.9 | "I was ready to quit." | emphasis "quit", 9.9–10.9 | chrome word QUIT: the low point |
| 11.1–13.7 | "Then I changed one thing. The first second." | emphasis "one thing", 11.7–13.7 | chrome word ONE THING |
| 13.9–16.5 | "I started every video with the ending." | callout "Start with the ending", 14.0–16.5 | chip: the tip people will save |
| 16.7–19.3 | "The next one did two hundred thousand views." | number value "200K", text "views", with variant scene, 16.7–19.1 | scene: 200K full screen, "views" with it |
| 19.5–22.1 | "I went from ninety followers to eleven thousand." | number value "11K", text "followers", with variant chart, 19.6–22.1 | chart: ninety to eleven thousand |
| 22.3–23.9 | "In one month." | emphasis "one month", 22.3–23.9 | chrome word ONE MONTH |
| 24.1–27.3 | "Follow if you're still at twelve views." | cta "Follow if you're still at 12 views", 24.9–27.3 | scene: the end card, calling back to the hook |

**Finish:** punch_in on every other shot, and a blur into the shot after the 200K scene. Captions on; zooms, emojis and B-roll off; music and sound effects on. 27.6 s.

**Note:** "I cut a joke and a stutter so the story keeps moving. Your 200K gets the full screen, and the ending calls back to your twelve views."

## 3. A contrarian take: "Stop posting every day"

**The take** (one shot, 31 s, walking outside): "Posting every day is killing your channel. I know, I know, everyone says the opposite. I posted daily for a year. My views fell forty percent. Because every video was rushed. Like, every single one. So I went to two videos a week. Each one got three days of work. Views tripled in two months. Quality beats quantity. Every time. Comment two and I'll send you my schedule."

**The draft** had a hook title, three numbers and zooms.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over the first "I know,", a repeat.
3. cut_range over "Like, every single one.": it says the point twice.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.4 | "Posting every day is killing your channel." | hook "Posting every day", 0.0–2.4 | chrome word POSTING: the hook's longest strong word |
| 2.6–4.5 | "I know, everyone says the opposite." | callout "Everyone says the opposite" with variant crowd, 2.7–4.5 | crowd |
| 4.7–7.2 | "I posted daily for a year. My views fell forty percent." | number value "-40%", text "views", with variant scene, 5.9–7.9 | scene: -40% full screen, from "My views fell" |
| 7.4–9.6 | "Because every video was rushed." | emphasis "rushed", 8.4–9.8 | chrome word RUSHED |
| 9.8–12.3 | "So I went to two videos a week." | number value "2", text "videos a week", 10.0–12.3 | chip |
| 12.5–15.0 | "Each one got three days of work." | nothing | nothing: three seconds of face before the chart |
| 15.2–17.8 | "Views tripled in two months." | number value "3x", text "views", with variant chart, 15.3–17.8 | chart: the rise after the fall |
| 18.0–20.6 | "Quality beats quantity. Every time." | emphasis "quality", 18.0–19.6 | chrome word QUALITY: the end card follows, so not a scene |
| 20.8–23.8 | "Comment two and I'll send you my schedule." | cta "Comment two for my schedule", 21.3–23.8 | scene: the end card |

**Finish:** punch_in on every other shot, and a blur into the shot after the -40% scene. Captions on; zooms, emojis and B-roll off; music and sound effects on. 24.1 s.

**Note:** "I cut the repeats. The 40% drop gets the full screen and the rise gets a chart. 'Quality' goes behind you, because the end card comes right after."

## 4. A product pitch, captions already burned in: "Twelve presets"

**The take** (one shot, 27 s; get_frames shows the creator's own captions burned into the footage): "I color graded a thousand videos last year. So I turned my looks into twelve presets. Drop one on your clip and you're done. Seriously, that's it. Import the pack, pick a look, export. It works on your phone and your laptop. Over two thousand editors use it already. It's nineteen dollars. Once. Link in bio. Grab it before Friday."

**The draft** had captions on, a callout on the price, and emojis.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over "Seriously, that's it.": "you're done" already says it.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.3 | "I color graded a thousand videos last year." | hook "1,000 videos", 0.0–2.3 | chrome word 1,000 VIDEOS |
| 2.5–4.6 | "So I turned my looks into twelve presets." | number value "12", text "presets", 2.8–4.6 | chip |
| 4.8–7.2 | "Drop one on your clip and you're done." | emphasis "One drop. Done" with variant scene, 4.8–7.0 | scene: the promise, full screen |
| 7.4–10.0 | "Import the pack, pick a look, export." | nothing | chrome word EXPORT: the look's own beat before the steps |
| 7.4–10.0 | (the same line) | list "How it works", items ["Import", "Pick a look", "Export"], 7.4–10.0 | steps |
| 10.1–12.9 | "It works on your phone and your laptop." | nothing | nothing: the callout on this line carries the point |
| 10.3–12.6 | (the same line) | callout "Phone and laptop", 10.3–12.6 | chip: a chip can share the screen with the chrome word |
| 12.8–15.2 | "Over two thousand editors use it already." | callout "editors use it" with variant crowd, value "2,000", 12.9–15.2 | crowd |
| 15.4–17.9 | "It's nineteen dollars. Once." | nothing | chrome word DOLLARS: the look's own beat |
| 15.4–17.9 | (the same line) | number value "$19", text "once", 15.6–17.9 | chip: the price, not a scene, as the end card is next |
| 18.1–21.6 | "Link in bio. Grab it before Friday." | cta "Link in bio", 19.1–21.6 | scene: the end card |

**Finish:** set_captions enabled false: the footage has its own captions, and Chrome's would stack on them. Everything else still draws. punch_in on every other shot. Zooms, emojis and B-roll off; music and sound effects on. 21.9 s.

**Note:** "Your footage already has captions, so I turned mine off. The pitch builds from the promise to the steps to the price, and the link gets the end card."

## 5. A data explainer: "Rent is eating your paycheck"

**The take** (one shot, 41 s; the creator asked to "make it punchy"): "Rent eats half your paycheck now. Back in, uh, in 2010 it was about a third. Rents went up sixty percent since then. And wages? Wages went up twenty-five percent. One in three renters spends half on rent. Half! Here's how to fight back. Negotiate at renewal. Ask for a longer lease. Or split it with a roommate. That alone saves most people six thousand a year. Follow for more money math."

**The draft** had a hook title and a number on every figure.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over "Back in,", so the line starts on "In 2010".
3. cut_range over "And wages?": the chart asks it.
4. cut_range over "Half!": the crowd shows it.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.3 | "Rent eats half your paycheck now." | hook "Half your paycheck", 0.0–2.3 | chrome word PAYCHECK |
| 2.5–4.9 | "In 2010, it was about a third." | nothing | nothing: the comparison comes next |
| 5.1–7.6 | "Rents went up sixty percent since then." | number value "60%", text "rent since 2010", with variant chart, 5.2–7.6 | chart |
| 7.8–9.4 | "Wages went up twenty-five percent." | emphasis "wages", 7.8–9.4 | chrome word WAGES: marked, or the look would put TWENTY-FIVE behind a chart that shows 25% |
| 7.9–10.2 | (the same line) | number value "25%", text "wages", with variant chart, 7.9–10.2 | chart: rent's rise, then wages', back to back |
| 10.4–12.8 | "One in three renters spends half on rent." | callout "renters" with variant crowd, value "1 in 3", 10.5–12.8 | crowd |
| 13.0–21.3 | the three ways to fight back | list "Fight back", items ["Negotiate", "Longer lease", "Roommate"], 13.6–20.8 | steps: they end where the scene starts |
| 15.7–18.6 | "Ask for a longer lease." | nothing | chrome word LEASE: the look's own |
| 21.0–23.3 | "That alone saves most people six thousand a year." | number value "$6,000", text "a year", with variant scene, 21.4–23.3 | scene: the biggest number, full screen |
| 23.5–26.2 | "Follow for more money math." | nothing | chrome word FOLLOW: the look's own beat |
| 23.5–26.2 | (the same line) | cta "Follow for money math" with variant chip, 23.9–26.2 | chip: a scene just played, so the ask is a chip |

**Finish:** punch_in on every other shot, and a blur into the shot after the $6,000 scene. Captions on; zooms, emojis and B-roll off; music and sound effects on. 26.5 s.

**Note:** "Rent's chart and wages' chart run back to back so the gap shows. The $6,000 gets the full screen, so the follow ask is a chip."

## Premium platform rules (2026-12-26, PR20 review 7.5/10)
- Shared premium enforcement applies to this skill exactly as to all nine templates, AI Decides and Polish/hand edit: hero inside 86% width with 7% margins, head overlap at most 12%, no edge-clipped or repeated ticker text.
- Full-screen takeover at most 0.9s, then subject returns; no frozen empty frame, no ghost crossfade (whip/cut, fade at most 0.12s).
- No duplicated text across hero, card and caption layers; bold bottom karaoke captions, 1-3 words, phone-readable.
- Supporting graphic every 2-3 thoughts (5s cadence), punch-in/camera move on keyword beats, staggered entrances, depth/glow/grain finish.
- Premium SFX on every visible beat: whoosh/riser into landings, impact on keyword, pop/click/tick on graphics, count-up on numbers, music ducked under speech, about -14 LUFS, no clipping or dead air.
- Quality bar: professional-editor grade. A basic flat card, clipped hero or silent graphic is a defect to fix in the renderer, not a style choice.
