---
name: glass-examples
kind: examples
looks: glass
description: Five more Glass edits, decision by decision. A how-to, a story with a turn, a contrarian take, a product pitch on footage with captions burned in, and a data explainer.
---

# Glass: five more example edits

Each example gives the take, the cut, what goes on screen line by line, and the note to the creator. The Draws column is what the look really draws for those graphics on those words, in order: the italic word behind the head (yours, or one the look picks itself), and each graphic in front. Every figure is one the speaker said.

What they share:
- A graphic in front on most lines, one at a time. The italic word sits on the lines that turn on a word, about one every 4–6 s.
- The graphics act the words out: the question is a search bar, the yes or no a toggle, the action a button click, the list numbered cards, the routine a checklist, the figure a count-up or a chart, the group a crowd.
- One or two scenes plus the end card, never two scenes in a row. When the big line falls just before the end, the ask becomes a button click.

## 1. A how-to: "Read twenty books a year"

**The take** (one shot, 27 s, on a reading chair): "Okay so. Here's how I read twenty books a year. Without ever finding time to read. First, keep a book where your phone usually is. Second, read one page before any, uh, any screen. Third, stop books you don't love. Seriously. That last one doubled what I finish. What should you read first? Something you'd read for fun. Follow for my list of twenty."

**The draft** had a hook title, a list and a number.

**The cut,** in one turn:
1. tighten with max_pause 0.3 and fillers true.
2. cut_range from the start to "Here's": the warm-up.
3. cut_range over "any, uh,": a stutter.
4. cut_range over "Seriously.": the point lands without it.

Then get_transcript for the new times, and the draft's graphics become the set below: edit_text where one was close, remove_text and add_text where not.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.3 | "Here's how I read twenty books a year." | hook "20 books", 0.0–2.3 | italic word 20 books: the hook as written |
| 2.5–4.4 | "Without ever finding time to read." | callout "No time needed", 2.6–4.4 | card: on the right |
| 4.5–7.0 | "First, keep a book where your phone usually is." | list "Read more", items ["Book by your phone", "One page first", "Stop bad books"], with variant steps, 4.6–11.8 | steps: row 1 ticks at "book" |
| 7.2–9.4 | "Second, read one page before any screen." | nothing | nothing: row 2 ticks at "one" |
| 9.6–11.8 | "Third, stop books you don't love." | nothing | nothing: row 3 ticks at "stop" |
| 11.9–14.4 | "That last one doubled what I finish." | number value "2x", text "books finished", with variant chart, 12.0–14.4 | chart: the line climbs to 2x |
| 14.6–16.8 | "What should you read first?" | callout "What should you read first?" with variant search, 14.6–16.8 | search: typed word by word as it's asked |
| 16.9–19.2 | "Something you'd read for fun." | emphasis "for fun", 17.0–19.2 | italic word for fun: "you'd read" over it |
| 19.4–22.0 | "Follow for my list of twenty." | cta "Follow for my list", 19.5–22.0 | scene: the end card, its "Follow" button clicked |

**Finish:** a blur into the shot after "doubled". Captions on; zooms, emojis and B-roll off; music and sound effects on. 22.3 s.

**Note:** "I cut the warm-up and two asides. Your three rules tick off as you say them, and your question types itself out."

## 2. A story with a turn: "I quit my job to travel"

**The take** (one shot, 30 s, on a balcony): "A year ago I quit my job to travel. Everyone said I was being reckless. Like, everyone. I had savings for six months. Month four, the money was almost gone. So I started editing videos for other travelers. Five clients became thirty. Now I work from anywhere. Was it reckless? Maybe. Was it worth it? Yes. Follow for the next chapter."

**The draft** had a hook title, two numbers and emojis.

**The cut,** in one turn:
1. tighten with max_pause 0.3 and fillers true.
2. cut_range over "Like, everyone.": the crowd says it.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.2 | "A year ago I quit my job to travel." | hook "Quit to travel", 0.0–2.2 | italic word travel: the hook's longest word, "my job to" over it |
| 2.4–4.4 | "Everyone said I was being reckless." | callout "Everyone said reckless" with variant crowd, 2.4–4.4 | crowd |
| 4.5–6.6 | "I had savings for six months." | number value "6", text "months of savings", 4.6–6.6 | number: a count-up card |
| 6.8–9.0 | "Month four, the money was almost gone." | emphasis "Almost gone" with variant scene, 6.8–9.0 | scene: "Almost gone" in big italic |
| 9.2–11.4 | "So I started editing videos for other travelers." | callout "Editing for travelers", 9.2–11.4 | card: the turn |
| 11.6–13.6 | "Five clients became thirty." | number value "30", text "clients", with variant chart, 11.6–13.6 | chart: the line climbs to 30 |
| 13.8–16.0 | "Now I work from anywhere." | emphasis "anywhere", 13.75–16.0 | italic word anywhere: "I work from" over it |
| 16.1–18.4 | "Was it reckless? Maybe." | nothing | nothing: the pause before the answer |
| 18.6–20.4 | "Was it worth it? Yes." | callout "Worth it" with variant toggle, 18.55–20.4 | toggle: it flips on at "worth" |
| 20.6–23.2 | "Follow for the next chapter." | cta "Follow for the next chapter", 20.7–23.2 | scene: the end card |

**Finish:** a blur into the shot after the "Almost gone" scene. Captions on; zooms, emojis and B-roll off; music and sound effects on. 23.5 s.

**Note:** "I cut one aside. The low point gets the full screen, your clients climb on a chart, and the answer flips a switch."

## 3. A contrarian take: "Stop meal prepping on Sundays"

**The take** (one shot, 28 s, in a kitchen): "Stop meal prepping on Sundays. By Wednesday, nobody wants that chicken. Nobody. Most people throw out a third of it. Prep ingredients, not meals. Chop, cook a grain, make one sauce. Then mix them fresh every night. Ten minutes, and it's a new dinner. Same work. No waste. Comment prep and I'll send my list."

**The draft** had a hook title, a list and a number.

**The cut,** in one turn:
1. tighten with max_pause 0.3 and fillers true.
2. cut_range over the second "Nobody.": a repeat.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.3 | "Stop meal prepping on Sundays." | hook "Stop meal prepping", 0.0–2.3 | italic word prepping: "Stop meal" over it |
| 2.5–4.6 | "By Wednesday, nobody wants that chicken." | nothing | nothing: the captions carry it |
| 4.8–7.0 | "Most people throw out a third of it." | callout "throw out a third" with variant crowd, value "1 in 3", 4.8–7.0 | crowd |
| 7.2–9.6 | "Prep ingredients, not meals." | emphasis "Ingredients, not meals" with variant scene, 7.2–9.6 | scene: the claim to screenshot |
| 9.8–12.2 | "Chop, cook a grain, make one sauce." | list "Prep", items ["Chop", "Cook a grain", "One sauce"], 9.8–12.2 | stack: a card for each move |
| 12.3–14.6 | "Then mix them fresh every night." | callout "Mix fresh every night", 12.4–14.6 | card |
| 14.8–17.0 | "Ten minutes, and it's a new dinner." | number value "10", text "minutes a night", 14.8–17.0 | italic word dinner + number: the look's own word on the payoff, then the count-up |
| 17.1–19.6 | "Same work. No waste." | callout "No waste" with variant toggle, 17.2–19.6 | toggle: it flips on at "waste" |
| 19.8–22.3 | "Comment prep and I'll send my list." | cta "Comment prep" with variant click, 19.9–22.3 | click: a scene played at 7 s, so the ask is a button, clicked |

**Finish:** a blur into the shot after the scene. Captions on; zooms, emojis and B-roll off; music and sound effects on. 22.6 s.

**Note:** "I cut a repeat. Your claim gets the full screen, the three moves stack up as cards, and 'No waste' flips on."

## 4. A product pitch, captions burned in: "Lumen One"

**The take** (one shot, 25 s, at a desk at night; the footage already has captions burned in): "This lamp changed how I work at night. It's called Lumen One. It shifts from cool light to warm as the evening goes. Does it need an app? It doesn't. Tap once for focus, twice for, um, twice for reading. Twelve thousand people backed it in a week. It ships in March. Link in bio for the early price."

**The draft** had a hook title, two callouts and captions on.

**The cut,** in one turn:
1. tighten with max_pause 0.3 and fillers true.
2. cut_range over "twice for, um,": a retake.
3. set_finish with captions false: the footage has its own, and the look's would double them.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.4 | "This lamp changed how I work at night." | hook "Work at night", 0.0–2.4 | italic word night: "I work at" over it |
| 2.5–4.6 | "It's called Lumen One." | callout "Lumen One" with variant chip, 2.6–4.6 | chip: the name in the glass pill |
| 4.8–7.2 | "It shifts from cool light to warm as the evening goes." | callout "Cool to warm", 4.8–7.2 | card + italic word evening: the card, then the look's own word as "evening" comes |
| 7.3–9.4 | "Does it need an app?" | callout "Does it need an app?" with variant search, 7.4–9.4 | search |
| 9.6–10.8 | "It doesn't." | nothing | nothing: the answer is the pause |
| 10.9–13.4 | "Tap once for focus, twice for reading." | callout "Tap for focus" with variant click, 11.0–13.4 | click: the cursor clicks at "focus" |
| 13.6–16.0 | "Twelve thousand people backed it in a week." | callout "backed it in a week" with variant crowd, value "12,000", 13.6–16.0 | crowd |
| 16.1–18.6 | "It ships in March." | emphasis "March", 16.2–18.6 | italic word march: "It ships in" over it |
| 18.8–21.4 | "Link in bio for the early price." | cta "Link in bio", 18.9–21.4 | scene: the end card, a round button clicked |

**Finish:** no punch-ins (a calm product shot). Captions off (burned in); zooms, emojis and B-roll off; music and sound effects on. 21.7 s.

**Note:** "Your video has captions already, so I left ours off. The search answers itself, your tap gets clicked, and March gets the big word."

## 5. A data explainer: "Our phones in numbers"

**The take** (one shot, 29 s, on a sofa, phone in hand): "We spend four and a half hours a day on our phones. That's sixty-eight days a year. Sixty-eight. Most of it in sessions under two minutes. We unlock our phones ninety-six times a day. Is it the apps, or is it us? Turn off every notification that isn't a person. People who did cut their screen time by a third. That's three weeks of your year back. Follow for the settings I use."

**The draft** had a hook title and three numbers.

**The cut,** in one turn:
1. tighten with max_pause 0.3 and fillers true.
2. cut_range over the second "Sixty-eight.": the scene counts it.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.4 | "We spend four and a half hours a day on our phones." | hook "4.5 hours", 0.0–2.4 | italic word 4.5 hours: the figure as written |
| 2.5–4.8 | "That's sixty-eight days a year." | number value "68", text "days a year", with variant scene, 2.6–4.8 | scene: 68 counting up full screen |
| 5.0–7.4 | "Most of it in sessions under two minutes." | number value "2", text "minutes a session", 5.0–7.4 | number: a count-up card |
| 7.5–9.8 | "We unlock our phones ninety-six times a day." | number value "96", text "unlocks a day", with variant chart, 7.6–9.8 | chart: the look leaves "ninety-six" to the chart |
| 9.9–12.4 | "Is it the apps, or is it us?" | callout "Apps or us?" with variant toggle, 10.0–12.4 | toggle: it flips at "apps" |
| 12.6–15.0 | "Turn off every notification that isn't a person." | callout "Only people can notify", 12.6–15.0 | card: the rule |
| 15.2–17.6 | "People who did cut their screen time by a third." | number value "-33%", text "screen time", with variant chart, 15.2–17.6 | chart: the line falls |
| 17.8–20.2 | "That's three weeks of your year back." | emphasis "three weeks", 17.8–20.2 | italic word three weeks: "That's" over it |
| 20.4–23.0 | "Follow for the settings I use." | cta "Follow for my settings", 20.5–23.0 | scene: the end card, its "Follow" button clicked |

**Finish:** a blur into the shot after the 68 scene. Captions on; zooms, emojis and B-roll off; music and sound effects on. 23.3 s.

**Note:** "Every number is yours: 4.5 hours, 68 days, 96 unlocks and a third less. Your unlocks climb, your screen time falls, and the three weeks back get the big word."
