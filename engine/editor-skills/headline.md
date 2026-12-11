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
- **Phrases.** The look splits the speech at pauses and sentence ends, and picks a giant word for each phrase. "What the look will draw" in your brief lists each phrase and its word.
- **Graphics are not drawn in this look.** Text graphics only tell it which word to make giant. The steering text can come from an emphasis's text, a number's value, a list's items, or the key word of a hook or callout.

## 2. Graphics kit: how you steer it

- **emphasis.** The phrase's hero word, written exactly as the transcript spells it. Start it on the phrase's first word and end it on the phrase's last. It changes nothing unless the word is said inside that phrase.
- **number.** When a phrase says a figure, add a number graphic over that phrase. Its value is the figure as spoken, e.g. "three" or "500" as the transcript writes it.
- **Add nothing for show.** Callouts, lists, hooks and CTAs draw nothing here.
- **Steer only what needs it.** Add an emphasis only where the look's own pick (listed in your brief) is weak. Where the pick is already the right word, leave it.

## 3. Rhythm

- **A new giant word every 1.5–3 s.** A phrase over 3.5 s holds one word too long. Fix it in one of two ways:
  - Steer two emphasis graphics onto its two halves; the look splits at a word you mark.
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
2. cut_range over the false start "Most people..." (the first, broken take), from the end of what's before it to the start of the second "Most".
3. get_transcript again. The new times are below.
4. The phrases and their giant words, steered only where the look's own pick was wrong:

   | Time | Phrase | Giant word |
   |---|---|---|
   | 0.0–1.4 | "Most people waste" | WASTE (emphasis "waste": the look had picked "people") |
   | 1.4–2.9 | "the first hour of every day." | HOUR (already the look's pick: nothing added) |
   | 2.9–3.8 | "Here's the fix." | FIX |
   | 3.8–4.7 | "Three things." | THREE (number, value "Three", text "things") |
   | 4.7–5.3 | "Water," | WATER |
   | 5.3–5.8 | "light," | LIGHT |
   | 5.8–6.6 | "no phone." | PHONE (emphasis "phone": the look had picked "no") |
   | 6.6–8.0 | "Do it for one week" | WEEK |
   | 8.0–10.1 | "and you'll feel ten times sharper." | SHARPER (emphasis "sharper") |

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
- Leaving pauses in, so the giant word sits still too long. That kills the energy.
- Cutting into breaths inside a sentence so hard that it sounds robotic. Keep 0.08–0.12 s around each word.
