# Power v3 diversity engine (2026-12-25)
Fixes AI Decides coffee test (7.2/10): same orange slope, two-layer edit,
duplicate outline hero, caption duplication, no supporting graphics.
- engine/diversity.ts: seed, variant rotation, AI Decides routing by type,
  anti-repeat vs previous skill, plan fingerprint similarity, supporting density.
- engine/quality.ts: echo-hero ban, caption-hero dedupe, 86% all hero states,
  bottom karaoke requirement, crossfade ghost ban.
- lib/formats.ts: AI decides = max animation, rich graphics, karaoke captions,
  detailed diversity/all-rounder brief (was empty/subtle).
- grammar.md + nine single skill files: Power v3 variation sections.
- scripts/quality-check.ts: power v3 tests pass.
Limits: planner-facing rules + deterministic QA; per-look renderers unchanged;
anti-repeat across jobs uses previous-skill input when caller provides it.
