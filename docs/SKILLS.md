# KivoEdit's skills

KivoEdit's skills are its 9 styles. Each style is a look the engine draws plus a skill: a playbook in plain words that
Claude reads before it edits a video in that style. Nothing else is called a skill.

## The 9 styles

| Style | Friend | Made for | Skill |
|---|---|---|---|
| Headline | Bold | Speaker with large keyword type | `headline.md` |
| Chrome | Gloss | Metallic type and glass evidence graphics | `chrome.md` |
| Gilded | Goldie | Warm gold type and cinematic speaker scenes | `gilded.md` |
| Pulse | Zap | Electric-blue keyword beats | `pulse.md` |
| Glass | Prism | Luminous paths, cards and diagrams | `glass.md` |
| Velvet | Ruby | Wine studio, phone card and gold accents | `velvet.md` |
| Notebook | Doodle | Paper page, speaker cards and built-up type | `notebook.md` |
| Poster | Rad | Changing retro poster scenes | `poster.md` |
| Archive | Atlas | Voiceover paper collage and maps | `archive.md` |

The files are in `engine/editor-skills/`. Each template has one server-only skill file containing its design kit,
reference contract, rhythm, worked edits, and review checks. The nine licensed reference edits guide these contracts;
new exports use each customer's own footage and words.

## What every style shares

Seven shorter playbooks hold the craft the 9 styles have in common. No one picks them; they make every style's edit
better.

| File | When Claude reads it | What it covers |
|---|---|---|
| `grammar.md` | Always | The editing grammar every style shares, and how to carry it out with the tools |
| `review.md` | Always | Checking a render like a senior editor: what to fix and what to leave alone |
| `hook.md` | When it needs it | The opening and the story: the first line, cutting the warm-up, the order |
| `cutting.md` | When it needs it | Pauses, fillers, false starts, retakes, cuts on word edges, hiding jump cuts |
| `captions.md` | When it needs it | When captions are on, where they sit, which style fits, fixing misheard words |
| `motion-graphics.md` | When it needs it | Which graphic acts out which line, timing to the word, never inventing facts |
| `sound.md` | When it needs it | Music under the voice, its level, sound effects, when to keep the room sound |

## How Claude uses them

- **The first edit (the AI director).** On a video of someone talking, Claude Opus 5.5 gets `grammar.md`,
  `review.md`, and the style's skill with its worked edits in its instructions, plus the names of the five other files,
  which it reads with its `read_skill` tool when it needs them. It edits the draft, looks at 8 frames of its render
  and makes one round of fixes. How many directed edits each plan gets is in `lib/plans.ts`.
- **Chat changes.** The chat editor gets the same style notes. A change the style won't show is refused with the
  reason instead of guessed at, for example a camera move in Headline, whose camera stays locked on the head.
- **No separate API.** The skills are files KivoEdit sends to Claude with each request. The only AI connections are
  Anthropic (Claude) and Groq (captions): see [APIS.md](APIS.md).
- **AI agents.** `kivoedit_list_skills` (MCP) returns the 9 styles. An agent passes one's id as `look`.

The code: `engine/editor-skills.ts` loads the files and picks them for a look, `engine/agent-tools.ts` runs the
director and the chat editor, and `lib/styles.ts` holds each style's card and friend.

## Adding or changing a skill

1. Each file starts with front matter between `---` lines: `name`, `kind` (`core`, `style`, `examples` or `general`),
   `description`, and `looks` for a style file.
2. A new style also needs its look (`engine/looks/` and `engine/design.ts`), a card in `lib/formats.ts` and
   `lib/styles.ts`, and a friend in `components/brand/buddy-art.ts`.
3. Run `npm run skills:check`. The `skills.<style>-examples` tests fail if a worked edit's giant words or drawn
   graphics differ from what the look really draws, and `skills.files` checks the one-file-per-template contract.

## Rules for anything from outside

1. Read the licence file, not the badge. No licence means no use. AGPL and GPL never enter the service.
2. Prefer the technique over the dependency. A filter recipe we own is cheaper than a runtime we have to patch.
3. Nothing from an outside repository runs on our servers, and no install script from one has been run.
4. A new runtime (Python, Chrome, a model) needs a security review and a cost estimate before it reaches the worker.
5. Styles, friends and skills are our own originals. A reference video is studied, never copied.

## What the engine does on every video

Cutting pauses, captions, sound levels, colour, motion graphics and the quality check are the engine's own FFmpeg
code, not skills. `npm run skills:check` proves them offline and for free (no API key is used, nothing is uploaded).
Its `doctor` test checks that the installed FFmpeg has every filter and encoder they rely on
(`engine/ffmpeg-check.ts`). The quality check is described in [OPERATIONS.md](OPERATIONS.md#quality-check-on-every-video).
The November 2026 notes on the open-source projects studied for these techniques, with their licences, are in this
file's history: `git show 97842b0:docs/SKILLS.md`.
