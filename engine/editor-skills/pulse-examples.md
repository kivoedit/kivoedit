---
name: pulse-examples
kind: examples
looks: pulse
description: Five more Pulse edits, decision by decision. A how-to, a story with a turn, a contrarian take, a product pitch on footage with captions burned in, and a data explainer.
---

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
