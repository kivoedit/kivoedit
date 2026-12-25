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
