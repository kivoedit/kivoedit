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

## Reference contract

Reference: after-eclipse.mp4. Use close speaker crops against a darkened room. Put a bright electric-blue word band behind and above the head on the strongest phrases. Spoken captions sit in one compact dark rounded bar, with a blue italic highlight only for the current keyword. Cut or punch on the spoken stress; keep the top band and caption bar from covering eyes or repeating the same hero word simultaneously.

## Worked examples

# Pulse: five more example edits

Each example gives the take, the cut, what goes on screen line by line, and the note to the creator. The Draws column is what the look really draws for those graphics on those words, in order: the marquee word it puts on every phrase (a line of two phrases gets two), and each graphic you add. Every figure is one the speaker said.

What they share:
- The marquee runs by itself. Marks steer it only where its own pick would be weak or where a hook names the promise.
- The graphics act the words out: the question is a search bar, the yes or no a toggle, the action a button click, the steps numbered rows, the figure a counter or a chart, the group a crowd.
- One or two scenes plus the end card, never two scenes in a row. When the big line falls just before the end, the ask becomes the pill.

## 1. A how-to: "Plan your week in ten minutes"

**The take** (one shot, 29 s, at a kitchen table): "So, um. Plan your whole week in ten minutes. Every Sunday, before dinner. Step one: dump every task on, on one page. Step two: pick three that actually matter. Step three: give each one a time slot. What about everything else? It waits. Or it goes. Honestly I get more done, I get more done in four days than I used to in seven. Save this for Sunday."

**The draft** had a hook title, a list over the steps and zooms.

**The cut,** in one turn:
1. tighten with max_pause 0.2 and fillers true.
2. cut_range from the start to "Plan": the warm-up.
3. cut_range over the second "on,", a stutter.
4. cut_range from "Honestly" to the second "I get": a retake. The line stays whole.

Then get_transcript for the new times, and the draft's graphics become the set below: edit_text where one was close, remove_text and add_text where not.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.4 | "Plan your whole week in ten minutes." | hook "10 minutes", 0.0–2.4 | marquee 10 MINUTES: the hook as written |
| 2.5–4.4 | "Every Sunday, before dinner." | callout "Every Sunday", 2.6–4.4 | marquee SUNDAY + chip: the live pill, top left |
| 4.5–6.9 | "Step one: dump every task on one page." | list "Sunday plan", items ["Dump it all", "Pick three", "Time slots"], 4.6–11.9 | marquee DUMP + stack: row 01 lights at "dump" |
| 7.0–9.3 | "Step two: pick three that actually matter." | nothing | marquee THREE: row 02 lights at "pick" |
| 9.4–11.9 | "Step three: give each one a time slot." | nothing | marquee TIME: row 03 lights at "time" |
| 12.1–14.1 | "What about everything else?" | callout "What about everything else?" with variant search, 12.05–14.1 | marquee ELSE + search: typed word by word as it's asked |
| 14.3–16.3 | "It waits. Or it goes." | nothing | marquee WAITS: the captions carry it |
| 16.4–19.2 | "I get more done in four days than I used to in seven." | number value "4", text "days, not seven", 16.5–19.2 | marquee FOUR + number + marquee SEVEN: two phrases, the counter between |
| 19.4–21.9 | "Save this for Sunday." | cta "Save this for Sunday", 19.6–21.9 | scene: the end card, its button clicked |

**Finish:** punch_in on every other shot. Captions on; zooms, emojis and B-roll off; music and sound effects on. 22.2 s.

**Note:** "I cut the warm-up and a retake. Your three steps light up as you say them, and your question types itself out."

## 2. A story with a turn: "Thirty rejections"

**The take** (one shot, 31 s, on a couch): "I got rejected thirty times in one month. Every agency said the same thing. Not enough experience. Which, like, how do I get experience? So I stopped applying. I built a portfolio of ten fake projects instead. Then I sent it to one studio. Just one. They called me the next morning. I got the job, at double my old salary. Stop asking. Start showing. Follow for the portfolio template."

**The draft** had a hook title, a number and emojis.

**The cut,** in one turn:
1. tighten with max_pause 0.2 and fillers true.
2. cut_range over "Which, like, how do I get experience?": the point lands without it.
3. cut_range over "Just one.": "one studio" already says it, and the turn comes sooner.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.2 | "I got rejected thirty times in one month." | hook "30 rejections", 0.0–2.2 | marquee REJECTIONS: the hook is over 12 characters, so its longest word |
| 2.4–4.5 | "Every agency said the same thing." | callout "Every agency said no" with variant crowd, 2.4–4.5 | marquee AGENCY + crowd |
| 4.7–6.4 | "Not enough experience." | callout "Not enough experience", 4.7–6.4 | marquee EXPERIENCE + chip: the verdict in the pill |
| 6.5–8.7 | "So I stopped applying." | callout "Stop applying" with variant toggle, 6.6–8.7 | marquee APPLYING + toggle: it flips on at "applying" |
| 8.8–11.4 | "I built a portfolio of ten fake projects instead." | number value "10", text "fake projects", 8.9–11.4 | marquee PROJECTS + number |
| 11.6–13.6 | "Then I sent it to one studio." | callout "Send to one studio" with variant click, 11.6–13.6 | marquee STUDIO + click: the cursor clicks at "studio" |
| 13.8–15.6 | "They called me the next morning." | emphasis "next morning", 13.75–15.6 | marquee NEXT MORNING: the turn, marked |
| 15.8–18.3 | "I got the job, at double my old salary." | number value "2x", text "salary", with variant chart, 15.8–18.3 | marquee SALARY + chart: the pulse climbs to 2x |
| 18.4–20.6 | "Stop asking. Start showing." | emphasis "showing", 18.45–20.6 | marquee SHOWING: marked, so "asking" doesn't win |
| 20.8–23.3 | "Follow for the portfolio template." | cta "Follow for the template", 20.9–23.3 | scene: the end card |

**Finish:** punch_in on every other shot, and a zoom into the shot after "studio". Captions on; zooms, emojis and B-roll off; music and sound effects on. 23.6 s.

**Note:** "I cut an aside so the turn comes sooner. The click on 'studio' is the moment it changes, and the next morning gets the big word."

## 3. A contrarian take: "To-do lists make you slower"

**The take** (one shot, 30 s, at a desk): "Your to-do list is making you slower. I know. Everyone swears by them. I did too. But a list has no order, so you pick the easy stuff. Is it urgent or is it easy? Easy wins. Every time. Use a calendar instead. Every task gets a time. My output went up forty percent in a month. Forty percent. Lists are wishes. Calendars are plans. Comment calendar for my setup."

**The draft** had a hook title, a number and a list.

**The cut,** in one turn:
1. tighten with max_pause 0.2 and fillers true.
2. cut_range over "I did too.": it slows the opener.
3. cut_range over the second "Forty percent.": the chart says it twice already.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.3 | "Your to-do list is making you slower." | hook "To-do lists", 0.0–2.3 | marquee TO-DO LISTS |
| 2.5–4.6 | "I know. Everyone swears by them." | callout "Everyone swears by them" with variant crowd, 2.6–4.6 | marquee SWEARS + crowd |
| 4.8–7.4 | "But a list has no order, so you pick the easy stuff." | nothing | marquee ORDER + marquee EASY: two phrases, two words |
| 7.5–9.6 | "Is it urgent or is it easy?" | callout "Urgent or easy?" with variant search, 7.6–9.6 | marquee URGENT + search: each word typed as it's said |
| 9.8–11.2 | "Easy wins. Every time." | emphasis "Easy wins", 9.75–11.2 | marquee EASY WINS: the answer, marked |
| 11.3–13.9 | "Use a calendar instead. Every task gets a time." | callout "Use a calendar" with variant click, 11.4–13.9 | marquee CALENDAR + click |
| 14.1–16.6 | "My output went up forty percent in a month." | number value "40%", text "more output", with variant chart, 14.1–16.6 | marquee MONTH + chart: "forty percent" said in words, so the pick is "month" |
| 16.8–18.6 | "Lists are wishes." | emphasis "Lists are wishes" with variant scene, 16.75–18.6 | scene: the line to screenshot |
| 18.8–20.4 | "Calendars are plans." | nothing | marquee PLANS: in as the scene goes |
| 20.6–23.1 | "Comment calendar for my setup." | cta "Comment calendar" with variant chip, 20.6–23.1 | marquee CALENDAR + chip: a scene just played, so the ask is the pill |

**Finish:** punch_in on every other shot, and a blur into the shot after the scene. Captions on; zooms, emojis and B-roll off; music and sound effects on. 23.4 s.

**Note:** "I cut two repeats. Your question types itself, the calendar gets clicked, and 'Lists are wishes' gets the full screen."

## 4. A product pitch, captions burned in: "Murmur"

**The take** (one shot, 26 s, phone in hand; the footage already has captions burned in): "I talk to my phone and it writes my to-do list. It's an app called Murmur. Hold the button, say what's on your mind. It turns it into tasks, with, uh, with dates. Does it work offline? Yes. Over fifty thousand people use it every day. It's free for the first month. Link in bio. Try it tonight."

**The draft** had a hook title, three callouts and captions on.

**The cut,** in one turn:
1. tighten with max_pause 0.2 and fillers true.
2. cut_range over "with, uh,": a stutter.
3. set_finish with captions false: the footage has its own, and the look's would double them.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.4 | "I talk to my phone and it writes my to-do list." | hook "Talk, get tasks", 0.0–2.4 | marquee TASKS + marquee LIST: the hook's word, then the look's on the next phrase |
| 2.5–4.5 | "It's an app called Murmur." | callout "Murmur", 2.6–4.5 | marquee MURMUR + chip: the name in the pill |
| 4.7–6.9 | "Hold the button, say what's on your mind." | list "How it works", items ["Hold", "Say it", "Get tasks"], 4.7–9.4 | marquee HOLD + stack |
| 7.0–9.4 | "It turns it into tasks, with dates." | nothing | marquee DATES: row 03 lights at "tasks" |
| 9.6–11.6 | "Does it work offline?" | callout "Works offline" with variant toggle, 9.6–12.9 | marquee OFFLINE + toggle: it flips on at "offline" and stays on through "Yes" |
| 11.8–12.9 | "Yes." | nothing | marquee YES |
| 13.1–15.6 | "Over fifty thousand people use it every day." | callout "people use it daily" with variant crowd, value "50K", 13.1–15.6 | marquee PEOPLE + crowd |
| 15.8–18.2 | "It's free for the first month." | callout "Free first month" with variant click, 15.8–18.2 | marquee MONTH + click: the button clicked at "month" |
| 18.4–21.3 | "Link in bio. Try it tonight." | cta "Link in bio", 18.5–21.3 | scene: the end card |

**Finish:** punch_in on every other shot. Captions off (burned in); zooms, emojis and B-roll off; music and sound effects on. 21.6 s.

**Note:** "Your video has captions already, so I left ours off. The offline switch flips as you ask, and the free month gets clicked."

## 5. A data explainer: "Streaming costs more than cable"

**The take** (one shot, 30 s, in front of a TV): "Streaming now costs more than cable did. In 2019, one service was eight dollars. Today the average home pays sixty-one. For four services, watched maybe twice a week. How much do you actually watch? Be honest. Most people use one service for ninety percent of it. So rotate. One service a month, cancel the rest. That's over five hundred dollars a year back. Follow for more money math."

**The draft** had a hook title and two numbers.

**The cut,** in one turn:
1. tighten with max_pause 0.2 and fillers true.
2. cut_range over "Be honest.": the question works alone.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.4 | "Streaming now costs more than cable did." | hook "More than cable", 0.0–2.4 | marquee CABLE |
| 2.5–5.0 | "In 2019, one service was eight dollars." | number value "$8", text "in 2019", 2.7–5.0 | marquee 2019 + number: a figure leads the pick |
| 5.2–7.6 | "Today the average home pays sixty-one." | number value "$61", text "a month today", with variant chart, 5.2–7.6 | marquee SIXTY-ONE + chart: the climb from $8 |
| 7.8–10.2 | "For four services, watched maybe twice a week." | number value "4", text "services", with variant chip, 7.8–10.2 | marquee WEEK + chip: the figure in the pill |
| 10.3–12.4 | "How much do you actually watch?" | callout "How much do you watch?" with variant search, 10.4–12.4 | marquee WATCH + search: "actually" isn't in it, so it's skipped |
| 12.6–15.3 | "Most people use one service for ninety percent of it." | callout "of it on one service" with variant crowd, value "90%", 12.6–15.3 | marquee SERVICE + crowd + marquee PERCENT |
| 15.4–18.2 | "So rotate. One service a month, cancel the rest." | list "Rotate", items ["One a month", "Cancel the rest"], 15.5–18.2 | marquee CANCEL + stack |
| 18.4–20.9 | "That's over five hundred dollars a year back." | number value "$500", text "a year back", with variant scene, 18.4–20.9 | scene: $500 counting up full screen |
| 21.1–23.7 | "Follow for more money math." | cta "Follow for money math" with variant chip, 21.1–23.7 | chip + marquee FOLLOW: the pill first, the word as the scene clears |

**Finish:** punch_in on every other shot, and a zoom into the shot after the $500 scene. Captions on; zooms, emojis and B-roll off; music and sound effects on. 24 s.

**Note:** "Every number is yours: $8, $61, 90% and $500. The price climbs on a pulse line, and the money back gets the full screen."

## Premium platform rules (2026-12-26, PR20 review 7.5/10)
- Shared premium enforcement applies to this skill exactly as to all nine templates, AI Decides and Polish/hand edit: hero inside 86% width with 7% margins, head overlap at most 12%, no edge-clipped or repeated ticker text.
- Full-screen takeover at most 0.9s, then subject returns; no frozen empty frame, no ghost crossfade (whip/cut, fade at most 0.12s).
- No duplicated text across hero, card and caption layers; bold bottom karaoke captions, 1-3 words, phone-readable.
- Supporting graphic every 2-3 thoughts (5s cadence), punch-in/camera move on keyword beats, staggered entrances, depth/glow/grain finish.
- Premium SFX on every visible beat: whoosh/riser into landings, impact on keyword, pop/click/tick on graphics, count-up on numbers, music ducked under speech, about -14 LUFS, no clipping or dead air.
- Quality bar: professional-editor grade. A basic flat card, clipped hero or silent graphic is a defect to fix in the renderer, not a style choice.
