---
name: headline
kind: style
looks: headline
description: Headline style. A tight talking reel with one giant word behind the speaker on every phrase, thin words sliding in at the top, and a head-locked camera.
---

# Headline

A fast talking reel. On every phrase, one giant word stands behind the speaker. Your job is the cut and the choice of that word.

## 1. Design kit: what the look draws by itself

- **The giant word.** On every phrase, a giant condensed word appears behind the speaker (they're cut out). It draws as an outline, then fills. A smaller outlined echo sits low. Between phrases it whips out with motion blur, the next word whips in, and a whoosh plays.
- **The thin words.** The rest of the phrase slides in word by word, in thin type at the top, as it's said. The look therefore shows every word, so the captions stay off.
- **The camera** is locked on the head: it follows the face, slightly punched in.
- **Phrases.** The look splits the speech at pauses and punctuation, at most 7 words or 3 s a phrase, and joins a phrase under 1.2 s to its neighbour. Each phrase gets one giant word: a word you marked, else a figure, else its strongest word near the end. The giant word finishes the thin line, so words after it become a phrase of their own when they can stand alone. "What the look will draw" in your brief lists each phrase and its word, and you get it again after every turn.
- **Graphics are not drawn in this look.** Text graphics only tell it which word to make giant. The steering text can come from an emphasis's text, a number's value, a list's items, or the key word of a hook or callout.

## 2. Graphics kit: how you steer it

A text graphic draws nothing in this look. It is a mark: it tells the look which word to make giant.

- **emphasis.** The word you want giant, spelled as the transcript spells it, from the phrase's first word to its last. It changes nothing unless the word is said inside that phrase.
- **number.** A figure the look didn't pick. Figures in digits win on their own, so this is mostly for figures said as words ("three"). The value is the figure as the transcript writes it ("three", "10,000"). The look joins a figure and its scale word by itself ("$2 million" goes giant as $2M).
- **A mark inside a phrase splits it.** When strong words follow the marked word and both parts last 0.7 s or more, the words after it become a phrase of their own, with their own giant word. Use it to give a long phrase two beats, or to give a short punchy line its own beat when the look joined it to the next one ("Not science." before "A big study…").
- **One mark per phrase.** With two marks in one phrase the look keeps one: a figure first, else the later, longer word. For two giant words in one line, mark the first; when the rest splits off, your second mark applies there.
- **A mark can push out a good word.** Marking a word in a phrase whose giant word was already right moves the giant word to it. Mark "templates" in "I built 200 templates" and 200 goes into the thin line. Mark only where the look's pick (listed in your brief) is wrong.
- **Remove what doesn't draw.** Callouts, lists, hooks and CTAs draw nothing here, but their words still pull the giant word. Remove the draft's with remove_text, and add none.

## 3. Rhythm

- **A new giant word every 1.5–3 s.** A phrase over 3.5 s holds one word too long. Fix it in one of two ways:
  - Mark a strong word near its middle: the look ends the phrase there, and the rest gets a giant word of its own.
  - Cut the phrase tighter.
- **Tight cut:**
  - pauses at most 0.2 s;
  - no fillers;
  - no breath gaps between the phrases of one sentence.
  
  It should feel fast, but never clipped: keep the last syllable of every word.
- **Length:** whatever the story needs, usually 15–45 s. Cut the warm-up ("hey guys", "so today"): the first phrase is the hook.
- **Motion:**
  - no transitions between phrases (the whip is the look's own);
  - no punch-ins or zooms (the camera is head-locked already);
  - set_finish with zooms false and emojis false;
  - B-roll off, unless the template asks for it.

## 4. Picking rules: the hero word

Prefer, in this order:
1. a number or amount ("500", "three", "double");
2. the surprising noun ("rent", "sugar", "taxes");
3. a strong verb ("quit", "steal", "fixed");
4. an emotional adjective ("insane", "free", "dead").

Never pick:
- pronouns, articles or fillers;
- "thing", "stuff", "really", "very", "just", "actually", "like";
- the speaker's name, unless it's the point.

Also:
- **Short words read better big.** Prefer 8 letters or fewer. Take a long word only if it is the whole point.
- **Never the same giant word in two neighbouring phrases.**
- **The first phrase's word is the promise of the video.** Make it the strongest word of the opening line.

## 5. Example edit, second by second

The raw take (24 s): "Um, so, okay. Most people... most people waste the first hour of every day. Here's the fix. Three things. Water, light, no phone. Do it for one week and you'll feel ten times sharper."

1. tighten with max_pause 0.2 and fillers true. "Um, so, okay." and the pauses go.
2. In the same turn, cut_range over the false start "Most people..." (the first, broken take), from the end of what's before it to the start of the second "Most".
3. get_transcript again. The new times are below.
4. The phrases the look drew on the new times. Two marks fixed its picks; the rest were right, so nothing else was added:

   | Time | Phrase | Giant word | Why |
   |---|---|---|---|
   | 0.0–1.5 | "Most people waste the first" | WASTE | the look's pick |
   | 1.5–3.0 | "hour of every day." | HOUR | emphasis "hour": the look had DAY, but the hour is the point |
   | 3.0–4.1 | "Here's the fix." | FIX | emphasis "fix": the look had joined it to "Three things." under THREE |
   | 4.1–5.2 | "Three things." | THREE | the look's pick, once the mark split it off |
   | 5.2–7.0 | "Water, light, no phone." | PHONE | the look's pick |
   | 7.0–9.0 | "Do it for one week and you'll" | WEEK | the look's pick |
   | 9.1–10.6 | "feel ten times sharper." | SHARPER | the look's pick |

5. set_captions with enabled false (the look shows the words).
6. set_finish with zooms false, emojis false, broll false.
7. set_audio with music true and sfx true.
8. finish.

## 6. Check: the frames after the render

- **Mid-phrase frames:** a giant word behind the head, at least 60 % visible, matching what's said at that moment.
- **The thin words at the top** are inside the frame and readable.
- **No captions,** and no text over the eyes or mouth.
- **The first frame:** the speaker mid-word with a strong giant word, not a blank wall or a breath.
- **Cuts:** none mid-syllable, no repeated takes, no doubled words ("the the").

## Mistakes to avoid

- Adding callouts, lists or a hook "for the look". Nothing is drawn, and they can pull the giant word somewhere else.
- An emphasis whose word isn't said in that phrase. It does nothing.
- A mark where the look's pick was already right. It pushes the good word out.
- Two marks in one phrase. The look keeps only one.
- Leaving pauses in, so the giant word sits still too long. That kills the energy.
- Cutting into breaths inside a sentence so hard that it sounds robotic. Keep 0.08–0.12 s around each word.


## Power upgrade v2 (2026-12-25) — director rules

Motif: bracket score + diagonal rule. Palette base #111F27, ink #FFF8EA, accent #FF895C, depth #184650. Display type: Oswald.

Layout: Hero top-band, subject lower; one giant word per phrase, supporting diagram beat every 2-3 thoughts. Never stack three display words at once: max two text layers visible, third waits for cut.

Timing grammar (frame-based, 30 fps clock): hero lands on the first frame of the spoken keyword, enter 167ms ease-out, hold through the thought (minimum 1.2s), exit on the cut with a 200ms whip — never a crossfade ghost. Chips stagger 167ms, max 4. Annotation marks land 200ms after keyword. Punch-in to 106% on emphasis.

Five layers every thought: tight cuts (no silence over 250ms, breaths 120-180ms), display typography (one keyword, one accent, hero max 86% frame width), motion graphics (supporting proof every 2-3 thoughts), SFX on keyword landing + music ducked 10dB under voice, camera move or state change. Alternate subject state with evidence/diagram state; never three identical states in a row.

Captions: 1-3 words, karaoke highlight, break on 350ms pause, never duplicate the hero word at the same moment, density guard — captions present through speech, not sparse. Hindi/Hinglish preserved, Devanagari shaped natively, never split a matra/conjunct.

QA before export: face/eyes clear, hero ink overlap with subject under 12%, no stacked-word clutter (max two display text layers), no empty frame or empty lower third, chips never over torso/mic, loudness -14 LUFS, true peak at most -1.5 dBTP, no dead air, no black/frozen frames.


## Power v3 variation (single-file update)
Rotate accent away from default orange by topic (product=warm cream/red, tech=cyan, money=green/gold); layout rotates top-band/side-column/split-evidence; supporting diagram beat mandatory.
Topic-specific concept first: graphics must show this video's subject (product, place, number, process), not generic decoration. Supporting graphic every 2-3 thoughts, subtle animation throughout, bottom karaoke captions unless this look draws every word, no outline echo duplicate, hero max 86% in every state, exit on cut/whip. All-rounder: adapt pacing/music/effects to detected type (car/bike phonk beat-sync, gaming, product ad, travel, podcast, documentary) while keeping this skill's identity.

## Reference contract

Reference: after-billboard.mp4. Keep the speaker and their real room visible. Place one large, high-contrast keyword behind the head on a spoken beat, sometimes as a thin outline near the torso and sometimes as a solid top-band word. Use a small, quiet setup line and low captions for the rest of the sentence. Let the keyword enter quickly, hold only through its phrase, and leave on the cut. Keep the face, eyes and microphone clear. The accent may follow the footage, but the clean billboard hierarchy is fixed.

## Worked examples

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

## Premium platform rules (2026-12-26, PR20 review 7.5/10)
- Shared premium enforcement applies to this skill exactly as to all nine templates, AI Decides and Polish/hand edit: hero inside 86% width with 7% margins, head overlap at most 12%, no edge-clipped or repeated ticker text.
- Full-screen takeover at most 0.9s, then subject returns; no frozen empty frame, no ghost crossfade (whip/cut, fade at most 0.12s).
- No duplicated text across hero, card and caption layers; bold bottom karaoke captions, 1-3 words, phone-readable.
- Supporting graphic every 2-3 thoughts (5s cadence), punch-in/camera move on keyword beats, staggered entrances, depth/glow/grain finish.
- Premium SFX on every visible beat: whoosh/riser into landings, impact on keyword, pop/click/tick on graphics, count-up on numbers, music ducked under speech, about -14 LUFS, no clipping or dead air.
- Quality bar: professional-editor grade. A basic flat card, clipped hero or silent graphic is a defect to fix in the renderer, not a style choice.
