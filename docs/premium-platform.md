# Premium platform upgrade (2026-12-26)

Scope: all nine templates/skills (Headline, Chrome, Notebook, Gilded, Velvet,
Poster, Pulse, Glass, Archive) + AI Decides routing + Polish/hand edit,
through the shared renderer (`engine/design.ts` designData/designSfx),
shared sound designer, caption styles and QC. Not one route.

Shipped enforcement (`engine/premium.ts`):
- Pulse repeated ticker replaced by one clean keyword landing fitted to 86%
  width / 7% margins, head overlap <=12%, glow flare on the spoken keyword.
- Full-screen takeovers capped at 0.9s in every look; section fade <=0.12s
  (no ghost crossfade); echo/duplicate heroes dropped.
- Text dedupe across hero/card/caption layers; duplicate chips dropped.
- Bold bottom karaoke captions in every caption style (<=3 words, outline,
  bottom baseline); Pulse captions/pill enlarged.
- Premium SFX coverage guaranteed per visible beat (whoosh/riser/impact/
  pop/click/count-up layered), denser sound-design palettes, risers land
  inside the takeover. Sounds are the existing library/synth set only.
- Fine grain + vignette finish on every look; supporting-graphic cadence 5s.
- QC gates tightened: freeze >0.9s, black >=0.5s, dead air >0.35s,
  loudness within 1 LUFS of -14, true peak <= -1 dBFS.
- `scripts/quality-check.ts` proves the rules for all nine looks.

Honest limits: this is renderer/SFX/QC enforcement plus Pulse hero rebuild,
not a new motion-design system per look. Reaching a proven
$1,000-$2,000-per-video professional bar still needs Ritam's signed-in
retest of the same raw clip, per-look visual polish passes with contact
sheets, and preview rebuilds. Do not claim that bar until his retest scores it.
