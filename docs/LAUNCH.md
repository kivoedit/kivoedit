# Launching KivoEdit — step by step

Everything in the code is done and tested locally. What's left needs your accounts, keys, money or a domain, which
only you can create. Work top to bottom; each step ends with a check you can run.

`npm run check` tests every integration live (read-only, free). `npm run setup` asks for keys, tests each one and
saves it to `.env` only when it works. In development, **KivoEdit → Setup** (`/app/setup`) shows the same checks.

## Now: the founders' live test on kivoedit.com (December 2026)

The site is live and invite-only, sign-in emails go through Resend, and Supabase Storage holds the media. To test
everything end to end before launch, set these in the server's `.env.production`, then
`docker compose -f compose.prod.yml up -d` (or let the next deploy pick them up) and run
`docker compose -f compose.prod.yml exec web npm run check`:

| Must have | Why |
|---|---|
| `SIGNUP_ALLOWLIST` with all three founders' addresses | Only listed addresses can create an account |
| `FOUNDER_EMAILS` (kivoedit1@gmail.com and the co-founders) | Pro's limits at no charge while checkout is off. Every other invited address gets Creator's ("Beta access"), so nobody is locked out now that there is no free plan |
| `ANTHROPIC_API_KEY` (a "Production" workspace key with a monthly spend limit) | Claude views the clips, plans every edit, the director styles it, chat changes. Without it Groq does a plainer job and there is no director |
| `GROQ_API_KEY` on the paid Developer tier | Captions (Whisper) and the backup AI; the free tier only views about 2 clips a minute |
| `PEXELS_API_KEY`, `PIXABAY_API_KEY` (both free) | B-roll cutaways in talking videos; without them there are none |

| When you test that part | Why |
|---|---|
| `WHOP_ENVIRONMENT=sandbox`, `WHOP_API_KEY`, `WHOP_WEBHOOK_SECRET`, the seven `WHOP_PLAN_*` ids | Checkout, the $1 trial, renewals. **Setting them turns checkout on, and founder / beta access off**: everyone then needs the trial or a plan (test cards work in sandbox) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | "Continue with Google" on the sign-in page |
| `SENTRY_DSN`, `ALERT_WEBHOOK_URL` | Error tracking, and alerts for failed edits, a stuck worker or low disk |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | The bot check on the sign-in form, before sign-up opens to everyone |
| `LEGAL_ENTITY`, `LEGAL_ADDRESS`, `LEGAL_JURISDICTION` | Fill in the Terms, Privacy, Refund and Cookie pages |

---

## 1. AI keys — make the editor actually smart (≈15 min)

| Key | Where | What it turns on |
|---|---|---|
| `ANTHROPIC_API_KEY` | console.anthropic.com → Settings → API keys → *Create Key* (add a payment method under Billing) | Claude, the main AI: viewing every clip, AI shot picks, planning the edit, chat changes, caption translation |
| `GROQ_API_KEY` | console.groq.com → API Keys → *Create API Key* | Word-by-word captions, filler-word removal, exact jump cuts; and the backup AI when Claude is busy or not set up |

1. Create both keys (any email works for Groq). Only Groq is enough to try KivoEdit: it then does the AI work too.
2. In the KivoEdit folder: `npm run setup -- --ai` → paste each key when asked (the window shows dots, not the key).
   Never paste a key into a chat or a ticket.
3. Restart both processes: stop and re-run `npm run dev` and `npm run worker` (both start Docker Desktop and the
   database first if they aren't running).
4. Test: make a video from a clip of you talking. You should get captions and a chat reply that knows the content.

The free tier is fine for testing: set `VISION_PARALLEL=1` and `VISION_MAX_FRAMES=12` there. Groq's vision model
takes about 2 clips a minute on it, so edits with many clips are slow. Before real users upload footage, add a payment
method in Groq to move to its paid Developer tier (pay as you go). Claude is billed per token from the first edit:
set a monthly spend limit in the Anthropic Console, and see [COSTS.md](COSTS.md) for what a video costs.

## 2. Music library (optional)

KivoEdit ships 7 royalty-free tracks synthesized in code by `scripts/make-music.ts`, so edits have music from day one.
To add more, buy or license tracks you're allowed to use inside an app (a business/SaaS licence), put the files in
`assets/music/`, and add each to `assets/music/manifest.json`:

```json
{ "id": "drive-128", "file": "drive-128.mp3", "title": "Drive", "moods": ["energetic", "hype"], "bpm": 128, "offset": 0.12, "duration": 142, "license": "Your licence name / receipt id" }
```

`offset` is where the first beat lands (seconds); `bpm` must be constant. `assets/music` is the default folder
(`MUSIC_DIR` changes it).

## 3. Payments and the paywall — Whop (≈30 min)

The paywall, checkout, webhooks, plan switches and cancellations are built. Whop just needs the products.

1. Create a Whop account and a company (whop.com). Finish payout/KYC so you can receive money.
2. Create the three paid plans, each with a monthly and a yearly price. The site shows exactly these prices
   (lib/plans.ts), so Whop must charge the same:

   | Plan | Monthly | Yearly (per month) | Yearly (billed once) | Env vars |
   |---|---|---|---|---|
   | Agent | $8 | $8 | $96 | `WHOP_PLAN_AGENT_MONTHLY`, `WHOP_PLAN_AGENT_YEARLY` |
   | Creator | $19 | $9 | $108 | `WHOP_PLAN_CREATOR_MONTHLY`, `WHOP_PLAN_CREATOR_YEARLY` |
   | Pro | $49 | $29 | $348 | `WHOP_PLAN_PRO_MONTHLY`, `WHOP_PLAN_PRO_YEARLY` |

   Plus the **$1 trial** (`WHOP_PLAN_TRIAL`): a Creator plan with an initial price of **$1**, a **3-day trial**, then
   **$19/month** — and turn on "one per customer". The site always shows the renewal price next to the offer, and
   KivoEdit holds a trial to **1 video** (lib/plans.ts `TRIAL`); Creator's 30 a month start with the first paid month.
3. Copy each plan's ID from the Whop dashboard into those seven variables.
4. Dashboard → Developer → create an **API key** → `WHOP_API_KEY`.
5. Dashboard → Developer → **Webhooks** → add `https://kivoedit.com/api/webhooks/whop` (membership and payment
   events) → copy the secret → `WHOP_WEBHOOK_SECRET`.
6. `npm run setup` (answer **y** to Whop) or paste them into `.env`, then `npm run check` — every plan ID is looked up
   in Whop and must show ✔.
7. Test on your deployed site (webhooks need a public URL): Upgrade → pay → the plan switches within seconds → cancel
   from Plan & billing → it stays active until the period ends. Refund yourself afterwards.

Until Whop is set up, development uses the plan switch on Plan & billing (`ALLOW_DEV_PLAN_SWITCH=true`, ignored in
production).

## 4. Sign-in emails — Resend (≈15 min)

1. resend.com → add your domain → add the DNS records it shows → wait for *Verified*.
2. Create an API key → `RESEND_API_KEY`; set `EMAIL_FROM="KivoEdit <login@your-domain>"`.
3. `npm run check` → Resend ✔ (it also checks the domain is verified).

## 5. Google sign-in (optional, ≈10 min)

console.cloud.google.com → APIs & Services → Credentials → OAuth client (Web). Authorised redirect URIs:
`http://localhost:3100/api/auth/callback/google` (this PC) and `https://kivoedit.com/api/auth/callback/google` (server).
Then `npm run setup -- --google` — it tests the client ID and secret live before saving them.

## 6. Video storage — Supabase Storage (≈15 min)

KivoEdit talks to Supabase Storage through its S3 API (not yet tested against a live Supabase project; the launch
checklist in DEPLOY.md has the upload test).

1. supabase.com → new project near your server → **Storage** → create a **private** bucket, e.g. `kivoedit-media`.
2. Storage → Settings → **S3 Connection**: turn it on, copy the endpoint and region, and create an access key.
3. Storage → Settings: raise the **upload file size limit** (KivoEdit accepts clips up to 4 GB; the Free plan stops at
   50 MB, so real footage needs Pro).
4. Set `STORAGE_DRIVER=s3`, `S3_ENDPOINT=https://<project-ref>.storage.supabase.co/storage/v1/s3`, `S3_REGION` (the
   project's region, e.g. `ap-southeast-1`), `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`. `npm run check`
   opens the bucket and must show ✔.

Step by step, with what each setting means: [DEPLOY.md](DEPLOY.md#step-4--storage-supabase).

## 7. Deploy (≈45 min)

Full details: [DEPLOY.md](DEPLOY.md). In short:

1. Domain: kivoedit.com. Server: a **VPS** with Docker, 2 vCPU / 8 GB / ~100 GB disk (e.g. Hostinger KVM 2,
   ≈ $9–15/month; what it can render is under [Capacity](DEPLOY.md#capacity-one-2-vcpu--8-gb-server)). Shared "web
   hosting" or Node.js app hosting can't run KivoEdit: it needs Docker for the database and the FFmpeg video worker.
2. Point kivoedit.com's A record (and `www`) at the server's IP.
3. Copy `.env.production.example` to `.env.production` and fill it in (everything from steps 1–6; the domain,
   `APP_URL=https://kivoedit.com`, sender and support address are already filled in; add a fresh `BETTER_AUTH_SECRET`).
4. `docker compose -f compose.prod.yml up -d --build` (Caddy gets the HTTPS certificate automatically).
5. `docker compose -f compose.prod.yml exec web npm run check` → all launch items ✔.
6. Make a real video end to end, buy a plan with your own card, download, cancel.

## 8. Before you announce it

- Set `SUPPORT_EMAIL`, `LEGAL_ENTITY`, `LEGAL_ADDRESS` and `LEGAL_JURISDICTION` (they fill in `/terms`, `/privacy`,
  `/refunds` and `/cookies`), then have a lawyer read those four pages for your country.
- Move Groq to the paid **Developer tier**: the free tier views only about 2 clips a minute and is for testing. Set a
  monthly spend limit on the Claude key. The Privacy Policy names Anthropic (Claude) and Groq as the AI providers
  (under their API terms, inputs aren't used for training).
- Production must have `ALLOW_DEV_PLAN_SWITCH=false` and `ALLOW_PRIVATE_URLS=false` (the server refuses to start otherwise).
- Turn on database backups (see DEPLOY.md) and keep the raw-clip retention setting.
- Watch the first users' jobs in the worker logs for a few days.

## What only you can do

Creating the accounts (Anthropic, Groq, Whop, Resend, Supabase, Cloudflare for DNS and Turnstile, Google Cloud), pasting secret keys, payout and
KYC details in Whop, buying the domain and server, DNS changes, licensing music, and the legal pages. Everything else
is in the code.
