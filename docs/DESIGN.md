# KivoEdit design system

A bright, conversion-first light theme (reference: the Dropmax design system the founder chose): crisp white
surfaces, electric-blue actions, hot pink only for promotions, near-black text, medium-weight Inter headlines with one
bold or underlined phrase. Product shots are real KivoEdit edits of free stock clips (`npm run showcase`), never
AI-generated footage. Every section has to earn its scroll.

## Tokens (`app/globals.css` → `@theme`)

Token names are historical (`volt` = primary, `night-*` = surfaces, `snow` = main text); the values are the system.

| Token | Value | Use |
|---|---|---|
| `volt` | `#0075FD` | Primary — CTAs, links, selected states (white text on it) |
| `volt-bright` | `#005FE0` | Hover / pressed blue |
| `volt-soft` | `#EBF4FF` | Pale blue fills |
| `hot` | `#FF0A6A` | Promotions only: the ribbon, urgency chips, the Pro plan |
| `night`, `night-2` | `#FFFFFF` | Page and cards |
| `night-3`, `night-4` | `#F6F8FB`, `#EEF2F7` | Muted fills, inputs, hover; selected |
| `edge`, `edge-2` | `#E7EBF0`, `#D5D9DF` | Soft border; border |
| `snow` | `#0C0C0C` | Primary text |
| `fog` | `#3F434B` | Secondary text (10:1) |
| `faint` | `#6B7280` | Tertiary text (4.8:1) |
| `ink` | `#FFFFFF` | Text on blue / dark fills |

Type: **Inter** (variable) for everything — headlines 500 with −0.03em tracking, one phrase in 600–700 with a soft
blue underline; labels 600; body 16–18px. Poppins stays only where a preview shows a burned-in hook (the renderer's
graphics font). Radius: 14px buttons and inputs, 16px cards, full pills for chips. Depth: borders plus `card-lift`
(a faint blue-tinted shadow); primary buttons get `btn-glow` (soft sheen), pink ones `btn-glow-hot`.

## Components

| Component | File | Notes |
|---|---|---|
| Button / ButtonLink (`volt`, `hot`, `outline`, …) | `components/ui.tsx` | Blue = primary, pink = promotional; 56px (`lg`) for hero CTAs |
| Scene | `components/scenes.tsx` | Illustrated out-of-focus shot (8 settings) + color grades |
| CaptionLine | `components/captionLine.tsx` | Caption chunk drawn with the renderer's numbers in container units |
| PhoneMock | `components/marketing/mock.tsx` | Device frame + scene + animated captions + hook |
| EditorMock | `components/marketing/EditorMock.tsx` | Hero: chat, preview, inspector, timeline with playhead |
| StyleSwitcher, ChatDemo, CaptionStudio | `components/marketing/*` | Interactive demos (tabs / radiogroup) |
| PricingTable | `components/marketing/PricingTable.tsx` | 4 plans from `lib/plans.ts`; missing features shown crossed out |
| PaywallHost / `openPaywall()` | `components/app/Paywall.tsx` | Upgrade dialog → Whop checkout |
| ShowcaseVideo / SHOWCASE | `components/marketing/media.tsx` | Real Pexels clips edited by the engine (`npm run showcase`); lazy, plays only in view, obeys "Pause animations". `PhoneMock` uses one automatically for each scene that has a clip |
| Showreel | `components/marketing/Showcase.tsx` | "Paste raw clips. AI edits everything." strip of finished KivoEdit exports (hooks and grades burned in) |
| FormatPicker / `lib/formats.ts` | `components/FormatPicker.tsx` | Pick a format (Viral reel, Talking head, Podcast clip, Gym montage, Travel vlog, Cinematic, Aesthetic, Recipe, Polish my edit); sets style, length, pacing, captions, graphics and a brief for the AI |
| MicButton | `components/MicButton.tsx` | Voice input: browser speech recognition, else a short recording transcribed by `/api/transcribe` (Groq) |
| TimelineEditor, EditPanel, useDraft | `components/app/edit/*` | The app's Edit mode: thumbnails per shot, drag to reorder, inspectors for clips, captions (transcript fixes), text and audio. Sends one hand edit on "Render changes" |

## States

- **Composer**: idle → uploading (per-file progress) → starting → redirect. Errors sit under the field; plan
  errors (`quota`, `plan`, `limit`, `app_editor`) also open the paywall.
- **Paywall**: loading plan (fetches `/api/me`) → plans → opening checkout (spinner on the chosen plan) → redirect
  to Whop. `billing_disabled` shows an inline alert; in development the buttons switch plans directly.
- **Editor**: queued / editing (progress + stage) / ready / failed (retry keeps the same settings, including
  enhance mode). Free exports show "Remove watermark".
- **Edit mode**: loading timeline → clean → "Unrendered changes" (banner on the video, pill on the timeline, Render and
  Discard enabled) → rendering → the new version loads clean. Split at playhead needs a clean timeline (the playhead
  belongs to the rendered video). Hand edits are free; AI chat changes use the plan's free changes.
- **Dev setup banner** (development only): names missing keys (Groq → captions, Gemini → AI editing, music library).
- **Motion**: every looping animation stops with "Pause animations" (and starts paused for reduced-motion and
  Save-Data visitors); entrance animations still finish so nothing stays invisible.

## Accessibility — what was checked

Targets: WCAG 2.2 AA. Checked in this build:

- 1.4.3 Contrast: token pairs measured (fog 6.2:1, faint 4.6:1 on night, ink on lime 11:1).
- 2.1.1 Keyboard / 2.4.7 Focus visible: global `:focus-visible` ring; tabs, radiogroups, slider and dialog are
  operable by keyboard.
- 2.2.2 Pause, Stop, Hide: pause control for all looping motion.
- 2.4.1 Bypass blocks: skip link on site and app. 2.4.11 Focus not obscured: `scroll-padding-top` under the sticky header.
- 4.1.2 Name, role, value: dialog `aria-modal` + labelled; tabs/radios expose `aria-selected`/`aria-checked`; nav exposes `aria-current`.
- 2.5.8 Target size: interactive targets ≥ 24px (checked on a 375px viewport).

Not verified: screen-reader passes (NVDA/VoiceOver), 200% zoom reflow on every page, and real-user testing.
These need to happen before claiming conformance.

## Rules of thumb

- One loud thing per view (the underlined phrase, or one blue CTA). Pink punctuates, never dominates.
- No fake urgency: no countdowns, fake discounts, reviews or "someone just bought" toasts.
- Show the product, not decoration: mocks mirror real screens and real export numbers.
- No fake reviews, user counts or logos. Comparisons say where numbers come from.
- New caption font = font file in `public/fonts` + `@font-face` + `BUNDLED_FONTS` + a style entry (see
  architecture candidate 5 for folding these into one registry).
