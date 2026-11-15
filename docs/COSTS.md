# Volt — running costs and unit economics

Prices checked November 2026. Verify on each provider's pricing page before launch; AI prices change often.

## Per-service prices

| Service | What Volt uses it for | Price |
|---|---|---|
| Google Gemini 3 Flash (`gemini-3-flash-preview`) | Watching footage (low media resolution), planning the edit, chat revisions | $0.50 / 1M input tokens, $3.00 / 1M output tokens (batch: half) |
| Groq Whisper Large v3 Turbo | Word-by-word transcripts for captions and jump cuts | $0.04 per hour of audio (10 s minimum per request) |
| Cloudflare R2 | Uploads, finished videos, thumbnails | Free: 10 GB-month, 1M Class A, 10M Class B ops. Then $0.015/GB-month, $4.50/M Class A, $0.36/M Class B. Downloads (egress) free |
| Whop | Checkout, renewals, payouts | 2.7% + $0.30 per card payment; +1.5% international cards; +1% currency conversion. Optional extras (tax collection 2%, etc.) only if enabled. Payout fees apply (e.g. next-day ACH $2.50) |
| Resend | Sign-in emails | Free up to 3,000 emails / month |
| Server (VPS, 4 vCPU / 8 GB) | Web app, worker (FFmpeg rendering), Postgres | ~$20–40 / month |
| Domain | volt.yourdomain | ~$10–12 / year |

## AI cost per video (estimates)

| Footage per video | Gemini (analysis + plan) | Whisper | Total AI |
|---|---|---|---|
| 1 min | ~$0.01–0.02 | ~$0.001 | **~$0.02** |
| 5 min | ~$0.03–0.05 | ~$0.003 | **~$0.04** |
| 15 min | ~$0.06–0.09 | ~$0.01 | **~$0.08** |

Each chat change adds one planning call (~$0.005–0.015). Re-edits reuse the cached footage analysis, so they don't
pay for watching the clips again. Rendering is FFmpeg on your own server — no per-video fee; one 4-vCPU server
renders roughly 1,000–2,000 30-second videos a month.

## Margin per plan (worst case: every included video used, ~5 min footage, 2 changes each)

| Plan | Price | AI cost | Whop fee (domestic card) | Left before server |
|---|---|---|---|---|
| Free | $0 (2 videos lifetime) | ~$0.10 per signup | — | −$0.10 |
| Agent | $9 / mo, 30 videos | ~$1.50 | ~$0.54 | **~$7.00** |
| Creator | $19 / mo, 30 videos | ~$1.70 | ~$0.81 | **~$16.50** |
| Pro | $39 / mo, 100 videos | ~$5.50 | ~$1.35 | **~$32.00** |

Most subscribers use far less than their full allowance, so real margins are higher. International cards cost
~1.5–2.5% more in Whop fees.

## Why the Agent plan is cheaper

On the Agent plan the user's own AI (Claude, Codex, Cursor, ChatGPT) runs the conversation through Volt's MCP server
and agent skill. Volt still watches, plans and renders, but there is no in-app editor UI or Volt chat to support, so
it's priced lower to win users who already live in those tools. Editing directly inside Volt is Creator and up.

## Fixed monthly cost at launch

Server ~$20–40 + domain ~$1 + R2 ~$0 (free tier) + Resend $0 = **~$25–45 / month**. The AI and payment costs scale
only with paying usage.
