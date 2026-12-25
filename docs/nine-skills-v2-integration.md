# Nine skills v2 integration (2026-12-25)
Integrated reviewed Codex nine-skills package intelligence into existing engine:
- Director recipes merged into engine/editor-skills/{headline,chrome,notebook,gilded,velvet,poster,pulse,glass,archive}.md (Power upgrade v2 sections) + grammar.md.
- Theme tokens in engine/skill-themes.ts (server-only): original palettes, motifs reworked (Glass prism arcs not ribbon, Chrome slash bars not dial, Velvet opal-plum arch identity, Pulse echo-ring slam identity, Notebook/Archive evidence strip fills lower frame, per-skill layout variation).
- QA ported to engine/quality.ts: stacked-text clutter ban (max 2 display layers), hero ink overlap <=12%, caption density >=55%, frame-based plan contract validator (30fps, min hold 1.2s). Proven by scripts/quality-check.ts.
- Not shipped: reference grids/cue tables, analysis data, fixture/proof media, Python renderer, bundled audio. Skills remain server-only; browser sees name/blurb/preview only.
- Next: proof all nine through live engine on legally usable footage, fresh preview videos, Ritam upload test.
