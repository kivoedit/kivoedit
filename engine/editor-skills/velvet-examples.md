---
name: velvet-examples
kind: examples
looks: velvet
description: Five more Velvet edits, decision by decision. A how-to, a story with a turn, a contrarian take, a product pitch on footage with captions burned in, and a data explainer.
---

# Velvet: five more example edits

Each example gives the take, the cut, what goes on screen line by line, and the note to the creator. The Draws column is what the look really draws for those graphics on those words, including the heavy words it adds itself. Every figure is one the speaker said.

What they share:
- The hook on the phone card, in 2–4 words of the speaker's own.
- One or two full-screen drops, plus the end card when the reel asks for something; never two in a row. An orb starts on its first item and its items are said within about 4 s.
- A figure goes in one place: a badge, a trend (when it moves) or a big-number scene.
- The look adds a heavy word where nothing is behind the head for 8 s, and one on the last line to close. Mark the line that lands; leave the rest to it.

## 1. A how-to: "Stop pricing hourly"

**The take** (one shot, 27 s, a home office): "Stop charging by the hour. Clients don't pay for your time. They pay for, um, they pay for the result. Here's how I price now. Find the value of the result. Charge ten percent of it. Offer three packages. Small, medium, large. My average project went from eight hundred to three thousand dollars. Same work. Save this for your next quote."

**The draft** had a hook title, a list over the steps, a number on the price, and emojis.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over "They pay for, um,", a broken start: the line stays whole.
3. cut_range over "Small, medium, large.": an aside the orb doesn't need.

Then get_transcript for the new times, and the draft's graphics become the set below: edit_text where one was close, remove_text and add_text where not.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.2 | "Stop charging by the hour." | hook "Stop pricing hourly", 0.0–2.2 | phone: three short words, all big |
| 2.35–4.5 | "Clients don't pay for your time." | nothing | nothing: the captions carry it |
| 4.65–6.3 | "They pay for the result." | emphasis "the result", 4.7–6.3 | heavy word the result: the line that lands |
| 6.45–8.4 | "Here's how I price now." | nothing | nothing: the orb is next |
| 8.55–13.6 | "Find the value of the result. Charge ten percent of it. Offer three packages." | list "How I price", items ["Find the value", "Charge 10%", "Offer 3 packages"], 8.4–13.6 | orb: each item flies in as it's said |
| 13.75–17.0 | "My average project went from eight hundred to three thousand dollars." | number value "$3,000", text "average project", 14.0–17.0 | chip: a badge, as a full-screen drop just played |
| 17.15–18.4 | "Same work." | emphasis "same work", 17.2–18.4 | heavy word same work |
| 18.55–21.0 | "Save this for your next quote." | cta "Save this for your next quote", 18.7–21.0 | scene: the end card |

**Finish:** punch_in on every other shot, and a blur into the shot after the orb. Captions on; zooms, emojis and B-roll off; music and sound effects on. 21.3 s.

**Note:** "I cut a broken start and an aside. Your three steps orbit the gold orb as you say them, and 'the result' and 'same work' stand behind you: they're the lines people will quote."

## 2. A story with a turn: "Zero to ten thousand"

**The take** (one shot, 26 s, a warehouse break room): "Two years ago I had zero dollars. Like, actually zero. I was working nights at a warehouse. I started a print shop on my lunch breaks. The first month I made forty dollars. Forty. Then one product took off. Twelve months later I made ten thousand in a month. My boss still thinks I'm on my phone. Follow for the full story."

**The draft** had a hook title, two numbers and zooms.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over "Like, actually zero.": the hook already lands it.
3. cut_range over "Forty.", a repeat.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.5 | "Two years ago I had zero dollars." | hook "Zero dollars", 0.0–2.5 | phone: "zero dollars" over the head |
| 2.65–4.6 | "I was working nights at a warehouse." | callout "Night shifts at a warehouse", 2.8–4.6 | chip: the gold badge |
| 4.75–7.0 | "I started a print shop on my lunch breaks." | emphasis "print shop", 4.9–7.0 | heavy word print shop: "I started a" small over it |
| 7.15–9.2 | "The first month I made forty dollars." | number value "$40", text "first month", 7.3–9.2 | chip |
| 9.35–11.4 | "Then one product took off." | emphasis "took off", 9.6–11.4 | heavy word took off: the turn |
| 11.55–14.6 | "Twelve months later I made ten thousand in a month." | number value "$10K", text "in a month", with variant chart, 11.6–14.6 | trend: a gold line climbing from $40 |
| 14.75–17.4 | "My boss still thinks I'm on my phone." | emphasis "phone", 15.2–17.4 | heavy word phone: the punchline |
| 17.55–20.0 | "Follow for the full story." | cta "Follow for the full story", 17.7–20.0 | scene: the end card |

**Finish:** punch_in on every other shot, and a blur into the shot after the trend. Captions on; zooms, emojis and B-roll off; music and sound effects on. 20.3 s.

**Note:** "I cut the repeats so the story keeps moving. The turn and the punchline stand behind you, and the climb to $10K gets the full screen."

## 3. A contrarian take: "Don't quit your job"

**The take** (one shot, 27 s, at a desk after work): "Don't quit your job to start a business. I know, I know. Everyone online says go all in. Nine out of ten new businesses fail. Your salary is your first investor. Build at night. Quit when the side income matches your pay. I did it in eighteen months. And I never, ever panicked about rent. Keep the job. Build the business."

**The draft** had a hook title, a number on the 9 in 10, and emojis.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over "I know, I know.": a repeat before the point.
3. cut_range over "ever,", a repeat.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.4 | "Don't quit your job to start a business." | hook "Don't quit your job", 0.0–2.4 | phone: four short words, all big |
| 2.55–4.4 | "Everyone online says go all in." | callout "Everyone says go all in" with variant crowd, 2.6–4.4 | crowd |
| 4.55–6.8 | "Nine out of ten new businesses fail." | callout "9 in 10 businesses fail" with variant scene, 4.6–6.8 | scene: "9 in 10" small over BUSINESSES FAIL |
| 6.95–8.9 | "Your salary is your first investor." | emphasis "investor", 7.1–8.9 | heavy word investor: in once the scene has gone |
| 9.05–10.6 | "Build at night." | callout "Build at night", 9.1–10.6 | chip |
| 10.75–13.6 | "Quit when the side income matches your pay." | nothing | nothing: the face, before the figure |
| 13.75–15.9 | "I did it in eighteen months." | number value "18", text "months", 13.8–15.9 | chip |
| 16.05–18.2 | "And I never panicked about rent." | nothing | nothing: the closing word is next |
| 18.35–20.6 | "Keep the job. Build the business." | emphasis "Build the business", 18.4–20.6 | heavy word business: "Build the" small over it, to close |

**Finish:** punch_in on every other shot, and a blur into the shot after the scene. Captions on; zooms, emojis and B-roll off; music and sound effects on. No call to action: the last line is the ask. 20.9 s.

**Note:** "I cut the repeats. The 9 in 10 gets the full screen, and the reel ends on 'business' behind you instead of an end card: your last line is the point."

## 4. A product pitch, captions already burned in: "The budget template"

**The take** (one shot, 19 s; get_frames shows the creator's own captions burned into the footage): "I made a budget template that, uh, that does the math. You paste your bank export. It sorts every purchase. Then it shows where your money leaks. Two thousand people use it every month. It's twelve dollars, one time. Link in bio. Grab it today."

**The draft** had captions on, a list over the steps, and emojis.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over the first "that,", a stutter.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.4 | "I made a budget template that does the math." | hook "Budget template", 0.0–2.4 | phone: "budget template" over the head |
| 2.55–4.3 | "You paste your bank export." | callout "Paste your bank export", 2.6–4.3 | chip: the first step, on the face |
| 4.45–8.4 | "It sorts every purchase. Then it shows where your money leaks." | list "Does the math", items ["Sorts every purchase", "Shows the leaks"], 4.45–8.4 | orb: what it does next, as it's said |
| 8.55–10.8 | "Two thousand people use it every month." | callout "people use it" with variant crowd, value "2,000", 8.6–10.8 | crowd |
| 10.95–12.6 | "It's twelve dollars, one time." | number value "$12", text "one time", 11.0–12.6 | chip: the price, not a scene, as the end card is next |
| 12.75–15.0 | "Link in bio. Grab it today." | cta "Link in bio", 12.9–15.0 | scene: the end card |

**Finish:** set_captions enabled false: the footage has its own captions, and Velvet's would stack on them. Everything else still draws. punch_in on every other shot. Zooms, emojis and B-roll off; music and sound effects on. 15.3 s.

**Note:** "Your footage already has captions, so I turned mine off. The template's name is on the glass phone behind you, what it does orbits the gold orb, and the link gets the end card."

## 5. A data explainer: "Your reach dropped"

**The take** (one shot, 29 s; the creator asked for "something that looks expensive"): "Your reach on Instagram dropped. It's not you. It's really not you. Organic reach fell from twelve percent to two percent. In just five years. Meanwhile ad prices doubled. One in four brands has already left. What still works? Email, community and search. Email still gets a forty percent open rate. Own your audience."

**The draft** had a hook title and a number on every figure.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over "It's really not you.", a repeat.

Then get_transcript for the new times.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.3 | "Your reach on Instagram dropped." | hook "Your reach dropped", 0.0–2.3 | phone: three short words, all big |
| 2.45–3.6 | "It's not you." | emphasis "not you", 2.5–3.6 | heavy word not you: "It's" small over it |
| 3.75–7.0 | "Organic reach fell from twelve percent to two percent." | number value "2%", text "organic reach", with variant chart, 3.8–7.0 | trend: a red line falling, as the words say it fell |
| 7.15–9.1 | "In just five years." | nothing | nothing: the face, after a full-screen drop |
| 9.25–11.2 | "Meanwhile ad prices doubled." | number value "2x", text "ad prices", 9.3–11.2 | chip |
| 11.35–13.8 | "One in four brands has already left." | callout "brands already left" with variant crowd, value "1 in 4", 11.4–13.8 | crowd: the look adds no heavy word while it's up |
| 13.95–17.5 | "What still works? Email, community and search." | list "What still works", items ["Email", "Community", "Search"], 13.95–17.5 | orb |
| 17.65–20.2 | "Email still gets a forty percent open rate." | number value "40%", text "email open rate", 18.4–20.2 | chip: in once the orb has shown its last item |
| 20.35–22.2 | "Own your audience." | nothing | heavy word audience: the look's own, to close |

**Finish:** punch_in on every other shot, and a blur into the shots after the trend and the orb. Captions on; zooms, emojis and B-roll off; music and sound effects on. 22.5 s.

**Note:** "The fall gets a red line full screen, what still works orbits the orb, and the reel closes on 'audience' behind you."
