# KivoEdit

The AI video editor for raw clips ([kivoedit.com](https://kivoedit.com)). Drop clips or paste a link, pick a template
or describe the edit, and KivoEdit cuts, captions, adds music, sound effects and motion graphics, and syncs it all to
the beat. Change anything afterwards in plain words, by hand on the timeline, or from Claude, ChatGPT and Cursor over
MCP.

## What it does

New developer? Start with [`docs/DEVELOPER.md`](docs/DEVELOPER.md): how the whole system works today.

Counted from the code at the time of writing; the site shows the live numbers from the same lists.

- **9 pro styles** (`lib/formats.ts`): headline, chrome, notebook, gilded, velvet, poster, pulse, glass and archive,
  each with its own editing playbook in `engine/editor-skills/`, plus "AI decides" and "Add captions" (keep your cut).
- **Captions** word by word in **12 styles** on bundled open-license fonts, in **8 languages** (English, Spanish,
  Portuguese, French, German, Italian, Indonesian, Hindi).
- **Motion graphics**: hook titles in **5 looks**, count-ups, callouts, lists, impact words, end cards and a progress
  bar.
- **9 styles, each with its own AI editing skill**: Headline, Chrome, Gilded, Pulse, Glass, Velvet, Notebook, Poster
  and Archive. The skills are playbooks in `engine/editor-skills` that Claude reads before it edits (see
  [docs/SKILLS.md](docs/SKILLS.md)); `npm run skills:check` runs every check offline.
- **Music**: 7 royalty-free tracks synthesized in code by `scripts/make-music.ts`. Sound effects from the CC0 SFX Kit
  (`npm run sfx:kit`).
- **MCP server** with 13 tools at `/api/mcp` (make, look at, read and exactly edit videos; see `docs/MCP.md`), and an
  agent skill (`lib/skills/SKILL.md`) for Claude, Codex and Cursor.
- **Plans**: the $1 trial (3 days of Creator with 1 video), then Agent, Creator and Pro, counted in videos, with prices
  and limits in `lib/plans.ts`. There is no free plan: an account with no plan can add clips, but makes and changes
  nothing until the trial or a plan starts. A video starts from up to 30 clips.

## Run it locally

Needs Node 22+, Docker Desktop (for Postgres) and FFmpeg 6+ with libass (`ffmpeg -filters | grep ass`).

```bash
npm install
cp .env.example .env     # set BETTER_AUTH_SECRET (32+ random characters); npm run setup -- --ai adds the AI keys
npm run services:up      # Postgres in Docker (port 5433)
npm run db:push          # create the tables
npm run dev              # web app → http://localhost:3100
npm run worker           # in a second terminal: runs the edit jobs
```

- Both processes must run. The worker reads `.env` once at start: restart it after adding keys.
- Email sign-in links are printed in the `npm run dev` terminal until `RESEND_API_KEY` is set.
- **Plan & billing** has a plan switch for testing limits (`ALLOW_DEV_PLAN_SWITCH=true`, development only).
- The app shows a "Dev setup" banner for anything missing; `npm run check` tests every integration (read-only, free).
- The AI: `ANTHROPIC_API_KEY` (Claude views the clips and plans the edits) and `GROQ_API_KEY` (Whisper captions, and the
  backup AI). Without Claude, Groq does the AI work; without Groq there are no captions; with neither KivoEdit still
  edits, from FFmpeg's measurements and a rule-based editor.

The engine also runs without the web app:

```bash
npm run samples          # generated test clips in samples/
npm run edit -- samples/clips --vibe hype --length 15 -o out/test.mp4
npm run edit -- --help   # every option
```

## How it's built

```
Browser ── Next.js 16 (pages + /api + /api/mcp) ── Postgres (users, projects, versions, jobs, usage)
   │  signed upload URLs                               ▲
   ▼                                                   │ claim job (FOR UPDATE SKIP LOCKED)
Storage (dev: .volt/storage · prod: Supabase) ◄──── Worker (npm run worker) ── engine (FFmpeg + Claude + Groq)
```

- **Engine** (`engine/`): ingest → view each clip (Claude reads contact sheets of its frames, Groq's vision model when
  it can't; FFmpeg adds motion and sound) → transcribe (Groq Whisper) → plan (Claude: Opus plans, Sonnet makes chat
  changes, Haiku views clips; then Groq's gpt-oss models; then a rule-based editor)
  → finalize (plain code checks and fixes the plan) → render (FFmpeg, ASS captions, Chromium for the designed looks,
  the MODNet model for the person cut-out). The AI decides what to show; code decides how to render it, so a bad AI
  answer can't produce a broken video. Claude (Anthropic) is the main AI and Groq the backup and captions.
- **Web app and MCP** share `lib/actions.ts`, so the app, the API and outside agents behave the same.
- **Plans** reserve a video when a job is queued and refund it if the job fails. Hand edits on the timeline use no AI
  and no videos.
- **Accounts**: Better Auth (email links through Resend, Google). For the private test, `SIGNUP_ALLOWLIST` makes
  sign-up invite-only and `FOUNDER_EMAILS` gives founders Pro's limits while checkout is off
  ([docs/OPERATIONS.md](docs/OPERATIONS.md#sign-in-protection)). **Payments**: Whop. **Storage**: local disk in
  development, Supabase Storage through its S3 API in production. **Errors and alerts**: Sentry and a Discord or
  Slack webhook.
- Each run writes `.volt/jobs/<id>/` with `edl.json` (the plan), `analysis.json` and `report.json` (timings, cost
  estimate, warnings).

## Docs

| Doc | What's in it |
|---|---|
| [docs/LAUNCH.md](docs/LAUNCH.md) | Every account and key, step by step, with a check for each |
| [docs/DEPLOY.md](docs/DEPLOY.md) | The production server: Docker, Caddy, Supabase Storage, and what one 2 vCPU server can render |
| [docs/OPERATIONS.md](docs/OPERATIONS.md) | Alerts, health check, logs, disk, backups and restore |
| [docs/COSTS.md](docs/COSTS.md) | Every price, the AI cost per video and the margin per plan |
| [docs/APIS.md](docs/APIS.md) | Each outside API, what it powers, and what was turned down |
| [docs/SKILLS.md](docs/SKILLS.md) | The 9 styles' skills, how Claude uses them, how to add one |
| [docs/DESIGN.md](docs/DESIGN.md) | Tokens, components, states and the accessibility checks |
| [docs/REVIEWS.md](docs/REVIEWS.md) | How reviews and reviewer photos work (real ones only) |
