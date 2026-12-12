---
name: chrome-examples
kind: examples
looks: chrome
description: Five more Chrome edits, decision by decision. A how-to, a story with a turn, a contrarian take, a product pitch on footage with captions burned in, and a data explainer.
---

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
| 7.4–10.0 | "Import the pack, pick a look, export." | list "How it works", items ["Import", "Pick a look", "Export"], 7.4–10.0 | steps |
| 10.1–12.9 | "It works on your phone and your laptop." | nothing | chrome word LAPTOP: the look's own, as nothing is marked within 6 s |
| 10.3–12.6 | (the same line) | callout "Phone and laptop", 10.3–12.6 | chip: a chip can share the screen with the chrome word |
| 12.8–15.2 | "Over two thousand editors use it already." | callout "editors use it" with variant crowd, value "2,000", 12.9–15.2 | crowd |
| 15.4–17.9 | "It's nineteen dollars. Once." | number value "$19", text "once", 15.6–17.9 | chip: the price, not a scene, as the end card is next |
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
| 23.5–26.2 | "Follow for more money math." | cta "Follow for money math" with variant chip, 23.9–26.2 | chip: a scene just played, so the ask is a chip |

**Finish:** punch_in on every other shot, and a blur into the shot after the $6,000 scene. Captions on; zooms, emojis and B-roll off; music and sound effects on. 26.5 s.

**Note:** "Rent's chart and wages' chart run back to back so the gap shows. The $6,000 gets the full screen, so the follow ask is a chip."
