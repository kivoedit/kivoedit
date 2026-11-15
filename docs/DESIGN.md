# Volt design system

One dark product theme for the site and the app: near-black canvas, charcoal surfaces, one lime accent, chunky
Poppins headlines. The reference bar is Clippfy's look (lime strip, floating header, pill highlight, 3D lime
buttons, solid lime closing block) with Captions/Cardboard patterns (prompt box with styles, style switcher,
editor + timeline, agent terminal). No stock or AI-generated footage anywhere: shots are illustrated CSS scenes,
so pages stay light and honest.

## Tokens (`app/globals.css` → `@theme`)

| Token | Value | Use |
|---|---|---|
| `volt` | `#BECE16` | Brand lime (from the brand swatch). CTAs, highlights, selected states |
| `volt-shadow` | `#7C870A` | The 3D "press" edge under lime buttons |
| `hot` | `#FF2D7A` | Secondary accent, sparingly (Pro plan, one graphic) |
| `night` → `night-4` | `#0B0B0A` … `#232420` | Canvas → card → sunken → raised |
| `edge`, `edge-2` | `#2A2B26`, `#3A3C35` | Borders (default / hover) |
| `snow` | `#F3F3EC` | Primary text |
| `fog` | `#A3A59B` | Secondary text (≥ 6:1 on every surface) |
| `faint` | `#82847B` | Tertiary text, timestamps (≥ 4.5:1 on night/night-2) |
| `ink` | `#0E0F0C` | Text on lime (11:1) |

Type: **Poppins** 800 for display (`font-display`), **Inter** for UI and body, Geist Mono for timecodes. All fonts are
self-hosted open-license files in `public/fonts` — the same files the renderer burns into exports.

Scale: headings `clamp(32px, 4.2vw, 52px)` (sections) and `clamp(40px, 6.6vw, 84px)` (hero), body 15–17px,
UI labels 12–14px. Radius: 12px controls, 22px cards, phone frames in container units.

## Components

| Component | File | Notes |
|---|---|---|
| Button / ButtonLink (`volt`, `outline-dark`, …) | `components/ui.tsx` | Lime = primary, one per view. 3D edge collapses on press |
| Scene | `components/scenes.tsx` | Illustrated out-of-focus shot (8 settings) + color grades |
| CaptionLine | `components/captionLine.tsx` | Caption chunk drawn with the renderer's numbers in container units |
| PhoneMock | `components/marketing/mock.tsx` | Device frame + scene + animated captions + hook |
| EditorMock | `components/marketing/EditorMock.tsx` | Hero: chat, preview, inspector, timeline with playhead |
| StyleSwitcher, ChatDemo, CaptionStudio | `components/marketing/*` | Interactive demos (tabs / radiogroup) |
| PricingTable | `components/marketing/PricingTable.tsx` | 4 plans from `lib/plans.ts`; missing features shown crossed out |
| PaywallHost / `openPaywall()` | `components/app/Paywall.tsx` | Upgrade dialog → Whop checkout |

## States

- **Composer**: idle → uploading (per-file progress) → starting → redirect. Errors sit under the field; plan
  errors (`quota`, `plan`, `limit`, `app_editor`) also open the paywall.
- **Paywall**: loading plan (fetches `/api/me`) → plans → opening checkout (spinner on the chosen plan) → redirect
  to Whop. `billing_disabled` shows an inline alert; in development the buttons switch plans directly.
- **Editor**: queued / editing (progress + stage) / ready / failed (retry keeps the same settings, including
  enhance mode). Free exports show "Remove watermark".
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

- One loud thing per view (the pill, or one lime CTA). Everything else is quiet.
- Show the product, not decoration: mocks mirror real screens and real export numbers.
- No fake reviews, user counts or logos. Comparisons say where numbers come from.
- New caption font = font file in `public/fonts` + `@font-face` + `BUNDLED_FONTS` + a style entry (see
  architecture candidate 5 for folding these into one registry).
