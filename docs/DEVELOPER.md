# KivoEdit for developers: how everything works today

Start here if you are new to the codebase. It explains the whole system end to end, where each part lives, how a
change reaches kivoedit.com, what is set up and what is left. The other docs go deeper on one topic each; this one
links to them rather than repeating them.

Status at the time of writing (December 2026): **founder testing**. Sign-up is invite-only, payments (Whop) are not
connected yet, and the site at kivoedit.com shows the original design with the $1 trial offer.

---

## 1. What KivoEdit is

An AI video editor. A user drops raw clips (or pastes a link), picks a style or describes the edit, and gets a
finished vertical video: cuts, word-by-word captions, music, sound effects, motion graphics, colour. They can then
change anything by chatting ("make the hook shorter"), by hand on a timeline, or from Claude / ChatGPT / Cursor over
MCP.

## 2. The stack

| Part | Technology | Where |
|---|---|---|
| Web app, pages and API | Next.js 16 (App Router), React 19, Tailwind v4 | `app/`, `components/` |
| Database | Postgres 17 with Drizzle ORM | `db/schema.ts`, `db/migrations/` |
| Background jobs | A Node worker process that claims jobs from Postgres | `worker/` |
| Video engine | TypeScript around FFmpeg 6+ (libass captions), headless Chromium for designed graphics, an ONNX model for person cut-outs | `engine/` |
| AI | Claude (Anthropic) as the main AI; Groq for Whisper captions and as the backup AI | `engine/ai.ts`, `engine/claude.ts`, `engine/config.ts` |
| Sign-in | Better Auth: email magic links (Resend) and Google | `lib/auth.ts` |
| File storage | Local disk in development, Supabase Storage (S3 API) in production | `lib/storage.ts` |
| Payments | Whop (built, not connected yet) | `lib/billing.ts`, `app/api/webhooks/whop` |
| Errors and alerts | Sentry, plus a Discord/Slack webhook | `lib/sentry.ts`, `lib/alert.ts` |
| Hosting | One Hostinger VPS running Docker Compose: Caddy (HTTPS), web, worker, Postgres | `compose.prod.yml`, `deploy/` |

> **Next.js note:** this is a newer Next.js than most training data. Read `AGENTS.md` and the guides in
> `node_modules/next/dist/docs/` before writing Next code. Middleware is `proxy.ts`.

## 3. The big picture

```
Browser ── Next.js (pages + /api + /api/mcp) ── Postgres (users, projects, versions, jobs, usage)
   │ signed upload URLs                              ▲
   ▼                                                 │ claim job (FOR UPDATE SKIP LOCKED)
Storage (dev: .volt/storage, prod: Supabase) ◄── Worker (npm run worker) ── engine (FFmpeg + Claude + Groq)
```

Two processes always run: **web** (`npm run dev` / the `web` container) and **worker** (`npm run worker` / the
`worker` container). The web app never renders video; it only queues jobs. The worker never serves pages.

## 4. What happens when someone makes a video

1. **Project and uploads.** The app creates a project (`lib/actions.ts` `createProject`), asks for signed upload
   URLs (`/api/projects/[id]/uploads`), the browser uploads straight to storage, then calls
   `/api/projects/[id]/uploads/complete`. Links (YouTube, TikTok, Drive) go through `addLinks` and `lib/importer.ts`.
2. **Generate.** `/api/projects/[id]/generate` calls `startGeneration` in `lib/actions.ts`. It checks the plan's
   limits (`lib/plans.ts`, `lib/usage.ts`, `lib/access.ts`), **reserves one video** from the allowance, and inserts a
   row in `jobs` (`lib/jobs.ts` `enqueueJob`).
3. **Worker claims it.** `worker/index.ts` loops, calls `claimJob` (Postgres `FOR UPDATE SKIP LOCKED`, so several
   workers never take the same job), writes a heartbeat to `worker_heartbeats`, and runs `processJob` in
   `worker/process.ts`.
4. **The engine runs** `runEdit` in `engine/pipeline.ts`:
   - **ingest** (`ingest.ts`): probe each clip, make light proxies.
   - **view the clips** (`analyze-vision.ts`): Claude reads contact sheets of frames; Groq's vision model if Claude
     is unavailable; FFmpeg measures motion, loudness and scene cuts (`analyze-heuristic.ts`).
   - **transcribe** (`transcribe.ts`): Groq Whisper, word by word, for captions and speech cuts.
   - **plan** (`plan-ai.ts`, `plan-speech.ts`, `plan-part.ts`): the AI writes an edit plan (EDL). The 9 styles each
     have a playbook in `engine/editor-skills/` that Claude reads first (`docs/SKILLS.md`). If no AI works, the
     rule-based editor `plan-rules.ts` plans it.
   - **finalize** (`finalize.ts`, `enhance.ts`): plain code checks and repairs the plan. *The AI decides what to
     show; code decides how to render it*, so a bad AI answer cannot produce a broken video.
   - **render** (`render.ts`, `ass.ts` for captions, `graphics-*.ts` / `html-layer.ts` for designed graphics in
     Chromium, `cutfx.ts` + `assets/models/modnet.onnx` for the person cut-out, `music.ts`, `sfx*.ts`).
   - **QC** (`qc.ts`): checks the finished file.
5. **Result.** The worker uploads the MP4, writes a `versions` row, posts chat notes in `messages`, and finishes the
   job. **If it fails, the reserved video is refunded** (`failAndRefund`). Each run also leaves
   `.volt/jobs/<id>/edl.json`, `analysis.json` and `report.json` (timings, cost, warnings) for debugging.
6. **Changes after.** A chat change goes through `startRevision` → a `revise` job → `plan-revise.ts` /
   `agent-tools.ts`. Hand edits on the timeline (`/api/versions/[id]/timeline`) use no AI and no allowance
   (`runManualEdit`).

The app, the REST API and MCP all go through the same functions in `lib/actions.ts`, so they behave the same.

## 5. Which AI model does what

Set in `engine/config.ts`, chosen per task in `engine/ai.ts` `claudeModelFor`. Each can be overridden by env.

| Task | Default model | Env |
|---|---|---|
| Planning an edit | Claude Opus 5.5 | `CLAUDE_PLANNER_MODEL` (and `CLAUDE_PRO_MODEL` on Pro) |
| Chat changes (agent editing) | Claude Sonnet 5.5 | `CLAUDE_EDITOR_MODEL` (`off` = use the planner) |
| One-shot chat answers | Claude Opus 5.5 | `CLAUDE_PRO_MODEL` |
| Viewing clips | Claude Haiku 5.5 | `CLAUDE_VISION_MODEL` |
| Captions (speech to text) | Groq Whisper | `GROQ_API_KEY` |
| Backup planner when Claude is busy or missing | Groq gpt-oss-120b, then gpt-oss-20b | `GROQ_PLANNER_MODEL`, `GROQ_FALLBACK_MODEL` |
| Backup vision | Groq Qwen | `VISION_MODEL` |

Without Claude, Groq does the AI work. Without Groq there are no captions. With neither, the rule-based editor still
makes a video. Cost per video: `docs/COSTS.md`.

## 6. Where things live

```
app/
  (marketing)/        the public site (home, templates, pricing, faq, legal pages); layout = pink bar + pill header
  app/                the signed-in editor (/app)
  api/                REST endpoints (list below), /api/mcp (MCP server), /api/webhooks/whop
  login/, oauth/      sign-in pages and the OAuth flow for MCP clients
components/
  marketing/          the site's sections (Landing, LandingSections, Nav, Footer, PricingTable, ...)
  app/                the editor UI (composer, timeline, chat, billing, StartGallery, ...)
  brand/              Kivo the mascot and the knitted crew
  legal/              the legal documents' text
db/                   schema.ts (all tables) and migrations
engine/               the video engine (section 4)
  editor-skills/      the 9 styles' playbooks that Claude reads
lib/                  server logic shared by the app, API and MCP
  actions.ts          create project, uploads, start an edit, start a change (the core)
  jobs.ts             the job queue
  plans.ts            plan prices and limits; usage.ts counts them; access.ts = invite list and founders
  formats.ts          the templates (style cards); styles.ts the 9 pro styles
  auth.ts, oauth.ts   sign-in and MCP OAuth; storage.ts files; billing*.ts Whop; offer.ts what's on sale
worker/               the job loop (index.ts) and what each job does (process.ts)
deploy/               server scripts (section 8)
scripts/              tools: setup, check, tests (skills-check.ts), showcase builder, music, migrations
assets/               fonts, music, sound effects, looks, the person cut-out model
public/showcase/      the real KivoEdit edits shown on the site
.claude/skills/       Claude Code skills for this repo (UI UX Pro Max design skill)
```

**Database tables** (`db/schema.ts`): `user`, `session`, `account`, `verification` (Better Auth); `projects`,
`assets` (uploaded clips), `versions` (each finished video), `jobs` (the queue), `messages` (the chat), `usage`
(allowance counting), `subscriptions` and `webhook_events` (Whop), `apiKeys` (API/MCP keys), `reviews`,
`authEmailSends` / `email_counters` (sign-in email limits), `worker_heartbeats`, `cleanupTasks` (retention).

**API routes** (`app/api`): `projects`, `projects/[id]` (+ `uploads`, `uploads/complete`, `links`, `reference`,
`generate`, `revise`), `jobs/[id]` (+ `stop`), `versions/[id]` (`preview`, `download`, `timeline`), `me`, `account`,
`keys`, `estimate`, `transcribe`, `media/...`, `storage/...`, `billing/*`, `webhooks/whop`, `oauth/*`, `mcp`,
`skills/[tool]`, `reviews`, `admin/reviews`, `health`, `dev/*` (development only).

## 7. Run it on your own computer

Needs Node 22+, Docker Desktop (Postgres) and FFmpeg 6+ with libass.

```bash
npm install
cp .env.example .env        # set BETTER_AUTH_SECRET (32+ random characters)
npm run setup -- --ai       # paste YOUR OWN dev keys for Claude and Groq (hidden input, tested before saving)
npm run services:up         # Postgres in Docker on port 5433
npm run db:push             # create the tables
npm run dev                 # web → http://localhost:3100
npm run worker              # second terminal: the job runner
```

- Sign-in links print in the `npm run dev` terminal until a Resend key is set.
- `npm run check` tests every integration (read-only, free). `npm run typecheck` checks types.
- `npx tsx scripts/skills-check.ts` runs the test suite offline (`--only a,b` for some tests). Two render tests
  (`render.long-graph`, `render.picture`) fail on FFmpeg 6.1 in some containers; that is the environment, not the code.
- The engine runs without the web app: `npm run samples`, then `npm run edit -- samples/clips --vibe hype -o out/test.mp4`.
- **Use your own development keys locally. Never copy the production `.env` off the server.**

## 8. How a change reaches kivoedit.com

```
push to GitHub main ──► server checks GitHub every minute (deploy/autodeploy.sh, systemd timer)
                        ──► deploy/deploy.sh: build the image, back up the database, switch containers,
                            health-check, roll back automatically if it fails
```

- **Anything merged into `main` goes live in about 5-10 minutes, by itself.** So `main` must always be releasable.
  Work on a branch and merge when it is tested.
- The server: a Hostinger VPS, code checked out at `/opt/kivoedit`, Docker Compose (`compose.prod.yml`: `caddy`,
  `web`, `worker`, `postgres`). Production settings live only on the server (`.env.production`), never in Git.
- The server pulls with a **read-only GitHub deploy key**; nothing on GitHub can log in to the server.
- Logs: `/var/log/kivoedit-autodeploy.log` (what auto-deploy decided), `/var/log/kivoedit-deploy.log` (each deploy).
- Manual tools on the server: `deploy/rollback.sh` (back to the previous version), `backup.sh` / `restore.sh`
  (database; backups are also copied off-site), `monitor.sh` (alerts). Pause auto-deploy:
  `sudo systemctl stop kivoedit-autodeploy.timer`.
- Health: `https://kivoedit.com/api/health` (database, worker heartbeat, queue, disk).
- Full detail: `docs/DEPLOY.md` and `docs/OPERATIONS.md`.

Server access (SSH) is limited to the founders. If a developer needs it, create a separate Linux user and SSH key for
them on the server; never share the founders' key or passwords.

## 9. What is set up and what is left

**Done and live**
- The web app, editor, engine, worker, MCP server and the original website on kivoedit.com.
- 9 pro styles with their own AI editing skills, captions in 12 styles and 8 languages, music, sound effects,
  motion graphics, person cut-out.
- Invite-only sign-up with founder accounts (`SIGNUP_ALLOWLIST`, `FOUNDER_EMAILS`); founders get Pro limits while
  payments are off.
- Auto-deploy with database backup and automatic rollback.

**Left before public launch** (see `docs/LAUNCH.md` for each step)
1. Founder testing: real clips in every style, chat changes, downloads, edit timing on the server.
2. Anthropic production API key with a monthly spend limit (a development key is in use; it expires 11 Jan 2027).
3. Groq paid tier (the free tier is slow with many clips).
4. Supabase storage accepting audio files.
5. Test MCP with the real Claude and ChatGPT apps.
6. Alert webhook / email for the monitor.
7. Whop: products, keys and the 7 plan IDs, then a real $1 trial test.
8. A demo clip for the site.
9. Open sign-up to everyone.

## 10. Rules of the project

- **Secrets never go in Git, chat or tickets.** Keys are entered with `npm run setup` (hidden input) or edited
  directly on the server. `.env*` files other than the `*.example` ones are git-ignored.
- **Reviews and numbers on the site are real only.** Never invent reviews, users or results.
- **Don't advertise what can't be bought.** `lib/offer.ts` knows whether checkout is on.
- **Merging to `main` deploys to production.** Test first (`npm run typecheck`, the skills check, `npm run build`).
- Write docs and comments in plain English; keep this file up to date when something important changes.
