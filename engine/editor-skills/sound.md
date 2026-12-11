---
name: sound
kind: general
description: Sound. Music under the voice, its level, sound effects, and when to keep the room sound. Read it when the music or effects need a decision.
---

# Sound

## When to use
When the music or the effects need a decision: a talking video where the voice must stay clear, a template that asks for a mood, or a video that sounds empty or busy.

## Rules
- **The voice wins.** Music sits under it. KivoEdit ducks the music under speech and masters the mix to about -14 LUFS. You decide only whether there is music and roughly how loud.
  - music_volume 1 is as mixed.
  - Use 0.6–0.8 for dense talking or a quiet speaker.
  - Use 1.1–1.3 for a hype reel with little speech.
- **Music on for most reels.** Turn it off only when:
  - the speaker's own sound matters (a performance, a song, ASMR);
  - the topic is grave;
  - the template says so.
- **New track** (new_track) only when the current one fights the mood: too sad, too aggressive, or too busy under speech.
- **Sound effects on** for designed looks: whooshes into scenes, hits on big words, ticks on chips. The looks place them on their own beats. Turn them off for calm, serious or emotional videos.
- **Clip sound** (clip_volume): 1 is normal. Raise it only for a quiet speaker. Never lower the voice under the music.

## Examples
- Energetic advice reel in Chrome: set_audio with music true, sfx true.
- A grief story: set_audio with music true, music_volume 0.6, sfx false.

## Tools
set_audio (music, music_volume, new_track, clip_volume, sfx).

## Check
Frames can't show sound, so reason from the settings:
- the voice is never under the music;
- effects on in designed looks, off in serious videos.

## Mistakes
- Loud music under fast speech.
- Effects in a serious or emotional video.
- Swapping the track without a reason.
