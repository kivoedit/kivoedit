# KivoEdit — API setup, running costs and unit economics

Prices checked 15 November 2026 on each provider's own pricing page. AI prices change often — check again before launch.

## 1. Connect the APIs (what each key does)

Put every key in `.env` (local) or `.env.production` (server), then restart the web app **and** the worker.

| Key | Needed for | Without it | Where to get it | Cost to start |
|---|---|---|---|---|
| `GROQ_API_KEY` | Word-by-word transcripts → **captions**, filler-word removal, exact jump cuts | No captions. Talking clips are still cut at pauses found in the audio | console.groq.com/keys | Free tier (rate-limited) |
| `GEMINI_API_KEY` | Watching the footage, **planning the edit**, hooks and motion graphics, plain-words chat changes | Basic rule-based editor; chat understands only simple requests | aistudio.google.com/apikey | Free tier (rate-limited) |
| `GEMINI_MODEL` | Which Gemini model to use | Defaults to `gemini-3.8-flash` | — | — |
| `WHOP_API_KEY`, `WHOP_WEBHOOK_SECRET`, `WHOP_PLAN_*` | Checkout, renewals, cancellations | Upgrades disabled (dev: plan switch) | Whop dashboard → Developer | Free; Whop takes a fee per payment |
| `RESEND_API_KEY` + `EMAIL_FROM` | Sign-in emails (magic links) | Links are printed in the server log (dev only) | resend.com | Free up to 3,000 emails/month |
| `GOOGLE_CLIENT_ID/SECRET` | "Continue with Google" | Email links only | Google Cloud console → OAuth | Free |
| `S3_*` (Cloudflare R2) | Storing uploads and exports in production | Local disk (dev only) | Cloudflare dashboard → R2 | Free up to 10 GB |
| Music library (`assets/music`) | Background music matched to the style | Clips keep their own sound | Licensed tracks you own the rights to | Depends on the licence |

**Free tiers are fine for testing.** On Gemini's free tier Google may use the content to improve its products, so switch
to the paid tier before real users upload footage (paid-tier content is not used for training). Groq's free tier is
limited to roughly 20 requests/minute and a few hours of audio per day — enough for testing, not for launch.

**Music:** the repo only contains a generated 120 BPM test beat for engine development. KivoEdit never puts it into real
edits. Add tracks you are licensed to use in apps (for example a business/SaaS licence from a music library) to
`assets/music` with a `manifest.json` entry (`id`, `file`, `title`, `moods`, `bpm`, `offset`, `duration`, `license`).

## 2. Per-service prices

| Service | What KivoEdit uses it for | Price |
|---|---|---|
| Google Gemini 3.8 Flash (`gemini-3.8-flash`, default) | Watching footage (low media resolution), planning, chat changes | $0.75 / 1M input tokens (text, image, video) and $3.75 / 1M output tokens until 31 Dec 2026; input rises to $1.50 / 1M from 1 Jan 2027 |
| Gemini 3.5 Flash-Lite (`gemini-3.5-flash-lite`, budget option) | Same, a little less clever | $0.30 / 1M input, $2.50 / 1M output |
| Gemini 3 Flash Preview (`gemini-3-flash-preview`, legacy) | Same | $0.50 / 1M input, $3.00 / 1M output — preview models can be retired at short notice |
| Groq Whisper Large v3 Turbo | Captions, filler-word removal, jump cuts | $0.04 per hour of audio (10 s minimum per request) |
| Cloudflare R2 | Uploads, exports, thumbnails | Free: 10 GB-month, 1M Class A, 10M Class B ops. Then $0.015/GB-month, $4.50/M Class A, $0.36/M Class B. No egress fees |
| Whop | Checkout, renewals, payouts | ~2.7% + $0.30 per card payment; extra for international cards and currency conversion; payout fees vary by method |
| Resend | Sign-in emails | Free up to 3,000 emails / month |
| Server (VPS, 4 vCPU / 8 GB) | Web app, worker (FFmpeg rendering), Postgres | ~$20–40 / month |
| Domain | volt.yourdomain | ~$10–12 / year |

Hand edits in the timeline editor and agents' `kivoedit_edit_timeline` calls use **no AI at all** — they only cost render
time on your own server.

## 3. AI cost per video (estimates, Gemini 3.8 Flash + Groq)

| Footage per video | Gemini (watch + plan) | Whisper | Total AI |
|---|---|---|---|
| 1 min | ~$0.01–0.02 | ~$0.001 | **~$0.02** |
| 5 min | ~$0.04–0.07 | ~$0.003 | **~$0.06** |
| 15 min | ~$0.08–0.13 | ~$0.01 | **~$0.12** |

How that's worked out: Gemini sees video at low media resolution (~100 tokens per second of footage including audio),
plus ~10k tokens for the planning prompt and a few thousand output tokens (including thinking). Each AI chat change
adds one planning call (~$0.01–0.02). Re-edits reuse the cached footage analysis and transcripts (cached by file
hash), so they never pay to watch the clips again. From January 2027 the input price doubles, which adds roughly
30–40% to these numbers.

## 3b. Best value per job (tested November 2026)

| Job | Use | Why | Free option | Notes |
|---|---|---|---|---|
| Watching footage | **Gemini 3.8 Flash, paid tier** | Native video + audio understanding, ~$0.005 per clip | Gemini free tier: ~20 requests per model per day and the newest models are queued ~2 min — testing only | Groq lists no vision model, so nothing cheaper watches video natively |
| Planning the edit (text) | **Groq gpt-oss-120b** (`PLANNER_PROVIDER=groq`) | $0.15 / $0.60 per 1M tokens (~5× cheaper than Gemini) and 3–7 s per plan vs 15–25 s | Groq's free tier (limits per account; far above Gemini's free tier) | Copy is a little less polished than Gemini's; Gemini is the automatic fallback |
| Captions | **Groq Whisper Large v3 Turbo** | $0.04 per audio hour, word timestamps, ~99 languages | Free tier: 2,000 requests and 28,800 audio seconds a day | — |
| Music | **Lyria 3.5** (Gemini API, paid only) to generate KivoEdit's own library once | ~$0.08 per song; Google's terms claim no ownership of generated output | None | ~40 tracks ≈ $3 one-time; every track carries a SynthID watermark |
| Self-hosted (Ollama, whisper.cpp) | Not at launch | Free per call, but needs a GPU server (≈$200+/month) to be fast enough | — | Worth revisiting at very high volume |

Measured on 16 Nov 2026 (five test edits, Groq planning + Gemini analysis): **$0.0035–$0.013 per edit**, planning in 3–7 s.
Every AI call has a deadline and falls back down a chain (main model → `GEMINI_FALLBACK_MODEL` list → the other
provider → KivoEdit's rule-based editor), so a slow, busy or out-of-quota model never fails an edit.

## 4. Margin per plan (worst case: every included video used, ~5 min footage, 2 AI changes each)

| Plan | Price | AI cost | Whop fee (domestic card) | Left before server |
|---|---|---|---|---|
| Free | $0 (2 videos lifetime) | ~$0.15 per signup | — | −$0.15 |
| Agent | $8 / mo, 30 videos | ~$2.20 | ~$0.51 | **~$5.29** |
| Creator | $19 / mo, 30 videos | ~$2.40 | ~$0.81 | **~$15.80** |
| Pro | $49 / mo, 100 videos | ~$8.00 | ~$1.65 | **~$39.35** |

Most subscribers use far less than their full allowance, so real margins are higher. International cards cost a few
percent more in Whop fees.

## 5. Why the Agent plan is cheaper

On the Agent plan the user's own AI (Claude, Codex, Cursor, ChatGPT) runs the conversation through KivoEdit's MCP server and
agent skill. KivoEdit still watches, plans and renders, but there's no in-app editor or KivoEdit chat to support, so it's priced
lower to win users who already live in those tools. Editing inside KivoEdit (AI chat + timeline editor) comes with Free, Creator and Pro.

## 6. Fixed monthly cost at launch

Server ~$20–40 + domain ~$1 + R2 ~$0 (free tier) + Resend $0 = **~$25–45 / month**. AI and payment costs scale only with
paying usage.
