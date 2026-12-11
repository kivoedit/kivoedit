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
- **The chrome word:** a big condensed silver word behind the speaker (they're cut out), with thin lines drawing around it. It appears on the hook and on key phrases, not on every phrase.
- **Captions:** the look draws its own small captions low: 1–4 words, all caps, with the accent word in italic serif. Keep captions on, and leave their style to the look.
- **Glass chip:** a small glass notification card with a short title.
- **Scene:** a full-screen dark ribbed scene with a stacked headline, a big condensed line plus an italic serif line, and optionally a big number. While it's up the speaker is hidden, so it acts as a cutaway. The voice carries on underneath.
- **Crowd:** people icons, one lit up, joined by thin lines.
- **Steps:** a glass slider whose knob moves through the items as they're said.
- **Chart:** a glass card with a line drawing up to the value, or down when the value starts with "-".

What each graphic becomes:

| You add | It draws |
|---|---|
| any graphic with variant scene | a scene (never before 1.5 s) |
| hook | the chrome word, on the hook's key word |
| emphasis | the chrome word: its text is the word |
| callout | a chip, or a crowd with variant crowd |
| number | a chart with variant chart, otherwise a chip with the figure |
| list | steps |
| cta | a scene: the end card |

## 2. Graphics kit: line kind → graphic

| What the line does | Add | Notes |
|---|---|---|
| The opening promise (first 1–3 s) | hook, text = the promise in 6 words or fewer | The chrome word lands on its key word, with the face on screen. |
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

The raw take (38 s) is about saving money. After the cut (tighten max_pause 0.25 with fillers; cut_range on a repeated sentence), it runs 29 s:

| Time | Line | Add |
|---|---|---|
| 0.0–2.2 | "You're losing money every single month." | hook "Losing money every month", 0.0–2.2: the chrome word "MONEY" behind the face |
| 2.2–4.0 | "Not on rent. On subscriptions." | emphasis "subscriptions", 2.6–4.0 |
| 4.0–6.8 | "The average person pays for twelve of them." | number value "12", text "subscriptions", 4.6–6.8 |
| 6.8–9.0 | "And forgets about half." | scene: emphasis "Forget about half" with variant scene, 6.8–8.8 |
| 9.0–12.5 | "Most people never check their statements." | callout "Never check statements" with variant crowd, 9.4–12.4 |
| 12.5–18.0 | "Here's what I do. First, list them. Then cancel two. Then set a reminder." | list "My system", items ["List them", "Cancel two", "Set a reminder"], 12.8–18.0 |
| 18.0–21.5 | "Last year that saved me four hundred dollars." | number value "$400" with variant chart, 18.4–21.5 |
| 21.5–24.5 | "That's a flight. For free." | emphasis "flight", 21.8–23.4 |
| 24.5–29.0 | "Follow for one money fix a day." | cta "Follow for daily money fixes" (scene), 26.6–29.0 |

Motion:
- set_shot punch_in on every other shot;
- set_shot transition blur on the shots right after 8.8 s and 26.6 s.

Finish:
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
