# KivoEdit

**Raw footage in, scroll-stopping video out.** Drop clips or paste a link, describe the edit, and KivoEdit cuts, captions, adds motion graphics and sound effects, and syncs everything to the beat. Keep editing by chatting — in KivoEdit, or from Claude, Cursor and ChatGPT over MCP.

Full product spec: [docs/SPEC.md](docs/SPEC.md).

## Features

| Area | What works |
|---|---|
| Formats | Pick what you want — Viral reel, Talking head, Podcast clip, Gym montage, Travel vlog, Cinematic, Aesthetic/GRWM, Recipe, Polish my edit — and KivoEdit sets everything; typing is optional |
| Voice | Say your edit instead of typing (browser speech recognition, Groq fallback) in the composer and the editor chat |
| Input | Upload up to 30 clips (drag & drop) · paste Google Drive / Dropbox / direct video links (SSRF-safe download) · YouTube/TikTok/Instagram only if `YTDLP_PATH` is set (off by default) |
| Editing | 7 styles (Hype, Aesthetic, Cinematic, Funny, Vlog, Fitness, Talking head) or **Auto** · beat-synced cuts with zoom hits on the beat · slow-motion highlights on 50/60 fps footage · zooms/shakes/pans · flash/zoom/whip/dip transitions · per-style colour grade · subject-aware reframing · 9:16, 1:1, 16:9 |
| Talking head | Removes pauses and filler words ("um", "uh"), punch-in jump cuts, sentences never cut mid-word. Without a transcript, speech is found from the audio and cut at pauses (never chopped or buried under music) |
| Motion graphics | Kinetic hook titles in four looks (boxed, cinematic, handwritten, comic) · number count-ups · slide-in callouts · numbered lists · impact words · end cards · progress bar (Off / Subtle / Rich) |
| Audio | Music matched to the style with ducking under speech · **sound design**: every effect tied to something on screen or a word worth underlining, from SFX Kit by Wyzowl (194 CC0 sounds, `npm run sfx:kit`), placed on its sync point and lowered under speech |
| Finishing | **B-roll** cutaways from Pexels/Pixabay when the speaker names something visual · **auto zooms** on key words · **3D emoji pops** on captions (Fluent Emoji, MIT) · **key words** in a second caption colour — see docs/APIS.md for the keys |
| Captions | 12 styles on bundled fonts, word-by-word highlight, any language (Whisper), position (top/middle/bottom) and size, per-word corrections that stick across versions |
| Chat edits | Plain-language changes ("make it 20s", "switch to square", "remove the motion graphics") + one-tap fixes; every change is a new version |
| Timeline editor | After the AI's cut: real frame thumbnails, drag to reorder, trim, split at the playhead, speed, motion, transitions, framing, per-shot sound, add shots from any clip, caption style/position/size, transcript fixes, text overlays, music/clip volume, SFX. Rendered exactly as arranged (no AI), free |
| AI | One Groq key: a vision model views every clip, gpt-oss-120b plans the edit and chat changes, Whisper writes the captions. A fallback model steps in when the planner fails, and a rule-based editor when there's no key or the AI is down |
| MCP | `/api/mcp` (Streamable HTTP) with personal API keys — tools: create from links, upload files, start, status, plain-words edit, **read timeline**, **exact timeline edits** (delete/move/trim/split/add shots, captions, caption fixes, text, audio), list |
| Plans | Free / Agent / Creator / Pro, counted in videos; reserve on start, refund on failure; free AI changes per video; hand edits always free |

## Status

| Step | What | Status |
|---|---|---|
| 1 | Engine: analyze → plan → motion graphics → render + SFX | ✅ Tested on generated clips |
| 2 | Web app: marketing site, login, composer, editor with timeline & chat, connections, billing | ✅ Tested end to end locally |
| 3 | Backend: API, Postgres job queue, worker, link import, API keys, MCP server, plans & limits | ✅ Tested end to end locally (incl. MCP client calls) |
| 4 | AI key (Groq) on real footage | ⏳ Needs the key and real clips |
| 5 | Payments: Whop checkout, plan switches, cancel/resume, manage billing, webhooks, quotas by billing period | ✅ Built; signed webhook lifecycle tested locally — needs your Whop account for real checkout |
| 5b | Google sign-in keys, email (Resend) | ⬜ Needs provider accounts |
| 6 | Deploy: Dockerfile, `compose.prod.yml` (Caddy HTTPS + web + worker + Postgres), migrations, health check, backups, raw-clip retention, Linux fonts | ✅ Built and tested in Docker locally — see [docs/DEPLOY.md](docs/DEPLOY.md) |
| 7 | Licensed music library | ⬜ |

## Run the full app locally

```bash
npm install
npm run services:up      # Postgres in Docker (port 5433)
npm run db:push          # create tables
npm run dev              # web app → http://localhost:3100
npm run worker           # in a second terminal: runs the edit jobs
```

> Both must run. The worker reads `.env` once at start — restart it after adding keys. In development the app shows a
> "Dev setup" banner listing any missing keys.

Sign in with email: in development the sign-in link is printed in the `npm run dev` terminal (set `RESEND_API_KEY` to send real emails). On **Plan & billing** you can switch plans to test limits (dev only, `ALLOW_DEV_PLAN_SWITCH=true`).

### How the app fits together

```
Browser ── Next.js (pages + /api) ── Postgres (users, projects, versions, jobs, usage)
   │  signed upload URLs                 ▲
   ▼                                     │ claim job (FOR UPDATE SKIP LOCKED)
Storage (dev: .volt/storage · prod: R2) ◄─ Worker (npm run worker) ── engine (FFmpeg + Groq: vision, gpt-oss, Whisper)
```

- Videos are reserved from the plan when a job is queued and refunded automatically if it fails.
- Each video includes free chat edits (Free 3 · Creator 5 · Pro 10); after that a change counts as a video.
- Scale by running more `npm run worker` processes or servers against the same database.
- The web API and the MCP server share `lib/actions.ts`, so both behave identically.

### Payments (Whop)

Whop runs checkout (cards, Apple Pay, Google Pay and local methods depending on the buyer's country), renewals, receipts and payouts. KivoEdit never touches card data; it only reacts to Whop's signed webhooks.

1. Create a Whop account and a company at whop.com. Work in **sandbox** first (`WHOP_ENVIRONMENT=sandbox`, sandbox.whop.com).
2. Create a product **KivoEdit** with recurring plans: Agent ($9/mo, optionally $90/yr), Creator ($19/mo, optionally $190/yr) and Pro ($39/mo, optionally $390/yr). Optional INR-priced copies for India. Agent = edits through the customer’s own AI (MCP + agent skill); Creator/Pro add the in-app editor. Set the plans to **hidden** so people buy through KivoEdit (that's how the purchase is linked to their KivoEdit account).
3. Developer → **API keys** → create a company key → `WHOP_API_KEY`.
4. Developer → **Webhooks** → add `<APP_URL>/api/webhooks/whop` with the `membership.*` events (activated, deactivated, updated, cancel_at_period_end_changed) → copy the signing secret → `WHOP_WEBHOOK_SECRET`.
5. Paste each plan id (`plan_…`) into `WHOP_PLAN_*` in `.env`, restart, and buy a plan with a test card on **Plan & billing**.
6. For local webhook testing, expose port 3100 with a tunnel (e.g. `cloudflared tunnel --url http://localhost:3100`) and use that URL in step 4.
7. Go live: `WHOP_ENVIRONMENT=production` with production keys and plan ids, and `ALLOW_DEV_PLAN_SWITCH=false`.

How it works: KivoEdit creates a Whop checkout with the user's id in its metadata. `membership.*` webhooks (signature-verified, idempotent by webhook-id, out-of-order safe) update `subscriptions` and the user's plan. Cancel keeps the plan until the period ends ("Keep my plan" undoes it). Switching plans starts the new plan right away and the old one stops renewing but runs out the days already paid for. Paid quotas count from the start of the billing period.

### Connect an AI assistant (MCP)

Create a key in **Connections**, then e.g. for Claude Code:

```bash
claude mcp add --transport http kivoedit http://localhost:3100/api/mcp --header "Authorization: Bearer kv_sk_…"
```

The Connections page has copy-paste setup for Claude Desktop, Cursor and ChatGPT. ChatGPT needs a public https URL (works after deploy).

### Dev tools

- `npx tsx scripts/dev-graphics.ts <jobDir> out/graphics.mp4` — render every motion-graphic type over an existing edit.
- `npm run smoke:mcp` (with `VOLT_API_KEY=kv_sk_…`) — end-to-end test through the MCP API: signed uploads, an edit and a chat change.
- `.env` dev-only switches: `ALLOW_DEV_PLAN_SWITCH`, `ALLOW_PRIVATE_URLS` (link import from localhost), `MUSIC_DIR=samples/music` (generated test beat). Remove them in production.

### Design

Tokens, components, states and the accessibility checks that were run are in [docs/DESIGN.md](docs/DESIGN.md).

### Costs

See [docs/COSTS.md](docs/COSTS.md) for every API price, the AI cost per video and the margin per plan.

### Caption fonts

Twelve caption styles use open-license Google Fonts (OFL / Apache) bundled in `public/fonts`. The renderer (libass) and the website load the same files, so previews match exports on every machine. `npx tsx scripts/caption-fonts-check.ts` renders one frame per style to `out/caption-fonts/sheet.png`.

### Agent skill

`lib/skills/SKILL.md` is the source for the agent skills on Connections → "Add the KivoEdit skill": a zip for Claude (claude.ai and Desktop), `SKILL.md` for Claude Code, `kivoedit.mdc` for Cursor and an `AGENTS.md` section for Codex, each with the deployment address filled in. Downloads (`/api/skills/:tool`) are a paid-plan perk.

## Engine quick start (CLI) (Windows / macOS / Linux)

Requirements: Node 22+, FFmpeg 6+ with libass, libx264 and zscale (`ffmpeg -filters | grep ass`).

```bash
npm install
npm run samples
npm run edit -- samples/clips --music-dir samples/music --vibe hype --length 15 --animation max -o out/test.mp4
```

### Use real footage

```bash
npm run edit -- "C:/path/to/clips" --vibe vlog --length 30 --captions karaoke
```

Options: `--vibe aesthetic|hype|cinematic|funny|vlog|fitness` · `--length 15|30|45|60|90` · `--animation minimal|medium|max` · `--captions bold|karaoke|minimal|boxed|neon|classic|off|auto` · `--music auto|none|original` · `--note "..."` · `--res 1080p|720p` · `--watermark` · `--seed N` (a different seed gives a different edit).

### Turn on the AI

1. `cp .env.example .env`
2. Add `GROQ_API_KEY` (console.groq.com/keys). This one key views the clips, plans the edit and chat changes, and writes and translates the captions. The free tier is for testing (set `VISION_PARALLEL=1` and `VISION_MAX_FRAMES=12` on it); production needs Groq's paid Developer tier.
3. Restart the worker. Optional: `GROQ_PLANNER_MODEL`, `GROQ_FALLBACK_MODEL` and `VISION_MODEL` pick the models (defaults `openai/gpt-oss-120b`, `openai/gpt-oss-20b` and `qwen/qwen3.8-27b`; `VISION_MODEL=off` analyses with FFmpeg only). `npm run check` tests the key and the models.

Full setup and prices: [docs/COSTS.md](docs/COSTS.md).

Without a key, KivoEdit still works: it uses basic footage analysis (motion, color, brightness) and a rule-based editor. That's the fallback if the AI is down.

## How the engine works

```
clips ─► ingest (probe, hash, HDR detect)
      ─► analyze each clip   Groq vision model views contact sheets of a 640p/10fps proxy → moments with
                             interest/quality/subject position/hook; FFmpeg adds motion and sound
                             (fallback: FFmpeg measurements only)    cached by file hash
      ─► transcribe speech   Groq Whisper, word timestamps           cached by file hash
      ─► plan                gpt-oss-120b writes the plan (JSON)     (fallback: gpt-oss-20b, then rule-based editor)
      ─► finalize            code validates + fixes the plan: clamp times, allowed effects only,
                             no duplicate footage, cuts snapped to the beat, exact target length
      ─► render              each shot in parallel (crop to 9:16 around subject, zoom/shake/pan,
                             transitions) → one final pass: join + captions/text/watermark (ASS) + music mix with ducking
```

Rule: **the AI decides what to show; plain code decides how to render it.** A bad AI answer can't produce a broken video.

| File | Job |
|---|---|
| `engine/pipeline.ts` | Runs every stage, caching, fallbacks, cost tracking |
| `engine/presets.ts` | The 6 vibes as data (pacing, effects, transitions, music mood) |
| `engine/captionStyles.ts` | The 6 caption looks |
| `engine/analyze-vision.ts` / `analyze-heuristic.ts` | Footage understanding (Groq vision model / FFmpeg measurements) |
| `engine/transcribe.ts` | Groq Whisper |
| `engine/plan-ai.ts` / `plan-rules.ts` / `finalize.ts` | Edit planning and validation |
| `engine/render.ts` / `captions.ts` | FFmpeg render and ASS captions |
| `engine/music.ts` | Music library + beat grid |

Each run writes `.volt/jobs/<id>/` with `edl.json` (the edit plan), `analysis.json` and `report.json` (timings, cost, warnings).

## Before launch (open items)

- **Music:** `assets/music/manifest.json` is empty. Add only tracks we hold a license for (with BPM and first-beat offset). `samples/music` is a generated test beat for development only.
- **Real-footage checks:** iPhone HDR (HLG) tone-mapping, 4K/60fps, portrait rotation, long clips.
- **AI models and cost:** the defaults are `openai/gpt-oss-120b` (planner), `openai/gpt-oss-20b` (fallback) and `qwen/qwen3.8-27b` (vision); `npm run check` confirms the account lists the planner and vision models. Move Groq to its paid Developer tier. The per-edit cost on the Groq-only setup is still to be measured.
