---
name: archive-examples
kind: examples
looks: archive
description: Five more Archive edits, decision by decision. A history, a city, a company's rise and fall, a number explained, and a how-it-works, each a voiceover with no one on screen.
---

# Archive: five more example edits

Each example gives the voiceover, the cut, what goes on screen phrase by phrase, and the note to the creator. The Draws column is what the look really draws on those words: the word or figure of each phrase (with its label or italic line where it matters), each new picture, and what comes into the world. Every figure, year and place is one the speaker said.

What they share:
- Most phrases get no mark: the look picks the word and the picture from what's said.
- The marks steer: a word the look picked badly, one map for a journey told across lines, a height chart for a rise, a pie kept off a percent that isn't a share.
- An opening year said alone ("In 1927,") is a phrase of its own, with its timeline; the rest of the sentence is the next phrase.
- No captions, no end card, no B-roll, no zooms: the finish is the same each time.

## 1. A history: "Alone over the Atlantic"

**The voiceover** (an audio file, 33 s): "In 1927, no one had flown alone across the Atlantic. A prize of 25,000 dollars waited for the first. Charles Lindbergh was, uh, Charles Lindbergh was 25 years old. He took off from New York with no radio. He flew for 33 hours without sleep. Then, um, then the lights of Paris came up. Thousands of people ran onto the field. One flight, and the ocean felt smaller."

**The draft** had a hook title over the first line and a number on the prize.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over the first "Charles Lindbergh was,": a retake.
3. cut_range over the first "then,": a stutter.

Then get_transcript for the new times. The hook title goes (remove_text): the look's own words open the film. The prize number stays as the look would draw it, so it goes too.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–0.8 | "In 1927," | nothing | number 1927 + timeline: 1910 to 1940, the bar runs to 1927 |
| 0.8–3.9 | "no one had flown alone across the Atlantic." | nothing | word Atlantic: "flown alone across the" on its label + map: a pin on the Atlantic |
| 4.1–7.6 | "A prize of 25,000 dollars waited for the first." | nothing | number 25,000: "dollars waited for the first" under it + world: the sky, then the city builds |
| 7.8–10.2 | "Charles Lindbergh was 25 years old." | nothing | number 25 |
| 10.3–13.9 | "He took off from New York with no radio." | callout "New York to Paris" with variant map, items ["New York", "Paris"], 10.3–19.8 | word New York + map: a pin on New York |
| 14.0–16.8 | "He flew for 33 hours without sleep." | (the same map) | number 33: the route starts to draw |
| 17.0–19.8 | "Then the lights of Paris came up." | (the same map) | word Paris: a pin on Paris, at the route's end |
| 19.9–22.7 | "Thousands of people ran onto the field." | emphasis "Thousands", 19.9–22.7 | word Thousands: "of people ran onto the field" under it + world: a crowd along the street |
| 22.9–25.7 | "One flight, and the ocean felt smaller." | nothing | word Smaller: a plane crosses the sky |

**Finish:** no zooms, emojis or B-roll; music and sound effects on. 25.9 s.

**Note:** "I cut a retake and a stutter. Your story runs on its own words: the year on a timeline, the flight drawn as one route from New York to Paris, and the crowd on the street when they run onto the field."

## 2. A city: "The race to the sky"

**The voiceover** (an audio file, 36 s): "In 1930, New York was racing to the sky. On Wall Street, a tower rose to 283 meters. Then the Chrysler Building raised a hidden spire to 319. A year later, on Fifth Avenue, the Empire State reached 381. It went up in 410 days. But the Depression had hit. Three quarters of its offices stood empty. New Yorkers called it the, the Empty State Building. It stayed the tallest for almost 40 years."

**The draft** had a hook title and three numbers, one on each height.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over the first "the,": a stumble.

Then get_transcript. The three numbers become one height chart over the race (remove_text on two, edit_text on the last), and the hook title goes.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–0.8 | "In 1930," | nothing | number 1930 + timeline: the bar runs to 1930 |
| 0.8–3.6 | "New York was racing to the sky." | emphasis "racing", 1.0–3.6 | word Racing: "New York was" on its label, "to the sky" under it + world: the city builds at once |
| 3.7–4.8 | "On Wall Street," | nothing | word Wall Street + map: a street plan, a pin on Wall Street |
| 4.8–7.3 | "a tower rose to 283 meters." | number value "381", text "meters", variant height, items ["283", "319", "381"], 4.8–15.7 | number 283 + height: a column for 283 |
| 7.4–9.2 | "Then the Chrysler Building raised" | (the same chart) | word Chrysler Building |
| 9.3–11.3 | "a hidden spire to 319." | (the same chart) | number 319: a second column |
| 11.5–13.6 | "A year later, on Fifth Avenue," | (the same chart) | word Fifth Avenue: "A year later" on its label |
| 13.7–15.7 | "the Empire State reached 381." | (the same chart) | number 381: the third column, the tallest, in blue |
| 15.9–18.3 | "It went up in 410 days." | nothing | number 410 + world |
| 18.4–20.5 | "But the Depression had hit." | nothing | word Depression |
| 20.6–23.4 | "Three quarters of its offices stood empty." | nothing | word Empty + pie: 3/4, at dusk ("empty" is a dark word) |
| 23.6–26.7 | "New Yorkers called it the Empty State Building." | nothing | word Empty State Building + world: a tower rises behind the skyline |
| 26.9–30.0 | "It stayed the tallest for almost 40 years." | nothing | number 40: no chart, 40 years is a length of time |

**Finish:** no zooms, emojis or B-roll; music and sound effects on. 30.3 s.

**Note:** "I cut one stumble. The race to the sky is one height chart that grows a column with each tower as you name it, and the empty offices turn the city to dusk."

## 3. A company's rise and fall: "The store that said no"

**The voiceover** (a screen recording whose sound is the voiceover, 29 s): "In 1985, Blockbuster opened its first store in Dallas. Twenty years later, it had 9,000 of them. In 2000, a small company asked for 50 million dollars. Its name was Netflix. Blockbuster, um, Blockbuster laughed them out of the room. Then people stopped driving to rent movies. In 2010, Blockbuster went bankrupt. Today, one store is left, in Bend, Oregon. So, yeah."

**The draft** had a hook title, two numbers and a callout on "Netflix".

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over the first "Blockbuster,": a restart.
3. cut_range over "So, yeah.": it trails off after the ending.

Then get_transcript. The picture of the recording is never shown, so nothing else needs cutting for it. The hook title, the numbers and the callout go: the look draws all three better on its own.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–0.8 | "In 1985," | nothing | number 1985 + timeline: 1970 to 2020, the bar runs to 1985 |
| 0.8–3.6 | "Blockbuster opened its first store in Dallas." | nothing | word Dallas: "opened its first store in" on its label + map: a pin on Dallas |
| 3.7–6.9 | "Twenty years later, it had 9,000 of them." | number value "9,000", text "stores", variant height, items ["1", "9,000"], 3.7–6.9 | number 9,000: "Twenty years later" on its label + height: a stub for the first store, a tall blue column for 9,000 |
| 7.0–7.8 | "In 2000," | nothing | number 2000 + timeline |
| 7.8–10.9 | "a small company asked for 50 million dollars." | nothing | number 50M + world: the sky, a factory rising, then the city |
| 11.1–12.8 | "Its name was Netflix." | nothing | word Netflix |
| 12.9–15.7 | "Blockbuster laughed them out of the room." | emphasis "laughed", 12.9–15.7 | word Laughed: "them out of the room" under it |
| 15.9–18.7 | "Then people stopped driving to rent movies." | nothing | word Movies: coins on the street |
| 18.8–19.6 | "In 2010," | nothing | number 2010 + timeline: at dusk, for the dark line after it |
| 19.6–20.9 | "Blockbuster went bankrupt." | nothing | word Bankrupt |
| 21.0–24.2 | "Today, one store is left, in Bend, Oregon." | nothing | word Bend, Oregon: "one store is left" on its label + map: a pin on Bend, Oregon |

**Finish:** no zooms, emojis or B-roll; music and sound effects on. 24.4 s.

**Note:** "I cut a restart and the trailing 'so, yeah'. Each year gets its moment on the same timeline, the 9,000 stores rise as a chart, and the bankruptcy turns it to dusk."

## 4. A number explained: "One percent a day"

**The voiceover** (an audio file, 27 s): "Get 1 percent better every day. It sounds like nothing. After a year, you are not 365 percent better. You are, you are 37 times better. Each day builds on the one before. Now flip it. Get 1 percent worse every day. After a year, you are down to almost zero. Small habits grow, both ways."

**The draft** had a hook title, a number on "37" and a number on "1 percent".

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over the first "you are,": a stutter.

Then get_transcript. Left alone, "1 percent better" would draw a pie, but it isn't a share of anything: both "1 percent" lines get variant scene, so the world shows instead. The "37" becomes a height chart against the 1 you start from.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–2.4 | "Get 1 percent better every day." | number value "1%", text "better every day", variant scene, 0.0–2.4 | number 1% + world: the sky, then the city builds |
| 2.6–4.3 | "It sounds like nothing." | emphasis "nothing", 2.6–4.3 | word Nothing: "It sounds like" on its label |
| 4.4–8.0 | "After a year, you are not 365 percent better." | nothing | number 365%: "you are not" on its label (a "not" is never left out) |
| 8.1–10.2 | "You are 37 times better." | number value "37", text "times better", variant height, items ["1", "37"], 8.1–10.2 | number 37 + height: a stub for 1, a tall blue column for 37 |
| 10.3–13.1 | "Each day builds on the one before." | nothing | word Builds + world: a tower rises |
| 13.3–14.3 | "Now flip it." | nothing | word Flip |
| 14.3–16.8 | "Get 1 percent worse every day." | number value "1%", text "worse every day", variant scene, 14.2–16.8 | number 1% |
| 17.0–20.5 | "After a year, you are down to almost zero." | nothing | word Zero |
| 20.7–22.7 | "Small habits grow, both ways." | nothing | word Habits |

**Finish:** no zooms, emojis or B-roll; music and sound effects on. 23.0 s.

**Note:** "I cut a stutter. Each line gets its figure counting up, the 37 stands as a column next to the 1 you start from, and the city builds a tower as each day builds on the last."

## 5. A how-it-works: "From the farm to your cup"

**The voiceover** (an audio file, 32 s): "Every cup of coffee starts on a farm. A third of it grows in Brazil. Pickers fill baskets by hand. The beans dry in the sun for two weeks. A ship carries them across the ocean to Hamburg. A roaster heats them to, uh, to 200 degrees. In twelve minutes, green turns brown. Your cup is 98 percent water. The other 2 percent traveled 10,000 kilometers."

**The draft** had a hook title, a list of the steps and two numbers.

**The cut,** in one turn:
1. tighten with max_pause 0.25 and fillers true.
2. cut_range over the first "to,": a stumble.

Then get_transcript. The steps are told one per line, so the look's own pictures show them better than a list: the list, the hook and the numbers go. One map carries the ship from Brazil to Hamburg.

**On screen:**

| Time | Line | Add | Draws |
|---|---|---|---|
| 0.0–3.2 | "Every cup of coffee starts on a farm." | nothing | word Farm + world: the city builds at once, a cup on the street |
| 3.3–6.1 | "A third of it grows in Brazil." | nothing | word Brazil: "A third of it grows in" on its label + map: a pin on Brazil |
| 6.3–8.3 | "Pickers fill baskets by hand." | nothing | word Hand + world |
| 8.5–12.0 | "The beans dry in the sun for two weeks." | nothing | word Two weeks: the sun in the sky |
| 12.2–15.7 | "A ship carries them across the ocean to Hamburg." | callout "Brazil to Hamburg" with variant map, items ["Brazil", "Hamburg"], 12.2–15.7 | word Hamburg + map: a pin on Brazil, then on Hamburg, the route between |
| 15.9–18.7 | "A roaster heats them to 200 degrees." | nothing | number 200 + world |
| 18.8–21.2 | "In twelve minutes, green turns brown." | nothing | word Brown: a clock in the sky |
| 21.4–23.8 | "Your cup is 98 percent water." | nothing | number 98% + pie |
| 23.9–26.7 | "The other 2 percent traveled 10,000 kilometers." | nothing | number 10,000 + pie: the other 2% |

**Finish:** no zooms, emojis or B-roll; music and sound effects on. 27.0 s.

**Note:** "I cut one stumble. Every step gets its picture as you say it: the farm, Brazil on the map, the sun, the ship's route to Hamburg, the roaster's clock, and the cup that's nearly all water."
