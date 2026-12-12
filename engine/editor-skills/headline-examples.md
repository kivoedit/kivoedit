---
name: headline-examples
kind: examples
looks: headline
description: Five more Headline edits, decision by decision. A list, a founder story, a rambling answer turned round, a product pitch, and a take cut to the creator's length.
---

# Headline: five more example edits

Each example gives the take, the cut, the phrases the look drew on the new times with the marks that fixed them, and the note to the creator. Every giant word in these tables is what the look really draws on those words. Most of the look's picks are right; a good edit marks only the few that aren't.

## 1. A list: "Three mistakes that kill your gains"

**The take** (one shot, 24 s, at the gym, waist up): "Okay so, um, three mistakes that kill your... Three mistakes that kill your gains. One: you skip sleep. Like, seriously. Two: you eat half the protein your body actually needs. Three: you change your program every, every single week. Fix those and you'll grow more in a month than in a whole year. Follow for part two."

**The draft** had a hook title on the opening line and a list graphic over the three mistakes.

**The cut,** in one turn:
1. tighten with max_pause 0.2 and fillers true.
2. cut_range from the start to the second "Three". That removes the warm-up and the broken first take of the hook, so the video opens on the full take.
3. cut_range over "Like, seriously.", an aside that stalls the list.
4. cut_range over the first "every,", a stutter.
5. remove_text the hook title and the list. They draw nothing here and pull the giant word.

Then get_transcript for the new times.

**The giant words:**

| Time | Phrase | Giant word | Why |
|---|---|---|---|
| 0.0–1.9 | "Three mistakes that kill your gains." | GAINS | the look's pick: the promise of the video |
| 2.0–3.4 | "One: you skip sleep." | SLEEP | the look's pick |
| 3.5–5.9 | "Two: you eat half the protein your body" | PROTEIN | the look's pick |
| 5.9–6.6 | "actually needs." | NEEDS | the look's pick |
| 6.7–8.9 | "Three: you change your program every single week." | WEEK | emphasis "week": the look had SINGLE |
| 8.9–10.3 | "Fix those and you'll grow more" | GROW | the look's pick |
| 10.3–12.3 | "in a month than in a whole year." | YEAR | emphasis "year": the look had WHOLE, and a month against a year is the point |
| 12.4–13.9 | "Follow for part two." | FOLLOW | emphasis "follow": the look had TWO; on a call to action, the action goes giant |

**Finish:** captions off; zooms, emojis and B-roll off; music and sound effects on. 13.6 s.

**Note:** "Cut the warm-up, an aside and a stutter so it opens on your hook, and put each mistake's key word behind you."

## 2. A story with numbers: "Sleeping in my car"

**The take** (one shot, 34 s): "So, two years ago, and I don't talk about this much, two years ago I was sleeping in my car. I had $11 in my bank account, which, funny story, the bank charged me a fee on, but anyway. Every investor I pitched said no. Forty... 47 of them said no. So I stopped pitching and started selling. We made our first sale that week. Last month we did $2 million in revenue. Find one customer. Then find ten more."

**The draft** had captions and zooms on.

**The cut,** in one turn:
1. tighten with max_pause 0.2 and fillers true.
2. cut_range from the start to the second "two years ago". That removes the false start and the aside, so the video opens on the full line.
3. cut_range from the end of "account" to the start of "Every". The bank-fee tangent goes: a story has to keep moving.
4. cut_range over "Forty...", a false start on the number.

Then get_transcript for the new times.

**The giant words:**

| Time | Phrase | Giant word | Why |
|---|---|---|---|
| 0.0–1.4 | "Two years ago I was sleeping" | SLEEPING | the look's pick |
| 1.4–2.3 | "in my car." | CAR | the look's pick |
| 2.4–3.1 | "I had $11" | $11 | the look's pick: a figure wins by itself |
| 3.2–4.3 | "in my bank account." | ACCOUNT | the look's pick |
| 4.4–6.5 | "Every investor I pitched said no." | NO | emphasis "no": the look had PITCHED; the rejection is the beat, and a little word like "no" goes giant only when marked |
| 6.6–8.3 | "47 of them said no." | 47 | the look's pick |
| 8.4–10.9 | "So I stopped pitching and started selling." | SELLING | the look's pick |
| 11.0–12.9 | "We made our first sale that week." | SALE | emphasis "sale": the look had WEEK; the first sale is where the story turns |
| 13.0–15.5 | "Last month we did $2 million in revenue." | $2M | the look's pick: it joins a figure and its scale word |
| 15.6–16.8 | "Find one customer." | CUSTOMER | the look's pick |
| 16.9–18.4 | "Then find ten more." | TEN | the look's pick |

**Finish:** captions off; zooms, emojis and B-roll off; music and sound effects on. 18.1 s.

**Note:** "Cut the false starts and the bank story so it keeps moving, and made the numbers and the turning points the big words."

## 3. An answer turned round: "Skills pay first"

**The take** (one shot, 40 s, answering an off-camera question about what to do with a first $1,000): "Hmm, good question. So, honestly, if I was starting over... I wouldn't invest it. I know that sounds crazy. I'd pick one skill people actually pay for. Like editing. Or sales. Or writing. And I'd get really, really good at it, like, embarrassingly good, before I even think about investing. Because your first money comes from skills, not from stocks. Skills pay first. Everything else can wait."

**The decision:** the question isn't in the video, so "I wouldn't invest it" can't open it: nobody knows what "it" is. The strongest line that stands alone comes near the end: "Skills pay first." Move it to the front as the hook, and end on "Everything else can wait."

**The cut:**
1. get_transcript with clip a1 gives the clip seconds of "Skills pay first."
2. One turn:
   - tighten with max_pause 0.2 and fillers true.
   - keep_ranges with five ranges:
     - "I'd pick one skill" to "writing.";
     - "And I'd get really";
     - "good at it,";
     - "embarrassingly good" to "not from stocks.";
     - "Everything else can wait."

     This drops the warm-up, the "it" line, the second "really", the "like", and "Skills pay first." from where it was.
   - add_shot from clip a1, the seconds of "Skills pay first.", after 0, so it comes first.

Then get_transcript for the new times.

**The giant words:**

| Time | Phrase | Giant word | Why |
|---|---|---|---|
| 0.0–1.2 | "Skills pay first." | SKILLS | emphasis "skills": the look had PAY; the opening's giant word names the topic |
| 1.3–3.3 | "I'd pick one skill people actually pay for." | PAY | emphasis "pay": the look had PEOPLE |
| 3.4–5.1 | "Like editing. Or sales. Or writing." | WRITING | the look's pick: the three are too quick to be phrases of their own |
| 5.2–6.9 | "And I'd get really good at it," | GOOD | the look's pick |
| 6.9–9.0 | "embarrassingly good, before I even think about investing." | INVESTING | the look's pick |
| 9.1–11.0 | "Because your first money comes from skills," | SKILLS | the look's pick: an echo of the opening, fine this far from it |
| 11.1–12.0 | "not from stocks." | STOCKS | the look's pick |
| 12.1–13.7 | "Everything else can wait." | WAIT | the look's pick |

**Finish:** captions off; zooms, emojis and B-roll off; music and sound effects on. 13.4 s.

**Note:** "Opened on your best line, 'Skills pay first', cut the warm-up and the repeats, and ended on 'Everything else can wait'."

## 4. A product pitch: "200 templates"

**The take** (one shot, 31 s): "Hey guys! So, I've been working on this for like six months and it's finally ready. I built 200 templates for faceless pages. Each one is a full edit: captions, music, transitions, all done. You just drop your clips in. It used to take me 3 hours per video. Now it takes 10 minutes. The whole pack is $29 this week. Comment PACK and I'll send you the link."

**The draft** had a hook title, a number graphic for $29 and a CTA "Comment PACK".

**The cut,** in one turn:
1. tighten with max_pause 0.2 and fillers true.
2. cut_range from the start to "I built". The six months is the creator's story, not the viewer's reason to stay.
3. remove_text the hook title, the number and the CTA. They draw nothing here, and the CTA's words would pull the giant word to COMMENT.

Then get_transcript for the new times.

**The giant words:**

| Time | Phrase | Giant word | Why |
|---|---|---|---|
| 0.0–0.8 | "I built 200" | 200 | the look's pick |
| 0.8–2.1 | "templates for faceless pages." | FACELESS | the look's pick: leave a strong opener alone (marking "templates" would make it "I built 200 TEMPLATES" and send 200 into the thin line) |
| 2.2–3.8 | "Each one is a full edit:" | EDIT | the look's pick |
| 3.9–5.4 | "captions, music, transitions, all done." | DONE | emphasis "done": the look had TRANSITIONS, 11 letters and not the point |
| 5.5–7.1 | "You just drop your clips in." | CLIPS | the look's pick |
| 7.2–9.4 | "It used to take me 3 hours per video." | 3 | the look's pick |
| 9.5–11.0 | "Now it takes 10 minutes." | 10 | the look's pick: 3 then 10 is the before and after |
| 11.1–13.3 | "The whole pack is $29 this week." | $29 | the look's pick |
| 13.4–14.6 | "Comment PACK and I'll" | PACK | emphasis "PACK": the look had LINK; the word to comment is the one they must remember |
| 14.6–16.3 | "send you the link." | LINK | the mark split the line, so the link keeps a beat of its own |

**Finish:** captions off; zooms, emojis and B-roll off; music and sound effects on. 16.0 s.

**Note:** "Cut the intro so it opens on your 200 templates, and made PACK huge so people know what to comment."

## 5. Cut to the creator's length: "10,000 steps"

**The ask:** "under 15 seconds".

**The take** (one shot, 41 s): "Okay, this is gonna be controversial. You don't need 10,000 steps a day. That number came from a 1960s ad for a pedometer. Not science. And, um, a big study found the benefits level off around 7,000. Like, a really big one, fifteen countries. Honestly, I used to stress about this so much, I'd pace around my kitchen at 11 pm. So walk 7,000 and stop stressing. Oh, and walk after dinner, that helps too. Seven thousand steps, a walk after dinner, done."

**The decision:** 15 s is about 40 words, and the take has 90. Keep the claim, its proof and the payoff. Drop:
- the warm-up;
- the aside about the study's size;
- the kitchen story;
- "Oh, and walk after dinner, that helps too.", because the last line says it again.

Every cut falls between sentences, so no line is broken.

**The cut,** in one turn:
1. tighten with max_pause 0.2 and fillers true.
2. keep_ranges with four ranges:
   - "You don't need" to "Not science.";
   - "a big study" to "around 7,000.";
   - "So walk 7,000 and stop stressing.";
   - "Seven thousand steps" to "done."

Then get_timeline: 14.2 s, under 15.

**The giant words:**

| Time | Phrase | Giant word | Why |
|---|---|---|---|
| 0.0–1.0 | "You don't need 10,000" | 10,000 | number "10,000": with only "steps" marked, STEPS would take the whole line and send 10,000 into the thin line |
| 1.0–1.9 | "steps a day." | STEPS | emphasis "steps": the look had DAY |
| 2.0–4.3 | "That number came from a 1960s ad" | 1960S | the look's pick |
| 4.3–5.4 | "for a pedometer." | PEDOMETER | the look's pick: the punchline |
| 5.5–6.4 | "Not science." | SCIENCE | emphasis "science": the look had joined it to the next line under BENEFITS |
| 6.5–8.5 | "A big study found the benefits level" | BENEFITS | the look's pick |
| 8.6–9.6 | "off around 7,000." | 7,000 | the look's pick |
| 9.7–11.7 | "So walk 7,000 and stop stressing." | STRESSING | the look's pick: it doesn't use 7,000 twice in a row |
| 11.8–14.5 | "Seven thousand steps, a walk after dinner, done." | DONE | emphasis "done": the look had DINNER; a summary ending lands on its last word |

**Finish:** captions off; zooms, emojis and B-roll off; music and sound effects on. 14.2 s.

**Note:** "Cut it to 14 seconds around the claim and the proof, and kept your last line as the ending."
