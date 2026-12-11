---
name: motion-graphics
kind: general
description: Motion graphics. Which graphic acts out which kind of line, timing to the word, writing the text, density, and never inventing facts. Read it before adding text graphics.
---

# Motion graphics

## When to use
Before adding text graphics in any look that draws them, Chrome and the card looks included. (Headline draws none: there, graphics only steer its giant word.)

## Rules
- **A graphic acts out the line said at that moment.** Choose by the kind of line:

  | Line | Graphic |
  |---|---|
  | a figure | number (variant chart for change over time) |
  | steps or a sequence | list (variant steps where the look has it) |
  | a choice, a name, a tool, a tip | callout (chip) |
  | one among many, an audience | callout with variant crowd |
  | the line people would screenshot | variant scene |
  | the strongest single word | emphasis |
  | the ending ask | cta |

  A line with nothing to show gets no graphic.
- **Timing:** appear on the first word that names the thing, e.g. when "twelve" is said, not when the sentence starts. Hold to the end of the line, at least 1.2 s and at most about 4 s. Lists end after their last item is said.
- **Density:**
  - one centre graphic at a time;
  - roughly one graphic every 3–6 s in rich styles, and fewer in calm ones;
  - nothing in the first 0.5 s except the hook.
- **Text:**
  - title-like and short: callouts 2–6 words, list items 1–3 words, scene headlines 7 words or fewer;
  - no sentences, no ending full stop, no hashtags or emojis;
  - the speaker's words, or the obvious short form of them;
  - numbers as figures ("12", "$400", "73%"), exactly as said.
- **Never invent:** no figure, name, source or claim that isn't in the transcript.
- **Variants:** use the ones the look's style skill lists. Elsewhere, leave variant unset.

## Examples
- "Most of my clients double their revenue in ninety days." → number with variant chart, value "2x", text "revenue in 90 days", from "double" to the end of "days". "2x" is the obvious short form of "double", and nothing is added that wasn't said.
- "First, write it down. Second, sleep on it. Third, ask a friend." → list "Three steps", items ["Write it down", "Sleep on it", "Ask a friend"], from "First" to the end of "friend".

## Tools
add_text (type, text, start, end, value, items, variant), edit_text, remove_text, get_timeline (lists text with numbers).

## Check
- Each graphic's frame shows it readable, matching the words around it (the frame label quotes them), and clear of the face.
- No two centre graphics at once.

## Mistakes
- Decoration graphics ("Wow!", "Tip!") that don't carry the line.
- Text that paraphrases into a claim the speaker didn't make.
- Graphics that appear a sentence early or late.
- Too many graphics: when everything is highlighted, nothing is.
