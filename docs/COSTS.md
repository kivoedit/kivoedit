# KivoEdit — API setup, running costs and unit economics

Prices checked 15 November 2026 on each provider's own pricing page (Supabase and the server on 9 December 2026,
Claude on 11 December 2026). AI prices change often — check again before launch.

## 1. Connect the APIs (what each key does)

Put every key in `.env` (local) or `.env.production` (server), then restart the web app **and** the worker.

| Key | Needed for | Without it | Where to get it | Cost to start |
|---|---|---|---|---|
| `ANTHROPIC_API_KEY` | Claude, the main AI: viewing the clips, **planning the edit**, hooks and motion graphics, plain-words chat changes, caption translation | Groq does the same work (the backup AI); with no Groq key either, the basic rule-based editor on FFmpeg's measurements and a chat that understands only simple requests | console.anthropic.com → Settings → API keys | Pay as you go; prices in section 2 |
| `CLAUDE_VISION_MODEL`, `CLAUDE_PLANNER_MODEL`, `CLAUDE_PRO_MODEL`, `CLAUDE_EDITOR_MODEL` | Which Claude model views the clips; which plans and directs edits on Agent and Creator (and the $1 trial), makes their chat changes (and translates captions); which does that on Pro; which makes the AI editor's chat changes on every plan | Defaults to `claude-haiku-5-5`, `claude-opus-5-5`, `claude-opus-5-5` and `claude-sonnet-5-5` (`off`: the model that plans). `off` hands that job to Groq (`CLAUDE_PRO_MODEL=off`: to the planner model). One Anthropic key covers every Claude model | — | — |
| `GROQ_API_KEY` | Word-by-word transcripts → **captions**, filler-word removal, exact jump cuts; and the backup AI (viewing, planning, chat changes, translation) whenever Claude isn't set up, is slow or busy, or declines | No captions (talking clips are still cut at pauses found in the audio) and no backup when Claude is busy; with no Claude key either, the basic rule-based editor | console.groq.com/keys | Free tier (rate-limited, testing only); production needs the paid Developer tier |
| `GROQ_PLANNER_MODEL`, `GROQ_FALLBACK_MODEL` | Which Groq model plans when Claude can't, and the models tried after it in order (comma-separated) when it is slow, busy, out of quota or retired | Defaults to `openai/gpt-oss-120b`, then `openai/gpt-oss-20b` | — | — |
| `VISION_MODEL`, `VISION_PARALLEL`, `VISION_MAX_FRAMES` | Which Groq vision model views the clips when Claude can't; how many clips are viewed at once (1–6) and the most frames read per clip (4–27), for Claude and Groq alike | Defaults to `qwen/qwen3.8-27b`, 2 and 24. `VISION_MODEL=off` (with no Claude) analyses with FFmpeg only. On Groq's free tier use 1 and 12 | — | — |
| `WHOP_API_KEY`, `WHOP_WEBHOOK_SECRET`, `WHOP_PLAN_*` | Checkout, renewals, cancellations | Upgrades disabled (dev: plan switch) | Whop dashboard → Developer | Free; Whop takes a fee per payment |
| `RESEND_API_KEY` + `EMAIL_FROM` | Sign-in emails (magic links) | Links are printed in the server log (dev only) | resend.com | Free up to 3,000 emails/month |
| `GOOGLE_CLIENT_ID/SECRET` | "Continue with Google" | Email links only | Google Cloud console → OAuth | Free |
| `STORAGE_DRIVER=s3`, `S3_*` (Supabase Storage, S3 API) | Storing uploads and exports in production | Local disk (dev only) | supabase.com → your project → Storage → S3 Connection ([DEPLOY.md](DEPLOY.md#step-4--storage-supabase)) | Free plan for testing (1 GB, 50 MB per file); Pro from $25/month |
| Music library (`assets/music`) | Background music matched to the style | Clips keep their own sound | 7 tracks synthesized by `scripts/make-music.ts` ship with the repo; add licensed tracks next to them | $0 (licensed tracks: depends on the licence) |

**The free tier is fine for testing.** Groq's free tier is limited to roughly 20 requests/minute and a few hours of
audio per day, and its vision model views only about 2 clips a minute — enough for testing, not for launch. Before
real users upload footage, move to Groq's paid Developer tier (pay as you go). Claude is pay as you go from the first
call: set a monthly spend limit in the Anthropic Console before launch.

**Music:** the repo ships 7 royalty-free tracks synthesized in code by `scripts/make-music.ts` (no samples, nothing
downloaded), each on an exact beat grid. Add tracks you are licensed to use in apps (for example a business/SaaS licence
from a music library) to `assets/music` with a `manifest.json` entry (`id`, `file`, `title`, `moods`, `bpm`, `offset`,
`duration`, `license`). `npm run samples` writes a 120 BPM test beat to `samples/music` for engine development; real
edits never use it.

## 2. Per-service prices

| Service | What KivoEdit uses it for | Price |
|---|---|---|
| Claude Haiku 5.5 (`claude-haiku-5-5`, default for viewing) | Viewing the clips from contact sheets of their frames | $0.10 / 1M input tokens, $0.50 / 1M output tokens for prompts up to 100K tokens ($0.50 / $2.50 beyond) |
| Claude Opus 5.5 (`claude-opus-5-5`, default for editing) | Planning every edit, the director (each style's skill), chat changes, caption translation | $4 / 1M input tokens, $20 / 1M output tokens ($0.20 / 1M cached input) |
| Groq gpt-oss-120b (`openai/gpt-oss-120b`, the backup planner) | Planning and chat changes when Claude can't answer | $0.15 / 1M input tokens, $0.60 / 1M output tokens |
| Groq vision model (`qwen/qwen3.8-27b`, the backup viewer) | Viewing the clips when Claude can't | Check console.groq.com/docs/models |
| Groq Whisper Large v3 Turbo | Captions, filler-word removal, jump cuts | $0.04 per hour of audio (10 s minimum per request) |
| Supabase Storage (S3 API) | Uploads, exports, thumbnails | Free plan: 1 GB stored, 5 GB egress, files up to 50 MB. Pro: from $25/month with 100 GB stored (then $0.0213/GB) and 250 GB egress (then $0.09/GB, or $0.03/GB cached); files up to 500 GB |
| Whop | Checkout, renewals, payouts | ~2.7% + $0.30 per card payment; extra for international cards and currency conversion; payout fees vary by method |
| Resend | Sign-in emails | Free up to 3,000 emails / month |
| Server (VPS, 2 vCPU / 8 GB / 100 GB disk, as in [DEPLOY.md](DEPLOY.md)) | Web app, worker (FFmpeg rendering), Postgres | ~$9–15 / month (Hostinger KVM 2: $8.79 on a 24-month term, $14.99 at renewal) |
| Domain | kivoedit.com | ~$10–12 / year |

Hand edits in the timeline editor and agents' `kivoedit_edit_timeline` calls use **no AI at all** — they only cost render
time on your own server. They are unlimited on every plan. An account with no plan (there is no free plan) can't
render any.

## 3. AI cost per video

Measured 12 December 2026 on a 45-second talking clip, Opus 5.5 planning and Haiku 5.5 viewing: **$0.05** for a first
edit without the director, **$0.43** with the director in Headline and **$0.50** in Chrome (the director's own share
$0.38 and $0.45; AI_DIRECTOR_USD caps it at $1). A chat change made by the AI editor is capped at $0.50 on Opus;
measured 13 December 2026 on the same clip's directed edits (Opus 5.5, effort medium, the clip's viewing and words
cached): "Make it 20 seconds" $0.089 (53 s), "Add a hook at the start" $0.070 (133 s, its check re-rendered once),
"More zooms" $0.052 (90 s), all on Headline; on Chrome, "Add a hook at the start" was answered without a change for
$0.019 (the user isn't charged). About **$0.07** a change. On Headline the hook and the zooms didn't show in the video
(Headline draws its own words from the speech and locks the camera on the head), though the editor said it made them.
Fixed the same day: the chat editor gets the style's notes and what the look will draw, and an edit the look won't show
is refused with the reason (engine/look-shows.ts). Measured again: "More zooms" $0.077 and "Add a hook at the start"
$0.022 to $0.066 are now honest answers without a change (4–10 s, nothing rendered or charged), and "Make it 20
seconds" $0.062 (66 s). The first change in a few minutes also pays about $0.04 to cache the editor's instructions and
tools (the style notes add 1,000–1,900 tokens to them), so **$0.02–0.09** a change. What we know: viewing one clip took roughly
1,200–1,900 input tokens on Groq for our car and gym test clips (Claude counts image tokens its own way), each AI chat
change adds one planning call, and re-edits reuse the cached clip viewing and transcripts (cached by file hash), so
they never pay to view the clips again.

Measured again 13 December 2026 through the app, on the same clip cut to 20 seconds: the director's first edit in
Headline **$0.33** (116 s, one directed edit counted), then "make it 15 seconds and end on the phone tip" **$0.10**
(47 s, one AI chat change counted, no video charged).

### Opus 5.5 against Sonnet 5.5, job by job (13 December 2026)

The same 45-second talking clip and the same code, scored against each style's rules by a checker that reads the
finished timeline: words kept, pauses, words cut mid-way, fillers, the finish, every graphic against what was said, and
the style's own rhythm (Headline's giant words, Notebook's full pages). Render times were slowed by other programs on
the test computer, so only the AI's own time is compared.

| Job | Opus 5.5 | Sonnet 5.5 |
|---|---|---|
| Directed first edit, Headline | $0.54 (director $0.50, 7 steps), every rule kept, 22 giant words; cut the clip's unfinished last half-sentence and said why | $0.14 (director $0.13, 5 steps), every rule kept, 23 giant words; kept the unfinished half-sentence, so the video ends mid-thought |
| Directed first edit, Notebook | $0.67 (director $0.62, 8 steps), every rule kept; the routine as a stack of cards, a drawn figure, two full pages | $0.17 (director $0.15, 5 steps), every rule kept; mostly reworded the draft's graphics, one end page |
| First edit, no template, in the creator's words ("cut out the part about money…") | $0.23: removed exactly the money section and the half-sentence, tight cut, said why it added no second captions over the clip's own | not run |
| Chat change: "Remove the first sentence." | $0.074, exactly that sentence | $0.037, exactly that sentence |
| Chat change: "Cut the part where I talk about water and sunlight." | $0.038, exactly that sentence, and it warned that "That one habit" no longer says which habit | $0.023, exactly that sentence, no warning |
| Chat change: "Make it 15 seconds." | $0.053, 14.6 s: three whole sentences out, hook and tips kept | $0.021, 14.8 s: the same three sentences out |

No cut on either model clipped a word or left a pause over the style's limit. Sonnet made the same cuts at about half
the cost per chat change and a quarter per directed edit; Opus showed better judgment (an unfinished last sentence, a
line left without its subject) and used more of each style's moves. So the default is Opus for the first edit (the
director) and Sonnet for chat changes (`CLAUDE_EDITOR_MODEL=claude-sonnet-5-5`); `CLAUDE_EDITOR_MODEL=off` puts the
chat changes back on the model that plans.

Each job's `report.json` carries the cost (`costUsd`): every Claude call priced as it's made, at its model's rate
(section 2; override with `CLAUDE_HAIKU_INPUT_PRICE`, `CLAUDE_HAIKU_OUTPUT_PRICE`, `CLAUDE_SONNET_INPUT_PRICE`, …),
plus Groq's tokens at `GROQ_LLM_INPUT_PRICE` / `GROQ_LLM_OUTPUT_PRICE` and Whisper at `GROQ_WHISPER_PRICE_PER_HOUR`
(defaults $0.15 and $0.60 per 1M tokens, $0.04 per audio hour). Groq's vision tokens are counted at its LLM rate,
which may not be that model's real price. `usage.ai` lists the model that did each step, and `npm run edit` prints
both (`--no-claude` runs Groq alone, `--pro` plans like a Pro account).

## 3b. Best value per job (tested November–December 2026)

| Job | Use | Why | Free option | Notes |
|---|---|---|---|---|
| Viewing the clips | **Claude Haiku 5.5** (`CLAUDE_VISION_MODEL`); Groq's vision model (`VISION_MODEL`) as the backup | Haiku is Anthropic's cheapest current model and reads images; quality, speed and cost against Groq to be compared on real edits before launch | Groq's free tier with `VISION_PARALLEL=1` and `VISION_MAX_FRAMES=12`: about 2 clips a minute — testing only | Still frames can't show motion or sound, so FFmpeg's measurements are merged in |
| Planning the edit (text) | **Claude Opus 5.5** (`CLAUDE_PLANNER_MODEL`, `CLAUDE_PRO_MODEL`): it plans, directs each style with its skill and makes the chat changes | Plans come back as JSON held to a schema (structured outputs); Opus is the editor the styles' skills were written for | Groq's free tier (limits per account) — testing only | Groq's gpt-oss-120b, then `GROQ_FALLBACK_MODEL` (default gpt-oss-20b), then the rule-based editor take over when Claude can't answer |
| Captions | **Groq Whisper Large v3 Turbo** | $0.04 per audio hour, word timestamps, ~99 languages | Free tier: 2,000 requests and 28,800 audio seconds a day | — |
| Music | **KivoEdit's own tracks**, synthesized in code (`scripts/make-music.ts`) | No licence to buy, nothing downloaded, no API at run time | — | 7 tracks today; licensed tracks can be added next to them ([APIS.md](APIS.md#music-and-sounds-what-we-can-buy-and-what-we-cant)) |
| Self-hosted (Ollama, whisper.cpp) | Not at launch | Free per call, but needs a GPU server (≈$200+/month) to be fast enough | — | Worth revisiting at very high volume |

Every AI call has a deadline and falls back down a chain (Claude → `GROQ_PLANNER_MODEL` → `GROQ_FALLBACK_MODEL` list →
KivoEdit's rule-based editor), so a slow, busy, declining or out-of-quota model never fails an edit. Viewing goes
Claude → Groq's vision model; if both fail, the edit carries on with FFmpeg's measurements and the version shows a
warning.

## 4. Margin per plan (worst case: every included video used, ~5 min footage, 2 AI changes each)

| Plan | Price | Whop fee (domestic card) | Left before AI and server |
|---|---|---|---|
| $1 trial | $1 for 3 days, 1 video | ~$0.32 | **~$0.68** |
| Agent | $8 / mo, 30 videos | ~$0.51 | **~$7.49** |
| Creator | $19 / mo, 30 videos | ~$0.81 | **~$18.19** |
| Pro | $49 / mo, 100 videos | ~$1.65 | **~$47.35** |

There is no free plan (since 15 December 2026): every account starts with the $1 trial or a plan, so no video is made
without a payment. The trial's fee is estimated from the same per-payment fee as the plans' rows; at full use (an
AI-directed video, ~$0.50, and its 5 chat changes, ~$0.35) its AI costs a little more than the $1 leaves, and the trial
becomes Creator unless it's cancelled.

The AI cost per plan is the per-edit cost (section 3) times every included video and its AI changes. Most subscribers
use far less than their full allowance, so real margins are higher. International cards cost a few percent more in Whop
fees.

**AI director allowances (since 13 December 2026).** The director is most of a first edit's cost, so each plan includes
a number of AI-directed videos in the same window as its videos (`directedEdits` in lib/plans.ts): the $1 trial 1, Agent 5, Creator 15 and Pro 40 a month; a founder gets Pro's. Past it, a talking first edit is made by
the planners alone (~$0.05) and the chat says why, when they come back and which plan has more. Each directed video is
a row in the usage ledger with reason `director` and delta 0 (lib/usage.ts), written once the video is saved, so a
failed director or job uses none and deleting a project gives none back. The worker asks before every take
(worker/process.ts), so variations and Shorts each use one. At full use, first edits cost at most (the test
`plans.director` keeps it under the yearly price): Agent $3.75 of $8, Creator $8.25 of $9 billed yearly, Pro $23 of
$29 billed yearly. Chat changes come on top, at about $0.07 each (section 3): plans include 3 to 10 free AI changes per video, then each
costs a video, so a month allows at most videos × free changes. Every free change used on every video: Agent and Creator 150 ($10.50 a month), Pro 1,000 ($70 a month). With the first edits, at full use: Agent
$14.25 on $8, Creator $18.75 on $19 monthly or $9 yearly, Pro $93 on $49 monthly or $29 yearly. Two changes a video
instead: Agent $7.95, Creator $12.45, Pro $37.

**AI chat change allowances (since 13 December 2026).** So each plan also includes a number of AI chat changes in the
same window (`chatChanges` in lib/plans.ts): the $1 trial 5 (its
video's free changes), Agent and Creator 60 and Pro 200 a month; a founder gets Pro's. One is used by each request in
words (the app's chat, or an agent's `kivoedit_edit_video`) that makes a new version: a usage-ledger row with reason
`chat-change` and delta 0 (lib/usage.ts), written once the version is saved. Answers that change nothing, quick-fix
buttons, settings (the Style tab, `kivoedit_restyle`) and timeline edits don't use one. Once they're used, requests in
words wait for the window to start again: lib/actions.ts refuses them before anything is queued (402, code
`chat_limit`) and the worker checks again before asking the AI; the answer says when they're back and which plan has
more, and everything else keeps working. The per-video free changes still apply on top. At full use, with the first
edits (the test `plans.chat` keeps it under the monthly price): Agent $7.95 of $8, Creator $12.45 of $19 monthly, Pro
$37 of $49 monthly. Billed yearly, a Creator or Pro account using every video, AI-directed edit and chat change would
cost more than it pays ($12.45 on $9, $37 on $29); that's a pricing choice, made knowing that most accounts use far
less.

## 5. Why the Agent plan is cheaper

On the Agent plan the user's own AI (Claude, Codex, Cursor, ChatGPT) runs the conversation through KivoEdit's MCP server and
agent skill. KivoEdit still watches, plans and renders, but there's no in-app editor or KivoEdit chat to support, so it's priced
lower to win users who already live in those tools. Editing inside KivoEdit (AI chat + timeline editor) comes with Creator and Pro, and the $1 trial.

## 6. Fixed monthly cost at launch

Server ~$9–15 + domain ~$1 + Supabase Pro $25 + Resend $0 = **~$35–41 / month**. Private testing can stay on Supabase's
free plan while every clip is under 50 MB. AI and payment costs scale only with paying usage.
