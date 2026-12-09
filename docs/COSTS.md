# KivoEdit — API setup, running costs and unit economics

Prices checked 15 November 2026 on each provider's own pricing page (Supabase and the server on 9 December 2026). AI
prices change often — check again before launch.

## 1. Connect the APIs (what each key does)

Put every key in `.env` (local) or `.env.production` (server), then restart the web app **and** the worker.

| Key | Needed for | Without it | Where to get it | Cost to start |
|---|---|---|---|---|
| `GROQ_API_KEY` | Viewing the clips, **planning the edit**, hooks and motion graphics, plain-words chat changes, word-by-word transcripts → **captions** and their translation, filler-word removal, exact jump cuts | Basic rule-based editor on FFmpeg's measurements; chat understands only simple requests; no captions (talking clips are still cut at pauses found in the audio) | console.groq.com/keys | Free tier (rate-limited, testing only); production needs the paid Developer tier |
| `GROQ_PLANNER_MODEL`, `GROQ_FALLBACK_MODEL` | Which model plans the edit, and the models tried in order (comma-separated) when it is slow, busy, out of quota or retired | Defaults to `openai/gpt-oss-120b`, then `openai/gpt-oss-20b` | — | — |
| `VISION_MODEL`, `VISION_PARALLEL`, `VISION_MAX_FRAMES` | Which vision model views the clips, how many clips it views at once (1–6) and the most frames it reads per clip (4–27) | Defaults to `qwen/qwen3.8-27b`, 2 and 24. `VISION_MODEL=off` analyses with FFmpeg only. On Groq's free tier use 1 and 12 | — | — |
| `WHOP_API_KEY`, `WHOP_WEBHOOK_SECRET`, `WHOP_PLAN_*` | Checkout, renewals, cancellations | Upgrades disabled (dev: plan switch) | Whop dashboard → Developer | Free; Whop takes a fee per payment |
| `RESEND_API_KEY` + `EMAIL_FROM` | Sign-in emails (magic links) | Links are printed in the server log (dev only) | resend.com | Free up to 3,000 emails/month |
| `GOOGLE_CLIENT_ID/SECRET` | "Continue with Google" | Email links only | Google Cloud console → OAuth | Free |
| `STORAGE_DRIVER=s3`, `S3_*` (Supabase Storage, S3 API) | Storing uploads and exports in production | Local disk (dev only) | supabase.com → your project → Storage → S3 Connection ([DEPLOY.md](DEPLOY.md#step-4--storage-supabase)) | Free plan for testing (1 GB, 50 MB per file); Pro from $25/month |
| Music library (`assets/music`) | Background music matched to the style | Clips keep their own sound | 7 tracks synthesized by `scripts/make-music.ts` ship with the repo; add licensed tracks next to them | $0 (licensed tracks: depends on the licence) |

**The free tier is fine for testing.** Groq's free tier is limited to roughly 20 requests/minute and a few hours of
audio per day, and its vision model views only about 2 clips a minute — enough for testing, not for launch. Before
real users upload footage, move to Groq's paid Developer tier (pay as you go).

**Music:** the repo ships 7 royalty-free tracks synthesized in code by `scripts/make-music.ts` (no samples, nothing
downloaded), each on an exact beat grid. Add tracks you are licensed to use in apps (for example a business/SaaS licence
from a music library) to `assets/music` with a `manifest.json` entry (`id`, `file`, `title`, `moods`, `bpm`, `offset`,
`duration`, `license`). `npm run samples` writes a 120 BPM test beat to `samples/music` for engine development; real
edits never use it.

## 2. Per-service prices

| Service | What KivoEdit uses it for | Price |
|---|---|---|
| Groq gpt-oss-120b (`openai/gpt-oss-120b`, default planner) | Planning the edit, chat changes, caption translation | $0.15 / 1M input tokens, $0.60 / 1M output tokens |
| Groq vision model (`qwen/qwen3.8-27b`, default) | Viewing the clips from contact sheets of their frames | Check console.groq.com/docs/models |
| Groq Whisper Large v3 Turbo | Captions, filler-word removal, jump cuts | $0.04 per hour of audio (10 s minimum per request) |
| Supabase Storage (S3 API) | Uploads, exports, thumbnails | Free plan: 1 GB stored, 5 GB egress, files up to 50 MB. Pro: from $25/month with 100 GB stored (then $0.0213/GB) and 250 GB egress (then $0.09/GB, or $0.03/GB cached); files up to 500 GB |
| Whop | Checkout, renewals, payouts | ~2.7% + $0.30 per card payment; extra for international cards and currency conversion; payout fees vary by method |
| Resend | Sign-in emails | Free up to 3,000 emails / month |
| Server (VPS, 2 vCPU / 8 GB / 100 GB disk, as in [DEPLOY.md](DEPLOY.md)) | Web app, worker (FFmpeg rendering), Postgres | ~$9–15 / month (Hostinger KVM 2: $8.79 on a 24-month term, $14.99 at renewal) |
| Domain | kivoedit.com | ~$10–12 / year |

Hand edits in the timeline editor and agents' `kivoedit_edit_timeline` calls use **no AI at all** — they only cost render
time on your own server. They are unlimited on every plan; `FREE_HAND_EDITS_PER_DAY` can cap them on Free if renders
start to crowd the server.

## 3. AI cost per video

The per-edit cost on the Groq-only setup is still to be measured before launch. What we know: viewing one clip took
roughly 1,200–1,900 input tokens on our car and gym test clips, each AI chat change adds one planning call, and
re-edits reuse the cached clip viewing and transcripts (cached by file hash), so they never pay to view the clips
again.

Each job's `report.json` carries an estimate (`costUsd`) worked out from `GROQ_LLM_INPUT_PRICE`,
`GROQ_LLM_OUTPUT_PRICE` and `GROQ_WHISPER_PRICE_PER_HOUR` (defaults $0.15 and $0.60 per 1M tokens, $0.04 per audio
hour). It counts the vision model's tokens at the LLM rate, which may not be that model's real price.

## 3b. Best value per job (tested November–December 2026)

| Job | Use | Why | Free option | Notes |
|---|---|---|---|---|
| Viewing the clips | **Groq vision model** (`VISION_MODEL`, default `qwen/qwen3.8-27b`), paid Developer tier | Same key as the rest; 2–30 s per clip in our tests; price: check console.groq.com/docs/models | Groq's free tier with `VISION_PARALLEL=1` and `VISION_MAX_FRAMES=12`: about 2 clips a minute — testing only | Still frames can't show motion or sound, so FFmpeg's measurements are merged in |
| Planning the edit (text) | **Groq gpt-oss-120b** (`GROQ_PLANNER_MODEL`) | $0.15 / $0.60 per 1M tokens and 3–7 s per plan | Groq's free tier (limits per account) — testing only | `GROQ_FALLBACK_MODEL` (default gpt-oss-20b) is tried when it can't answer, then the rule-based editor |
| Captions | **Groq Whisper Large v3 Turbo** | $0.04 per audio hour, word timestamps, ~99 languages | Free tier: 2,000 requests and 28,800 audio seconds a day | — |
| Music | **KivoEdit's own tracks**, synthesized in code (`scripts/make-music.ts`) | No licence to buy, nothing downloaded, no API at run time | — | 7 tracks today; licensed tracks can be added next to them ([APIS.md](APIS.md#music-and-sounds-what-we-can-buy-and-what-we-cant)) |
| Self-hosted (Ollama, whisper.cpp) | Not at launch | Free per call, but needs a GPU server (≈$200+/month) to be fast enough | — | Worth revisiting at very high volume |

Every AI call has a deadline and falls back down a chain (`GROQ_PLANNER_MODEL` → `GROQ_FALLBACK_MODEL` list →
KivoEdit's rule-based editor), so a slow, busy or out-of-quota model never fails an edit. If viewing a clip fails, the
edit carries on with FFmpeg's measurements and the version shows a warning.

## 4. Margin per plan (worst case: every included video used, ~5 min footage, 2 AI changes each)

| Plan | Price | Whop fee (domestic card) | Left before AI and server |
|---|---|---|---|
| Free | $0 (2 videos lifetime) | — | $0 |
| Agent | $8 / mo, 30 videos | ~$0.51 | **~$7.49** |
| Creator | $19 / mo, 30 videos | ~$0.81 | **~$18.19** |
| Pro | $49 / mo, 100 videos | ~$1.65 | **~$47.35** |

The AI cost per plan is the per-edit cost on the Groq-only setup, still to be measured before launch, times every
included video and its AI changes. Most subscribers use far less than their full allowance, so real margins are
higher. International cards cost a few percent more in Whop fees.

## 5. Why the Agent plan is cheaper

On the Agent plan the user's own AI (Claude, Codex, Cursor, ChatGPT) runs the conversation through KivoEdit's MCP server and
agent skill. KivoEdit still watches, plans and renders, but there's no in-app editor or KivoEdit chat to support, so it's priced
lower to win users who already live in those tools. Editing inside KivoEdit (AI chat + timeline editor) comes with Free, Creator and Pro.

## 6. Fixed monthly cost at launch

Server ~$9–15 + domain ~$1 + Supabase Pro $25 + Resend $0 = **~$35–41 / month**. Private testing can stay on Supabase's
free plan while every clip is under 50 MB. AI and payment costs scale only with paying usage.
