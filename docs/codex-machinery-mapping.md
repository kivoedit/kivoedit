# Codex uploads -> KivoEdit machinery mapping (2026-12-25)

Generic machinery was implemented originally; competitor names, motifs,
palettes, frame-accurate cue tables, copied videos/posters and verbatim
guide text were never shipped.

| Codex file | Generic lesson | Implemented where / why skipped |
|---|---|---|
| motion.py | keyframed entrances, stagger, easing | engine/quality.ts FX, easeOutCubic, staggerStarts |
| data.py, set2.py, set3.py | template catalog structure | skipped data (exact cue tables); structure already in lib/formats.ts |
| make.py, templates.json | generated recipe catalog | skipped (exact timings); KivoEdit formats/design remain source of truth |
| measure.py, sample.py | frame-strip measurement, colour sampling | QA approach: engine/qc.ts stills + dead-air check; contact-sheet proof process |
| wire.py, enginewire.py, cssfix.py, morecuts.py | wiring looks into gallery/composer/engine | already wired in repo; gallery focus polish in StartGallery.tsx |
| split.py, stabilize.py, rep*.py, replay*.log | FFmpeg deadlock avoidance, two-pass audio, PTS care | already in engine/render.ts picture cache/two-pass; QC frozen/black checks retained |
| plan.py | planner validation before render | engine/quality.ts dedupeGraphics, tooBriefGraphics, supportingGraphicGaps; finalize min-hold |
| core.md, SKILL.md, references/*.md (aurora/billboard/eclipse/explainer/layercut/retro/spiral/vox-collage/wine) | five-layer grammar, keyword timing, annotation delay | rewritten originally in engine/editor-skills/grammar.md premium bar; names/motifs/text skipped |
| import-nine.py | importing reference media | skipped: copies original MP4s byte-identical (exact-copy asset) |
| assets.py | segmenter/whisper/font provisioning | already in engine (onnx matte, Groq Whisper, bundled fonts); no downloads added |
| test.py, check.js, ui-test.js, all9/nine*.log, styles.log, s1.log, t1/t2/tsnow.log, build.log, base-render.log, baseline.txt | render QA loop, typecheck/build gates | scripts/quality-check.ts + npm quality:check; QC dead-air/loudness tightening |
| handoff.md, view.html, index.html | handoff/viewer | skipped: duplicate of Studio gallery/showcase |
| capcut-nine zip + film/*.mp4 | packaged references | skipped entirely: copied reference videos |

## Public-launch readiness (assessed, not claimed)
- Auth: invite-only sign-in observed live; public signup depends on SIGNUP_OPEN env (not changed).
- Payments: Whop code/plans exist; live identity verification/products were outstanding per memory.
- Render queue/cost: Postgres queue + plan allowances exist; VPS is 2 vCPU, one worker by design.
- Storage: R2/Supabase S3 configured in compose; env vars untouched.
- Legal: privacy/terms pages exist in repo routes (not re-audited here).
Blockers before public launch: Whop verification/products, signup decision,
VPS deploy of merged main, showcase preview rebuild with new guardrails.
