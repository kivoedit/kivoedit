# Launching KivoEdit — step by step

Everything in the code is done and tested locally. What's left needs your accounts, keys, money or a domain, which
only you can create. Work top to bottom; each step ends with a check you can run.

`npm run check` tests every integration live (read-only, free). `npm run setup` asks for keys, tests each one and
saves it to `.env` only when it works. In development, **KivoEdit → Setup** (`/app/setup`) shows the same checks.

---

## 1. AI keys — makes the editor actually smart (≈10 min, free to start)

| Key | Where | What it turns on |
|---|---|---|
| `GROQ_API_KEY` | console.groq.com → API Keys → *Create API Key* | Word-by-word captions, filler-word removal, exact jump cuts, planning the edit, and quick AI viewing of clips when Gemini can't answer |
| `GEMINI_API_KEY` | aistudio.google.com → *Get API key* → *Create API key* | Watching the whole video (the best footage understanding), AI shot picks, chat changes |

1. Create both keys (sign in with Google for AI Studio; any email for Groq).
2. In the KivoEdit folder: `npm run setup` → paste each key when asked.
3. Restart both processes: stop and re-run `npm run dev` and `npm run worker` (both start Docker Desktop and the
   database first if they aren't running).
4. Test: make a video from a clip of you talking. You should get captions and a chat reply that knows the content.

Free tiers are fine for testing. Before real users upload footage, turn on billing for the Gemini API key (paid tier
content isn't used to train Google's models) and add a payment method in Groq. On the free tiers Gemini often doesn't
answer in time and Groq's vision model takes about 2 clips a minute, so edits with many clips are slow until then.

## 2. Music library (before launch, optional)

KivoEdit ships only a generated test beat, which is never put into real edits. Buy or license tracks you're allowed to use
inside an app (a business/SaaS licence), put the files in `assets/music/`, and add each to `assets/music/manifest.json`:

```json
{ "id": "drive-128", "file": "drive-128.mp3", "title": "Drive", "moods": ["energetic", "hype"], "bpm": 128, "offset": 0.12, "duration": 142, "license": "Your licence name / receipt id" }
```

`offset` is where the first beat lands (seconds); `bpm` must be constant. Set `MUSIC_DIR=assets/music`.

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

   Plus the **$1 trial** (`WHOP_PLAN_TRIAL`): a Creator plan with an initial price of **$1**, a **7-day trial**, then
   **$19/month** — and turn on "one per customer". The site always shows the renewal price next to the offer.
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

## 6. Video storage — Cloudflare R2 (≈15 min)

1. Cloudflare → R2 → create a bucket (e.g. `volt-media`).
2. R2 → Manage API tokens → create a token with **Object Read & Write** on that bucket.
3. Bucket → Settings → **CORS**: allow `PUT` and `GET` from `https://kivoedit.com` with header `Content-Type`
   (browsers upload straight to R2 with signed links).
4. Set `STORAGE_DRIVER=s3`, `S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com`, `S3_REGION=auto`,
   `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`. `npm run check` → R2 ✔.

## 7. Deploy (≈45 min)

Full details: [DEPLOY.md](DEPLOY.md). In short:

1. Domain: kivoedit.com. Server: a **VPS** with Docker (4 vCPU / 8 GB or more, e.g. Hostinger KVM 4 or Hetzner
   CX32, ≈ $10–20/month). Shared "web hosting" or Node.js app hosting can't run KivoEdit: it needs Docker for the
   database and the FFmpeg video worker.
2. Point kivoedit.com's A record (and `www`) at the server's IP.
3. Copy `.env.production.example` to `.env.production` and fill it in (everything from steps 1–6; the domain,
   `APP_URL=https://kivoedit.com`, sender and support address are already filled in; add a fresh `BETTER_AUTH_SECRET`).
4. `docker compose -f compose.prod.yml up -d --build` (Caddy gets the HTTPS certificate automatically).
5. `docker compose -f compose.prod.yml exec web npm run check` → all launch items ✔.
6. Make a real video end to end, buy a plan with your own card, download, cancel.

## 8. Before you announce it

- Set `SUPPORT_EMAIL`, `LEGAL_ENTITY`, `LEGAL_ADDRESS` and `LEGAL_JURISDICTION` (they fill in `/terms`, `/privacy`,
  `/refunds` and `/cookies`), then have a lawyer read those four pages for your country.
- Turn on **Gemini billing** — the Privacy Policy says footage is processed under Google's paid API terms (not used for
  training), and the free tier allows only ~20 requests per model per day.
- Production must have `ALLOW_DEV_PLAN_SWITCH=false` and `ALLOW_PRIVATE_URLS=false` (the server refuses to start otherwise).
- Turn on database backups (see DEPLOY.md) and keep the raw-clip retention setting.
- Watch the first users' jobs in the worker logs for a few days.

## What only you can do

Creating the accounts (Groq, Google AI Studio, Whop, Resend, Cloudflare, Google Cloud), pasting secret keys, payout and
KYC details in Whop, buying the domain and server, DNS changes, licensing music, and the legal pages. Everything else
is in the code.
