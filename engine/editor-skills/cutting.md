---
name: cutting
kind: general
description: Cutting talking footage tight. Pauses, fillers, false starts, retakes and repeated takes, cuts on word edges, and hiding jump cuts. Read it before any cut.
---

# Cutting talking footage

## When to use
Before any cut of someone talking: the first pass on every talking video.

## Rules
- **Order of work:**
  1. tighten;
  2. remove false starts and retakes;
  3. cut weak sentences if the video is too long;
  4. get_transcript again;
  5. only then place text.
- **Pauses.** max_pause by energy:
  - 0.15–0.2 s for fast reels (Headline);
  - 0.25 s for most;
  - 0.35 s for calm or emotional talks.
  
  Keep a slightly longer beat (0.4–0.6 s) only before a punchline or after a question, on purpose.
- **Fillers:** "um", "uh", "erm", and also "like", "you know", "basically", "actually", "I mean" when they carry nothing. tighten removes the bracketed ones. Remove the rest with cut_range when they sit at a phrase edge; leave them when they sit mid-phrase and cutting them would sound choppy.
- **False starts:** "So the... the main thing" → keep "the main thing". Cut from the end of the word before the false start to the start of the clean restart.
- **Retakes:** when a sentence is said twice or more, keep the last complete, fluent take. Cut every earlier attempt entirely, including the breath before the kept one.
- **Word edges:** a cut starts where the last kept word ends and stops where the next kept word starts. Never cut through a word. Leave about 0.05 s of air at each side, so consonants aren't clipped.
- **Too long?** Cut, in this order: repeats and second explanations, then tangents, then slow setup, then the weakest example. Keep the hook line and the payoff.
- **Jump cuts:**
  - Between phrases of one take, alternate framing: set_shot effect punch_in on every other shot, unless the look locks the camera (Headline).
  - Never put two punch-ins in a row.
  - Use a transition (blur, zoom, whip) only where the style calls for one, or where the topic changes.

## Examples
- Transcript: "4.10–6.80 [12–18] So the (um) the reason this works is"
  - tighten removes "(um)".
  - cut_range from the end of "So" to the start of the second "the". The result: "So the reason this works is".
- Two takes: "7.0–9.1 My first business failed in six months." … "9.8–11.6 My first business failed in six months."
  Keep the second take: cut_range 7.0–9.8. That is from the start of the first take up to the start of the second, so the earlier take and the breath between go.

## Tools
- tighten (max_pause, fillers, shots), then cut_range and keep_ranges.
- trim_shot for a shot's ends.
- get_transcript (pauses of 0.5 s or more are listed at the end).
- set_shot for effect and transition.

## Check
- Read the new transcript: no doubled words, no half words, no "um", and no line that starts mid-thought.
- In the frames: no flash of a different head position without a punch-in or transition hiding it.

## Mistakes
- Placing graphics before cutting. Their times drift off their words.
- Cutting every breath until the speaker sounds like a robot.
- Keeping the first take because it came first. The last take is the one the speaker meant.
- Cutting the setup a punchline needs.
