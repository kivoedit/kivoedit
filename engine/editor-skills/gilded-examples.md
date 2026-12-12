---
name: gilded-examples
kind: examples
looks: gilded
description: Five more Gilded edits, decision by decision. A how-to, a story with a turn, a contrarian take, a product pitch on footage with captions burned in, and a data explainer.
---

# Gilded: five more example edits

Each example gives the take, the cut, what goes on screen line by line, and the note to the creator. The Draws column is what the look really draws for those graphics on those words, including the cream words it adds itself. Every figure is one the speaker said.

What they share:
- A scene or a page every 5–8 s, the end card counted, never two in a row and never in the first 1.5 s.
- A figure goes in one place: the cream word on the dial, a chart, or a big-number scene.
- The look adds a cream word to each thought that has none marked and no graphic up for most of it. Mark a word where its pick would be weak, or where the line deserves a particular one.

## 1. A how-to: "Thirty books a year"

**The take** (one shot, 31 s, a reading chair): "Okay so. I read thirty books last year. And I'm a slow reader. Like, really slow. Most people quit a book on page forty. Here's my system. Twenty pages before coffee. Audio on every, uh... Audio on every walk. And one rule. Quit bad books fast. That's six hundred pages a month without trying. Do the math. It's thirty books. Follow for one system a week."

**The draft** had a hook title, a list over the system, and emojis.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over "Okay so.": the warm-up.
3. cut_range over "Like, really slow.": the line before already says it.
4. cut_range over the first "Audio on every", a broken take.

Then get_transcript for the new times, and the draft's graphics become the set below: edit_text where one was close, remove_text and add_text where not.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.3 | "I read thirty books last year." | hook "30 books", 0.0–2.3 | cream word 30 BOOKS: a short hook shows as written |
| 2.45–4.2 | "And I'm a slow reader." | nothing | cream word READER: the look's own |
| 4.35–6.9 | "Most people quit a book on page forty." | callout "Most people quit on page 40" with variant crowd, 4.5–6.9 | crowd: the look adds no word while it's up |
| 7.05–14.2 | "Here's my system. Twenty pages before coffee. Audio on every walk. And one rule. Quit bad books fast." | list "My system", items ["20 pages before coffee", "Audio on walks", "Quit bad books fast"], 7.2–14.2 | cards: each dealt when its first strong word is said |
| 14.35–17.3 | "That's six hundred pages a month without trying." | number value "600", text "pages a month", with variant scene, 14.5–16.9 | scene: 600 counting up, full screen |
| 17.45–19.6 | "Do the math. It's thirty books." | number value "30", text "books", 17.5–19.6 | cream word 30: the dial again, calling back to the hook |
| 19.75–22.5 | "Follow for one system a week." | cta "Follow for weekly systems", 20.1–22.5 | scene: the end card |

**Finish:** punch_in on every other shot, and a blur into the shot after the 600 scene. Captions on; zooms, emojis and B-roll off; music and sound effects on. 22.8 s.

**Note:** "I cut the warm-up, an aside and a broken take. Your system deals out card by card as you say it, and the 600 pages get the full screen."

## 2. A story with a turn: "Fired on a Monday"

**The take** (one shot, 34 s, in a car): "I got fired on a Monday. Twenty minutes. One meeting. Done. I cried in the car. Like, ugly crying. That night I wrote down every skill I had. Every single one. People pay for one of them. By Friday I had my first client. Five hundred dollars. A year later I have eleven clients. And I make, um, double my old salary. Getting fired was the best thing that happened to me. Follow if you're starting over."

**The draft** had a hook title, two numbers and zooms.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over "Like, ugly crying.": "I cried in the car" lands the low point, and a turn needs one.
3. cut_range over "Every single one.", a repeat.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.1 | "I got fired on a Monday." | hook "Fired", 0.0–2.1 | cream word FIRED |
| 2.25–4.3 | "Twenty minutes. One meeting. Done." | number value "20", text "minutes, one meeting", 2.3–4.3 | cream word 20: twenty minutes on the dial |
| 4.45–6.4 | "I cried in the car." | emphasis "cried", 4.5–6.4 | cream word CRIED: marked, or the look would pick CAR, too short to show |
| 6.55–9.2 | "That night I wrote down every skill I had." | emphasis "every skill", 6.7–9.2 | cream word EVERY SKILL |
| 9.35–11.4 | "People pay for one of them." | nothing | cream word PEOPLE: the look's own |
| 11.55–15.5 | "By Friday I had my first client. Five hundred dollars." | number value "$500", text "first client, by Friday", with variant scene, 13.6–15.5 | scene: $500 full screen, the turn |
| 15.65–18.6 | "A year later I have eleven clients." | callout "clients" with variant crowd, value "11", 15.8–18.6 | crowd |
| 18.75–21.4 | "And I make double my old salary." | number value "2x", text "my old salary", with variant chart, 18.8–21.4 | chart |
| 21.55–24.4 | "Getting fired was the best thing that happened to me." | emphasis "best thing", 21.7–24.2 | cream word BEST THING: the end card follows, so not a scene |
| 24.55–27.2 | "Follow if you're starting over." | cta "Follow if you're starting over", 24.7–27.2 | scene: the end card |

**Finish:** punch_in on every other shot, and a blur into the shot after the $500 scene. Captions on; zooms, emojis and B-roll off; music and sound effects on. 27.5 s.

**Note:** "I cut the repeats so the story keeps moving. The first $500 gets the full screen, and 'best thing' stands behind you before the end card."

## 3. A contrarian take: "Stop waking up at 5 a.m."

**The take** (one shot, 29 s, a kitchen in the morning): "Stop waking up at five a.m. Seriously. I did it for a whole year. I was exhausted by two p.m. every day. My output dropped, like, thirty percent. So I moved my alarm to seven thirty. I sleep eight hours now. And my best work happens at night. Your peak hours are yours. Find them. Comment your best hour below."

**The draft** had a hook title, three numbers and emojis.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over "Seriously.": the hook lands without it.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.2 | "Stop waking up at five a.m." | hook "5 AM", 0.0–2.2 | cream word 5 AM |
| 2.35–4.2 | "I did it for a whole year." | nothing | cream word YEAR: the look's own |
| 4.35–6.6 | "I was exhausted by two p.m. every day." | nothing | cream word EXHAUSTED: the look's own |
| 6.75–8.8 | "My output dropped thirty percent." | number value "-30%", text "my output", with variant chart, 6.8–8.8 | chart: the bars fall |
| 8.95–11.2 | "So I moved my alarm to seven thirty." | emphasis "seven thirty", 9.0–11.2 | cream word SEVEN THIRTY |
| 11.35–13.2 | "I sleep eight hours now." | number value "8", text "hours of sleep", 11.4–13.2 | cream word 8: on the dial |
| 13.35–15.8 | "And my best work happens at night." | emphasis "Best work at night" with variant scene, 13.4–15.8 | scene: "Best work at" small over NIGHT |
| 15.95–18.3 | "Your peak hours are yours." | nothing | cream word PEAK: the look's own, once the scene has gone |
| 18.45–19.9 | "Find them." | emphasis "find them", 18.5–19.9 | cream word FIND THEM |
| 20.05–22.8 | "Comment your best hour below." | cta "Comment your best hour", 20.2–22.8 | scene: the end card |

**Finish:** punch_in on every other shot, and a blur into the shot after the night scene. Captions on; zooms, emojis and B-roll off; music and sound effects on. 23.1 s.

**Note:** "I cut one word so the hook hits first. The fall in your output gets a chart, the night gets the full screen, and 'find them' stands behind you before the ask."

## 4. A product pitch, captions already burned in: "Plans your week"

**The take** (one shot, 23 s; get_frames shows the creator's own captions burned into the footage): "I built an app that plans your week. In sixty seconds. You type everything you need to do. It finds the time. And it moves things when your day changes. Which, honestly, is the best part. Over three thousand people use it every morning. It's free to start. Link in bio. Try it tonight."

**The draft** had captions on, a callout on the price, and emojis.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over "Which, honestly, is the best part.": the page shows it.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.4 | "I built an app that plans your week." | hook "Your week", 0.0–2.4 | cream word YOUR WEEK |
| 2.55–4.2 | "In sixty seconds." | number value "60", text "seconds", 2.6–4.2 | cream word 60: the dial counts the seconds |
| 4.35–8.4 | "You type everything you need to do. It finds the time." | callout "Type it. Done" with variant page, items ["Type your tasks", "It finds the time"], 4.4–8.4 | page: the app flies over, a row switching on for each |
| 8.55–11.2 | "And it moves things when your day changes." | emphasis "moves things", 8.6–11.2 | cream word MOVES THINGS: marked, as the look's pick would be DAY, too short to show |
| 11.35–14.0 | "Over three thousand people use it every morning." | callout "people every morning" with variant crowd, value "3,000", 11.4–14.0 | crowd |
| 14.15–15.9 | "It's free to start." | callout "Free to start", 14.2–15.9 | chip: the price, not a scene, as the end card is next |
| 16.05–18.6 | "Link in bio. Try it tonight." | cta "Link in bio", 16.2–18.6 | scene: the end card |

**Finish:** set_captions enabled false: the footage has its own captions, and Gilded's would stack on them. Everything else still draws. punch_in on every other shot. Zooms, emojis and B-roll off; music and sound effects on. 18.9 s.

**Note:** "Your footage already has captions, so I turned mine off. The app flies over the screen while you say how it works, and the link gets the end card."

## 5. A data explainer: "144 times a day"

**The take** (one shot, 30 s; the creator asked to "make it feel premium"): "Okay. You check your phone a hundred forty-four times a day. That's once every six minutes you're awake. Over a year, that's, uh, that's thirty-six days on your phone. For Gen Z it's nine hours a day. And it goes up every single year. The fix isn't deleting your apps. Turn your screen to grayscale. Screen time drops by a third. Try it for one week and follow for more."

**The draft** had a hook title and a number on every figure.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over "Okay.": the warm-up.
3. cut_range over the first "that's,", a stutter.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.6 | "You check your phone a hundred forty-four times a day." | number value "144", text "times a day", 0.0–2.6 | cream word 144: the dial counts up from the first frame |
| 2.75–5.0 | "That's once every six minutes you're awake." | callout "Once every 6 minutes", 2.9–5.0 | chip |
| 5.15–7.8 | "Over a year, that's thirty-six days on your phone." | number value "36", text "days a year on your phone", with variant scene, 5.3–7.8 | scene: the biggest number, full screen |
| 7.95–10.2 | "For Gen Z it's nine hours a day." | number value "9 hours", text "a day for Gen Z", 8.1–10.2 | cream word 9 HOURS: in once the scene has gone |
| 10.35–12.6 | "And it goes up every single year." | emphasis "every year", 10.5–12.6 | cream word EVERY YEAR |
| 12.75–15.0 | "The fix isn't deleting your apps." | nothing | cream word DELETING: the look's own |
| 15.15–17.4 | "Turn your screen to grayscale." | callout "Grayscale", 15.3–17.4 | chip: the fix, the word people will save |
| 17.55–20.2 | "Screen time drops by a third." | number value "-33%", text "screen time", with variant chart, 17.6–20.2 | chart: the bars fall |
| 20.35–22.8 | "Try it for one week and follow for more." | cta "Try grayscale for a week", 20.5–22.8 | scene: the end card |

**Finish:** punch_in on every other shot, and a blur into the shot after the 36 scene. Captions on; zooms, emojis and B-roll off; music and sound effects on. 23.1 s.

**Note:** "Every figure counts up as you say it: 144 and 9 hours on the dial, 36 days full screen, the drop as a chart. The fix gets a chip."
