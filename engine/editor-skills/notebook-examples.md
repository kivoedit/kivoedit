---
name: notebook-examples
kind: examples
looks: notebook
description: Five more Notebook edits, decision by decision. A how-to, an interview answer, a comparison, a product walkthrough and a data explainer.
---

# Notebook: five more example edits

Each example gives the take, the cut, what goes on screen line by line, and the note to the creator. The Draws column is what the look really draws on those words: the graphic, or the type it builds when no graphic is up. Every figure and name is one the speaker said or the creator gave.

What they share:
- The type builds the lines no graphic covers (one squeezed between two graphics is skipped), and the lines under a label. A graphic goes where a line has something to show.
- At most two full pages plus the end page, never two in a row.
- A figure goes in one place only: the title, a counter, a chart or a full page.
- Stack items start with a word the speaker says, so each card lands on it.

## 1. A how-to: "Cold brew at home"

**The take** (one shot, 31 s, a kitchen counter): "Okay, so. You're paying six dollars for cold brew. You can make it for fifty cents. Here's how. Step one, grind your coffee coarse. Like, really coarse. Step two, add cold water. Four cups to every cup of coffee. Step three, wait twelve hours. In the fridge. Why not just pour hot coffee over ice? Because hot coffee turns, uh, hot coffee turns bitter as it cools. Cold brew stays smooth, and it keeps for a whole week. Save this for your next coffee run."

**The draft** had a hook title, a list over the steps, and a number on the price.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range from the start to "You're": the warm-up.
3. cut_range over "Like, really coarse.": it repeats the step.
4. cut_range over the first "hot coffee turns", a broken take.

Then get_transcript for the new times, and the draft's graphics become the set below: edit_text where one was close, remove_text and add_text where not.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.2 | "You're paying six dollars for cold brew." | hook "Paying six dollars for cold brew", 0.0–2.2 | title: built as it's said, "dollars" circled |
| 2.35–4.3 | "You can make it for fifty cents." | list "Cold brew", items ["Café $6", "Home 50¢"], with variant versus, 2.4–4.3 | versus: the two prices side by side |
| 4.45–5.3 | "Here's how." | nothing | nothing: the stack is about to come in |
| 5.45–13.4 | the three steps | list "Three steps", items ["Grind coarse", "Add cold water", "Wait 12 hours"], 5.0–13.4 | stack: it comes in a second before "grind", and each card lands as its step is said |
| 13.55–15.8 | "Why not just pour hot coffee over ice?" | callout "Why not hot coffee over ice?", 13.6–15.8 | search bar: the question types itself |
| 15.95–18.2 | "Because hot coffee turns bitter as it cools." | callout "Hot coffee turns bitter", 16.0–18.2 | label: an arrow to you and a loop round your face, the type building the line beside it with "coffee" highlighted |
| 18.35–20.9 | "Cold brew stays smooth, and it keeps for a whole week." | emphasis "smooth", 18.6–20.4 | word: "smooth" huge, with a highlighter |
| 21.05–23.6 | "Save this for your next coffee run." | cta "Save this for your next coffee run", 21.2–23.6 | end page |

**Finish:** plain shots and cuts. Captions on; zooms, emojis and B-roll off; music and sound effects on. 23.9 s.

**Note:** "I cut the warm-up, a repeat and a broken take. The prices face off first, each step lands as you say it, and the question types itself before you answer it."

## 2. An interview answer: "Talk to customers first"

**The take** (two cameras, 33 s, a podcast; the creator's message names the guest, Dana Reyes, a founder): host: "So, Dana. What would you tell a first-time founder?" Dana: "Talk to customers before you write any code. Honestly. My first company, I spent a year building in secret. We launched to, um, crickets. Eighty percent of what we built never got used. So the second time, I did the opposite. Fifty customer calls before a single line of code. That company sold for twelve million. The calls are the product. Everything else is typing."

**The draft** had the question as a title and a number on the sale.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over "So, Dana.": the question stands without it, and the label names her.
3. cut_range over "Honestly.".

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.4 | "What would you tell a first-time founder?" (the host) | callout "What would you tell a first-time founder?", 0.1–2.4 | search bar: the host's question types itself |
| 2.55–4.8 | "Talk to customers before you write any code." | callout "Dana Reyes, founder", 2.7–4.8 | label: her name by the card, a loop round her face, while the type builds her answer |
| 4.95–7.4 | "My first company, I spent a year building in secret." | nothing | the type, in two phrases: "company" in the serif, then "I spent a year building in" small and grey, "secret" highlighted |
| 7.55–9.0 | "We launched to crickets." | emphasis "crickets", 7.8–9.0 | word |
| 9.15–11.8 | "Eighty percent of what we built never got used." | number value "80%", text "never got used", 9.3–11.8 | counter |
| 11.95–16.7 | "So the second time, I did the opposite. Fifty customer calls before a single line of code." | list "First vs second", items ["A year in secret", "50 calls first"], with variant versus, 12.2–16.7 | versus: the first card at once, the second as "calls" is said |
| 16.85–19.2 | "That company sold for twelve million." | number value "$12M", text "sold for", with variant scene, 16.9–19.2 | page: $12M huge, counting up, "sold for" under it, the card off the page |
| 19.35–21.4 | "The calls are the product." | nothing | the type: "product" in the serif, circled |
| 21.55–23.4 | "Everything else is typing." | emphasis "typing", 21.8–23.4 | word |

**Finish:** plain shots and cuts; the card shows whichever camera is cut in. Captions on; zooms, emojis and B-roll off; music off for a conversation, sound effects on. 23.7 s.

**Note:** "I cut the warm-up and an aside. Your question types itself, Dana's name sits by her, and the sale gets the whole page."

## 3. A comparison: "Renting vs buying"

**The take** (one shot, 34 s, a living room): "Renting is not throwing money away. I know. I know. Everyone told me to buy at twenty-five. Buying here costs about 2,800 a month. Renting the same flat costs 1,900. I invest the 900 difference every month. In five years that grew to 68,000. Most friends who bought have less than that saved. Um, so which one actually wins? It depends on how long you stay. Under five years, renting usually wins. Follow for the rest of the math."

**The draft** had a hook title, three numbers and a crowd on "everyone".

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over "I know. I know.".

Then get_transcript for the new times. The crowd goes: the line reads better as type, and the reel has graphics enough.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.3 | "Renting is not throwing money away." | hook "Renting is not throwing money away", 0.0–2.3 | title: "throwing" circled |
| 2.45–4.6 | "Everyone told me to buy at twenty-five." | nothing | the type: "Everyone told me to buy at" small and grey, "twenty-five" in the serif, underlined |
| 4.75–9.8 | "Buying here costs about 2,800 a month. Renting the same flat costs 1,900." | list "A month here", items ["Buy $2,800", "Rent $1,900"], with variant versus, 4.8–9.8 | versus: each card lands as "buying" and "renting" are said |
| 9.95–12.6 | "I invest the 900 difference every month." | number value "$900", text "invested a month", 10.1–12.6 | counter |
| 12.75–15.2 | "In five years that grew to 68,000." | number value "$68K", text "in five years", with variant chart, 12.9–15.2 | chart: it grew, so the line rises |
| 15.35–17.6 | "Most friends who bought have less than that saved." | nothing | the type: "Most friends who bought have less than that" small and grey, "saved" in the serif |
| 17.75–19.9 | "So which one actually wins?" | callout "Which one actually wins?", 17.8–19.9 | search bar |
| 20.05–22.6 | "It depends on how long you stay." | emphasis "It depends" with variant scene, 20.1–22.6 | page: "It depends" huge, the turn of the argument |
| 22.75–25.2 | "Under five years, renting usually wins." | nothing | the type, as the card comes back: "renting" highlighted |
| 25.35–27.9 | "Follow for the rest of the math." | cta "Follow for the rest of the math", 25.5–27.9 | end page |

**Finish:** plain shots and cuts. Captions on; zooms, emojis and B-roll off; music and sound effects on. 28.2 s.

**Note:** "I cut the 'I know' and a filler. The two monthly costs face off as you say them, the 68K climbs on a chart, and 'it depends' gets the page before your answer."

## 4. A product walkthrough: "The sunrise lamp"

**The take** (one shot, 30 s, holding the lamp at a bedside table): "This lamp replaced my alarm clock. It's the Lumi. Thirty dollars. Here's how it works. You set a time in the app. Half an hour before, it starts to glow. By your alarm, it's full sunlight. Alarm versus lamp? It's not even close. I wake up before it even beeps. It works with any phone. Over 10,000 people use it. Link in bio if you hate mornings. Seriously."

**The draft** had a hook title, a list and a number on the price.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over the last "Seriously.": the ask should end it.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.2 | "This lamp replaced my alarm clock." | hook "This lamp replaced my alarm clock", 0.0–2.2 | title: "replaced" circled |
| 2.35–4.4 | "It's the Lumi. Thirty dollars." | number value "$30", text "the Lumi", 2.5–4.4 | counter: $30 with "the Lumi" under it |
| 4.55–6.8 | "Here's how it works." | nothing | the type: "works" in the serif, underlined |
| 6.95–14.0 | the three steps | list "How it works", items ["Set a time", "Starts to glow", "Full sunlight"], 6.4–14.0 | stack: each card lands on "set", "starts" and "full" |
| 14.15–16.6 | "Alarm versus lamp? It's not even close." | list "Alarm vs lamp", items ["Alarm", "Lamp"], with variant versus, 14.2–16.6 | versus |
| 16.75–19.2 | "I wake up before it even beeps." | nothing | the type: "I wake up before it even" small and grey, "beeps" in the serif |
| 19.35–21.2 | "It works with any phone." | callout "Works with any phone", 19.4–21.2 | label: by the card, pointing at you, the type building the line with "works" highlighted |
| 21.35–23.6 | "Over 10,000 people use it." | callout "people use it" with variant crowd, value "10,000", 21.4–23.6 | crowd: 10,000 over the people |
| 23.75–26.2 | "Link in bio if you hate mornings." | cta "Link in bio", 23.9–26.2 | end page |

**Finish:** plain shots and cuts. The lamp is in the footage, in the card: the label circles your face, not the lamp, so name the lamp in a line or a number, never in a label meant to point at it. Captions on; zooms, emojis and B-roll off; music and sound effects on. 26.5 s.

**Note:** "I cut the last 'seriously' so the link ends it. The price counts up, the three steps land as you say them, and the lamp beats the alarm side by side."

## 5. A data explainer: "Screen time"

**The take** (one shot, 29 s, at a desk): "You check your phone 96 times a day. That's once every ten minutes. In 2015 it was 48. So it doubled in ten years. It doubled in ten years. One in three adults say they feel addicted. The average day now has 7 hours of screen time. So what actually helps? Grayscale mode. No phones in the bedroom. App timers. People who tried all three cut it by a third. Follow for one tech habit a week."

**The draft** had a hook title, four numbers and a list.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over the first "So it doubled in ten years.", a retake.

Then get_transcript for the new times. The draft's number on "once every ten minutes" goes: it's the 96 again, and the type carries it.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.3 | "You check your phone 96 times a day." | hook "96 times a day", 0.0–2.3 | title: "96" circled, a figure first |
| 2.45–4.6 | "That's once every ten minutes." | nothing | the type: "minutes" in the serif, underlined |
| 4.75–9.6 | "In 2015 it was 48. It doubled in ten years." | number value "2x", text "in ten years", with variant chart, 4.9–9.6 | chart: it doubled, so the line rises |
| 9.75–12.2 | "One in three adults say they feel addicted." | callout "adults feel addicted" with variant crowd, value "1 in 3", 9.8–12.2 | crowd |
| 12.35–14.8 | "The average day now has 7 hours of screen time." | number value "7", text "hours of screen time a day", with variant scene, 12.4–14.8 | page: 7 huge, counting up, its label under it |
| 14.95–17.4 | "So what actually helps?" | callout "What actually helps?", 15.0–17.4 | search bar |
| 17.55–20.0 | "Grayscale mode. No phones in the bedroom. App timers." | list "What helps", items ["Grayscale", "No phone in bed", "App timers"], 17.6–20.0 | stack: each card lands as it's said |
| 20.15–22.6 | "People who tried all three cut it by a third." | number value "-33%", text "screen time", with variant chart, 20.2–22.6 | chart: "-" makes the line fall |
| 22.75–25.2 | "Follow for one tech habit a week." | cta "Follow for one tech habit a week", 22.9–25.2 | end page |

**Finish:** plain shots and cuts. Captions on; zooms, emojis and B-roll off; music and sound effects on. 25.5 s.

**Note:** "I cut a retake. Your figures each get one place: 96 in the title, the doubling on a chart, 7 hours on a full page, and the third you cut on a falling line."
