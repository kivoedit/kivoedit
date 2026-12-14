# KivoEdit design system

A bright, conversion-first light theme: white surfaces and a light grey panel, near-black text, glossy electric-blue
buttons, hot pink only on the promo bar, semibold Inter headlines with one bold, underlined phrase. Product shots are
real KivoEdit edits of free stock clips (`npm run showcase`), never AI-generated footage. Every section has to earn its
scroll.

## Tokens (`app/globals.css` → `@theme`)

Token names are historical (`volt` = primary, `night-*` = surfaces, `snow` = main text); the values are the system.
Several older names now carry the same value as another token (for example `lime`, `accent` and `success` are all
near-black, `volt-soft` and `hot-soft` the neutral fill); the table lists the ones to reach for.

| Token | Value | Use |
|---|---|---|
| `volt` (`volt-bright`, `spark`, `blue-2`) | `#3461D1` | Primary, Kivo's knit blue: the glossy buttons, links, focus and selected states (white text on it) |
| `volt-deep` (`blue-3`) | `#005ED0` | Darker blue |
| `hot` (`pink-2`) | `#FF1461` | The promo bar only |
| `hot-dark` | `#D7004F` | Darker pink |
| `star` | `#F5B400` | Filled review stars |
| `canvas`, `night`, `night-2`, `paper`, `card` | `#FFFFFF` | Page and cards |
| `surface`, `night-3` | `#F7F9FC` | The grey panel, muted fills, inputs |
| `night-4`, `night-5` | `#EEF1F5`, `#E6E9EE` | Hover and selected fills, progress tracks |
| `volt-soft`, `hot-soft`, `lime-soft` | `#F1F3F6` | Soft neutral fills (no tint anywhere) |
| `edge` (`line`), `edge-2` (`line-2`) | `#E9ECF1`, `#D5D9DF` | Soft border; border |
| `snow`, `ink`, `deep` | `#151A3A` | Navy, Kivo's cap: main text, dark fills (the nav pill, the promo bar) |
| `fog` (`ink-2`) | `#3F434B` | Body copy |
| `faint` (`muted`) | `#6B6F76` | Meta text |
| `danger` | `#EF4444` | Errors |

The shadcn names (`primary`, `secondary`, `ring`, …) map onto the same palette for any shadcn-style component added to
`components/ui`. Shadows: `shadow-soft` (cards), `shadow-lift` (hover, the recommended plan), `shadow-nav` (header).

Type: **Inter** (variable) for everything, set by `next/font` in `app/layout.tsx`: headlines semibold with tight
tracking (about −0.035em), one phrase in bold with a soft grey underline (`.accent`); body 16–18px. **Space Grotesk**
draws the small uppercase `.eyebrow` labels, **Geist Mono** numbers and code, **Geist Pixel** only the error page's big
word. Poppins and the other caption fonts in `public/fonts` appear only where a preview shows burned-in captions or a
hook (the renderer's own font files).

Shape: buttons 14px (12px small), cards 20px, the grey panels 28px, full pills for chips. Buttons: `.btn` with a size
(`.btn-lg`, `.btn-md`, `.btn-sm`, `.btn-hero`) and a colour: `.btn-primary` (glossy blue with a sheen on hover) or
`.btn-white`. Every button carries a soft inner rim; app buttons from `components/ui.tsx` get it through
`.btn-glow`, `.glass-light` or `.glass-dark`. (The SVG distortion filter the glass chips once looked through is gone:
it made old GPUs filter every playing video behind a chip on every frame.)

## Components

| Component | File | Notes |
|---|---|---|
| Button / ButtonLink (`volt`, `hot`, `outline`, …) | `components/ui.tsx` | App buttons; `buttonClass()` for links styled as buttons |
| Scene | `components/scenes.tsx` | Illustrated out-of-focus shot (8 settings) + colour grades, for template cards without footage |
| CaptionSample | `components/art.tsx` | A caption style drawn with its real font, for the templates page and the start gallery |
| ShowcaseVideo / `clipById` | `components/marketing/media.tsx` | Real Pexels clips edited by the engine (`npm run showcase`); lazy, plays only while in view, starts paused for reduced-motion and Save-Data visitors |
| Hero, StatRow, PageHero | `components/marketing/Landing.tsx` | The landing hero and its facts, counted from the code (skills, templates, caption styles and languages) |
| ReviewWall, TrustedBy | `components/marketing/Reviews.tsx`, `TrustedBy.tsx` | Real reviews only; production shows nothing until real reviews exist |
| PricingTable | `components/marketing/PricingTable.tsx` | 4 plans from `lib/plans.ts`, every limit spelled out |
| Composer | `components/app/Composer.tsx` | Mode (AI edit, Add captions, Long video → Shorts), clips or links, prompt, quick requests, settings |
| StartGallery / `lib/formats.ts` | `components/app/StartGallery.tsx` | Template cards with real edits; each template sets style, length, pacing, captions, graphics and a brief for the AI |
| PaywallHost / `openPaywall()` | `components/app/Paywall.tsx` | Upgrade dialog → Whop checkout |
| Shell, TabBar, AccountSheet | `components/app/Shell.tsx` | Desktop: the icon rail and the top bar. Phones and tablets (below `lg`): a header and a bottom tab bar (Home, Projects, a round New, Connect, You); You opens a sheet with the plan, Upgrade and Sign out. The editor shows neither: its own header (with Back) sits on top and its panel is a sheet at the bottom (States → Editor on phones) |
| useDialog | `components/app/useDialog.ts` | The rules the paywall and the account sheet share: Tab stays inside, Escape closes, the page behind doesn't scroll, focus goes back to what opened it |
| MicButton | `components/MicButton.tsx` | Voice input: browser speech recognition, else a short recording transcribed by `/api/transcribe` (Groq) |
| StylePanel | `components/app/StylePanel.tsx` | The editor's Style tab: look cards (showcase posters; the picked one plays its clip unless lite, reduced motion or Save-Data), editing style, colour grade swatches, effect switches and motion graphics. "Re-edit with this style" sends only what changed as one settings change (an AI change), then shows its status in Chat |
| TimelineEditor, EditPanel, useDraft, history | `components/app/edit/*` | The editor's Edit mode: thumbnails per shot, drag to reorder, inspectors for clips, captions (transcript fixes), text and audio; undo and redo (100 steps, Discard included). Sends one hand edit on "Save changes" |
| Kivo | `components/brand/Kivo.tsx` | The mascot and its crew (Mascots, below) |

## Mascots

Kivo is the founder's knitted character (`assets/brand/kivo-source.png`): a cobalt-blue plush in a navy cap with a
smiling gold star and a red-and-white striped brim, with gold stars stitched on. It is the logo, the favicon and the
app icons, and the site's colours come from it: navy `#151A3A` (the cap), knit blue `#3461D1` (the yarn), gold
`#F5B400` (the stars) and the brim's candy stripe (`.candy`, `.candy-edge`; `.stitched-stars` behind the hero).

Four friends do the parts of an edit: Snip (cuts ✂️), Cap (captions 💬), Beat (sound 🎧) and Hue (looks 🎨). Each
designed style has its own friend too: Bold 📣 (Headline), Gloss 💎 (Chrome), Goldie ✨ (Gilded), Zap ⚡ (Pulse),
Prism 🔮 (Glass), Ruby 🌹 (Velvet), Doodle ✏️ (Notebook), Rad 📼 (Poster) and Atlas 🗺️ (Archive). Every friend is Kivo
knitted in its own yarn: `npm run mascots` (`scripts/build-mascots.ts`) recolours the yarn in the source picture,
keeping the knit texture, the cap and the eyes, and writes `public/brand/crew/<id>.webp` (360 px) and `<id>-sm.webp`
(140 px), about 35 and 8 KB, plus the logo head and the icons. The yarn colours and emojis are in
`components/brand/crew.ts`; the card colours in `kivo-art.ts` and `buddy-art.ts`.

- **Moods** (`mood`): idle, wave, listen, think, snip, paint, render, cheer, oops, sleep. An edit's status picks the
  mood (listening while transcribing, rendering while rendering, cheer when done, oops on errors).
- **The app's home** (`components/app/Home.tsx`): Kivo waves hello next to a speech bubble ("Good afternoon, Sam!"),
  then follows the composer (`onStageChange`): it listens while files are dragged over, cheers for a moment when
  footage lands, works while it sends and frowns at a problem. The bubble's second line says what to do next, or how
  many of your edits are running, with a link to them.
- **Reactions** (`Kivo.tsx`, CSS in `app/globals.css`): a slow breath, a hop with a squash when tapped, a bounce
  while cheering, a shake on an error, a tilt while thinking, and a nap after 30 s without input (idle only; `nap`).
  A mood pops its emoji up in a white bubble beside the character (👋 🤔 🎉 💤…); with `prop`, an idle friend shows its
  own emoji instead, so a row of style cards reads at a glance. The bubble hides on marks 64 px wide or less.
- **Cost:** pictures load lazily (`eager` for the hero's), only transform and opacity animate, mascots off screen
  pause, and the lite tier and reduced motion hold them still.
- Give `label` when a mascot means something on its own (the 404 page); otherwise it's hidden from screen readers.

## Old devices

`app/layout.tsx` runs a tiny script before the first paint and sets `html[data-tier]` to `lite` or `full`. Lite
means one of these: Chrome reports 2 GB of memory or less, or 2 CPU cores or fewer; Save-Data is on; the connection
is 2G; the visitor asked for reduced motion; or the address has `?lite=1` (for testing). Lite pages skip live blur
behind glass, endless animation and the mascots' body motion. Safari reports no memory, so iPhones count as full,
and the full tier is built to stay light too.

Marketing videos (`ShowcaseVideo`, `components/marketing/media.tsx`) load their file only when they are about to
scroll into view and pause off screen.

## The site's pages

Every page of the site lives in `app/(marketing)` with one shell: the pink announcement bar (it follows
`lib/offer.ts`), the pill header, the page, then each page's own footer. The 404 (`app/not-found.tsx`) uses the same
shell. Old `/v3` links go to the same page without it (`next.config.ts`). The Styles page stays at `/templates`:
`/styles` was once sent there permanently, and browsers remember that.

**The signature: every page plays like an edit** (`components/marketing/Signature.tsx`, `TimelineRail.tsx`,
`EndCard.tsx`). Inner pages open on `ClipHero`, a shot framed by viewfinder corners with a blinking REC chip. Titles
are boxed captions that light up word by word as they scroll (`CaptionWords`). A `Cut` (a dashed line with scissors,
a timecode and the next clip's name) sits between sections. A small editing timeline in the bottom corner shows each
section as a coloured clip, with Kivo riding the playhead. Pages end on a dark end card with a clapperboard strip
("That's a wrap"). The 404 is a clip missing from the timeline. Legal text lives in `components/legal` and is drawn by
`LegalPage`. Pricing follows `lib/offer.ts`: the beta card and what a beta account gets while checkout is off, the
trial, the plans and the comparison table once it's on.

## The studio look

The whole site is dark and cinematic, chosen with the UI UX Pro Max skill (`.claude/skills/ui-ux-pro-max`; its
"short video editor" palette: video pink on deep navy, with timeline blue). The marketing shell puts `.studio` on its
wrapper; inside it the colour tokens turn dark (`app/globals.css`, "STUDIO"), so every section follows at once. A
popup drawn outside the shell takes the same colours with `.studio-vars`. Pink (`hot`) is for what you click. Text
stays at 4.5:1 or better on the background.

- **3D, without lag.** Only CSS transforms and opacity move. The hero's stage (`HeroStage.tsx`) is a ring of the nine
  styles' poster images turning in perspective (one CSS animation), with one phone in front playing a real edit and
  a timeline under it. It leans toward the mouse and tips back as you scroll (one style write per frame). Cards with
  `data-tilt` lean toward the mouse with a soft light (`Tilt.tsx`: one listener for the whole page, mouse and trackpad
  only).
- **Grain**: one static noise tile over the page, never animated.
- **Off switches**: reduced motion, the lite tier and paused motion stop the ring, the playhead and the tilt, and
  show the same stage standing still.
- **Icons** are SVG (`components/icons.tsx`), not emoji, in the site's interface.

## Speed budget

- **Showcase loops** (`public/showcase`, listed in `lib/showcase.json`): 720×1280, 30 fps, at most 10 s and 1.2 MB.
  **Posters**: 540×960 JPEG, at most 40 KB.
- `npm run build` checks both first (`prebuild` runs `scripts/web-media.ts --check`) and stops if a file is over.
  `npx tsx scripts/web-media.ts --fix` re-encodes what's over, in place, and `npm run showcase` encodes new loops the
  same way (two-pass H.264 sized to the budget).
- **Pages**: the marketing pages are cached (no session read on the server: the nav reads the `kivo_in` hint cookie
  before paint), the first screen aims at about 300 KB in total with fonts, and no video downloads before it's needed.

## States

- **Composer**: idle → setting up → uploading → preparing → starting → redirect. While uploading, each thumbnail
  shows its own state (Next, a veil that lifts with the percentage, Retry, a blue tick, a red mark) and the line
  under the field says "2 of 5 sent · 38 of 120 MB · 4.2 MB/s · about 20 s left · keep this tab open"; closing the
  tab asks first. A dropped connection retries by itself (`uploadFile`, 3 more tries, waits while offline). If a
  Create still stops part-way (an upload, or a refusal), the button says Try again and picks up there: the same
  project, files already sent stay sent (`lib/upload-meter.ts` holds the speed maths, tested as `upload.meter`).
  Before Create, the line under the field says how long it takes ("takes about 1–2 min", plus the edits ahead of
  yours), from `POST /api/estimate`. A stopped edit reads "Edit stopped" with Kivo calm, never "didn't work".
  Errors sit under the field; plan errors (`quota`, `plan`, `limit`, `app_editor`) also open the paywall.
- **Paywall**: loading plan (fetches `/api/me`) → plans → opening checkout (spinner on the chosen plan) → redirect
  to Whop. `billing_disabled` shows an inline alert; in development the buttons switch plans directly.
- **Editor**: queued / editing (progress + stage) / ready / failed (retry keeps the same settings, including
  enhance mode). Free exports show "Remove watermark".
- **Editor on phones and tablets** (below `lg`): one screen tall, the preview on top. The panel is a sheet at the
  bottom, folded to its tabs and the chat box, or open (about half the screen; Edit opens lower so the timeline
  stays above it). A tab opens it and the open tab, tapped again, folds it; the handle folds and opens it with a
  tap, a swipe, Enter or Space. Sending from the folded box opens it, so the answer shows. The quality chip shows on
  phones only when a check found something.
- **Change a part** (the Chat tab): Select a part, in the timeline's header, then tap the part's first and last shot
  (one tap, then a request, for a single shot). The part is outlined in blue and the rest dimmed; a chip above the
  chat box names the shots and their times and says only this part changes, the box asks what should change there,
  and one-tap requests for the part (Different shot, More motion, Calmer, Add a callout, Remove it) take the quick
  fixes' place. Remove it is a free hand edit, in the preview at once; the rest go to the AI, which changes only those
  shots and their text, and every other shot renders exactly as it was. The message reads "Shots 2–3: …". Picking
  waits while a change renders, and the part clears when a change starts or another version is on screen.
- **Chat while an edit renders**: the status card has Stop. Requests typed meanwhile show as waiting bubbles ("Sends when
  the change on screen is done (keep this page open)", Remove) and go in order once it's done, each read against the
  version it made; Stop clears them.
- **Edit mode**: loading timeline → clean → "Unsaved changes" (a status badge in the editor; "Save changes" and
  Discard enabled) → saving and rendering → the new version loads clean. Undo and redo sit left of "Save changes"
  (Ctrl/⌘+Z, Shift+Ctrl/⌘+Z, Ctrl+Y; a text field keeps its own undo). A burst of the same change (typing, a drag, a
  slider) is one step; their labels name the change ("Undo: Moved shot 2"). The history survives the version a save
  makes and resets when another version is opened. Split at playhead needs a clean timeline (the playhead
  belongs to the rendered video). Hand edits don't use the plan's videos; AI chat changes use the plan's free changes.
- **Dev setup banner** (development only): names missing keys (Claude → AI editing; Groq → captions and the backup AI) and an empty music
  library.
- **Motion**: looping animations and videos start paused for reduced-motion and Save-Data visitors (`lib/motion.ts`);
  entrance animations still finish so nothing stays invisible. No page shows a pause control at the moment.

## Accessibility — what was checked

Targets: WCAG 2.2 AA.

- 1.4.3 Contrast, computed from the tokens: snow on white 19.6:1, fog on white 9.9:1, faint on white 5.1:1 and on the
  grey panel 4.8:1. Below AA for normal-size text: white on `volt` 4.2:1 (the 15–17px button labels) and white on
  `hot` 3.8:1 (the promo bar's 12.5px text).
- 2.1.1 Keyboard / 2.4.7 Focus visible: global `:focus-visible` ring; tabs, radiogroups, slider and dialog are
  operable by keyboard.
- 2.2.2 Pause, Stop, Hide: **open.** Looping motion pauses only for reduced-motion and Save-Data visitors; other
  visitors have no pause control (`setMotionPaused` in `lib/motion.ts` is ready for one).
- 2.4.1 Bypass blocks: skip link on site and app. 2.4.11 Focus not obscured: `scroll-padding-top` under the sticky header.
- 4.1.2 Name, role, value: dialog `aria-modal` + labelled; tabs/radios expose `aria-selected`/`aria-checked`; nav exposes `aria-current`.
- 2.5.8 Target size: interactive targets ≥ 24px (checked on a 375px viewport).

Not verified: screen-reader passes (NVDA/VoiceOver), 200% zoom reflow on every page, and real-user testing.
These need to happen before claiming conformance.

## Rules of thumb

- One loud thing per view (the underlined phrase, or one blue CTA). Pink punctuates, never dominates.
- No fake urgency: no countdowns, fake discounts, reviews or "someone just bought" toasts.
- Show the product, not decoration: mocks mirror real screens and real export numbers.
- No fake reviews, user counts or logos. Counts on the site come from the code (`lib/plans.ts`, `engine/types.ts`).
- New caption font = font file in `public/fonts` + `@font-face` in `app/globals.css` + `BUNDLED_FONTS` in
  `engine/fonts.ts` + a style entry in `engine/captionStyles.ts`.
