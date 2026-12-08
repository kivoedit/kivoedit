# Deploying KivoEdit

One server runs everything with Docker: **Caddy** (automatic HTTPS) → **web** (Next.js) + **worker** (FFmpeg renders) + **Postgres**. Videos are stored in **Cloudflare R2**. Updates are one command.

```
Users ──https──► Caddy ──► web (Next.js, API, MCP) ──► Postgres
                   │            │  signed upload/download URLs
                   │            ▼
                   │      Cloudflare R2  ◄── worker (FFmpeg + Gemini + Whisper)
```

## What it costs per month

| Item | Cost |
|---|---|
| Server: 4 vCPU / 8 GB RAM / 80 GB SSD (Ubuntu 24.04) | ~$20–40 |
| Domain (.com via Cloudflare Registrar) | ~$1 (≈ $10–12/year) |
| Cloudflare R2 | free up to 10 GB, then $0.015/GB, no download fees |
| Resend (sign-in emails) | free up to 3,000/month |
| AI (Gemini watches footage, Groq plans and transcribes) | ~$0.005–0.03 per video (measured), pay as you go |
| Whop | % per sale only (see whop.com fees) |

---

## Step 1 — Domain (Cloudflare)
1. Create a Cloudflare account and buy your domain in **Domain Registration** (or move your existing domain's DNS to Cloudflare).

## Step 2 — Server
1. Create an **Ubuntu 24.04** server with **4 vCPU, 8 GB RAM, 80 GB+ SSD**. Pick a region near your users (Singapore for India/Asia, Germany/US East for Europe/US). Providers: Hetzner, DigitalOcean, Vultr — compare prices.
2. Add your SSH key while creating it. Note the server's **IP address**.

## Step 3 — DNS
In Cloudflare → your domain → **DNS**:
- `A` record: name `@` → your server IP — **Proxy status: DNS only** (grey cloud).
- `CNAME` record: name `www` → `@` — DNS only.

(Keep it grey so Caddy can get the HTTPS certificate. You can turn the orange proxy on later with SSL mode **Full (strict)**.)

## Step 4 — Storage (Cloudflare R2)
1. Cloudflare → **R2** → create bucket `volt-media` (location: Automatic).
2. **R2 → Manage API tokens → Create token**: *Object Read & Write*, limited to `volt-media`. Copy the **Access Key ID**, **Secret Access Key** and the **S3 endpoint** (`https://<account-id>.r2.cloudflarestorage.com`).
3. Bucket → **Settings → CORS policy** → paste (replace the domain) — browsers upload straight to R2:

```json
[
  {
    "AllowedOrigins": ["https://kivoedit.com"],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedHeaders": ["content-type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

## Step 5 — Email (Resend)
1. Sign up at resend.com → **Domains → Add domain** → add the DNS records it shows in Cloudflare → wait until **Verified**.
2. **API Keys → Create** (sending access). Use a from-address on that domain, e.g. `KivoEdit <login@kivoedit.com>`.

## Step 6 — Google sign-in (optional but recommended)
1. console.cloud.google.com → new project → **APIs & Services → OAuth consent screen**: External, app name "KivoEdit", your support email, then **Publish app**.
2. **Credentials → Create credentials → OAuth client ID → Web application**:
   - Authorized JavaScript origin: `https://kivoedit.com`
   - Authorized redirect URI: `https://kivoedit.com/api/auth/callback/google`
3. Copy the Client ID and Client Secret.

## Step 7 — AI keys
- Gemini: aistudio.google.com/apikey (enable billing for production limits).
- Groq: console.groq.com/keys.

## Step 8 — Payments (Whop, production)
1. In your Whop company (production, not sandbox): finish payout verification, create the **KivoEdit** product with the Agent/Creator/Pro plans (monthly + yearly, optional ₹ versions) and set them to **hidden**.
2. **Developer → Webhooks → Create**: `https://kivoedit.com/api/webhooks/whop` with the `membership.*` events. Copy the signing secret → `WHOP_WEBHOOK_SECRET`.
3. **Developer → API keys → Create** → `WHOP_API_KEY`. Put the plan ids in `WHOP_PLAN_*` and set `WHOP_ENVIRONMENT=production`.

## Step 9 — Put the code on the server
Easiest: push KivoEdit to a **private GitHub repo**, then on the server:

```bash
ssh root@YOUR_SERVER_IP
git clone https://github.com/YOUR_USER/volt.git /opt/volt
cd /opt/volt
bash deploy/setup-server.sh
```

(Private repo: create a read-only **deploy key** on GitHub, or a fine-grained token, for the clone.)

## Step 10 — Configure and start
```bash
cd /opt/volt
cp .env.production.example .env.production
nano .env.production        # fill everything from steps 1–8
openssl rand -base64 48      # use for BETTER_AUTH_SECRET
openssl rand -hex 24         # use for POSTGRES_PASSWORD (also inside DATABASE_URL)
bash deploy/deploy.sh
```

The first build takes ~5 minutes. Then open `https://kivoedit.com/api/health` — it should say `{"ok":true,"db":"up"}`.

If something is missing, the web/worker container stops with a clear list of missing settings:
```bash
docker compose -f compose.prod.yml --env-file .env.production logs -f web worker
```

### Depth word

Nothing to set up: the Docker image installs Chromium (Puppeteer draws the giant words with it) and the person cut-out
model ships in `assets/models/modnet.onnx`. It makes a render heavier: roughly 20-40 s more per 30-second video on a
4 vCPU server (the cut-out, `MATTE_THREADS`, default 4, runs only while a word is behind the person, while Chrome
draws the words). Chrome uses about 250 MB while it draws; `LOOK_TABS` sets how many browsers draw at once (default a
third of the CPU threads, 1-4). A new version of the same cut (new text, music or graphics) reuses the cut-out. If
Chrome or the model is missing, the edit still renders, with the classic graphics.

### Cut-out effects (Character intro, Beat outline, Clone trail)

Nothing to set up for people: they use the same person model (`assets/models/modnet.onnx`). Each costs a few seconds
on a 15-second edit: the intro cuts out one frame; the outline and trail first judge every shot on a quick look and
make the cut-out only for shots where the person is clear (about 10 s on a desktop CPU, more on 4 vCPU). Shots without
a clear person get neither, and if anything fails the edit renders without them.

Character intros on **cars and products** need the subject model, BiRefNet_lite (224 MB, MIT): `npm run models:fetch`
puts it in `assets/models/`. It peaks at about 6 GB of memory for its one frame and takes 10-60 s, so only use it on a
worker with 16 GB or more; it starts only when `SUBJECT_MIN_FREE_MB` (default 6500) is free and gives up after
`SUBJECT_TIMEOUT_S` (default 150). The Docker image leaves it out, and the standard 4 vCPU / 8 GB server never needs
it: without it, intros on things that aren't people freeze with a punch-in, flash and jolt instead of the cut-out.

## Step 11 — After launch
- **Backups**: `crontab -e` and add
  `0 3 * * * /opt/volt/deploy/backup.sh >> /var/log/volt-backup.log 2>&1`
  (optional off-site copy: install rclone with an R2 remote named `r2`).
- **Uptime monitoring**: add `https://kivoedit.com/api/health` to UptimeRobot (free).
- **Updates**: `cd /opt/volt && bash deploy/deploy.sh` (pulls, rebuilds, migrates the database, restarts; running edits finish first).
- **More rendering capacity**: `WORKERS=2 bash deploy/deploy.sh`, or move to a bigger server. Each worker renders one video at a time using `VOLT_CONCURRENCY` CPU threads of FFmpeg.

## Handling 1,000+ users

KivoEdit keeps running when your laptop is off once it's on a server (steps above). Capacity, measured 16 Nov 2026 on a
laptop that was also running the dev server and a worker:

| Part | Measured | What it means |
|---|---|---|
| Web + API (production build) | ~1,900 API requests/s (50 ms median) and ~87 full landing-page renders/s at 100 concurrent connections | One server handles far more than 1,000 users browsing at once |
| Uploads / downloads | Go straight to Cloudflare R2 with signed links | Video traffic never touches the server |
| AI (Gemini + Groq) | 5–15 s per edit, done by the providers | Scales with your API plan, not your server |
| Rendering (FFmpeg) | ~10–25 s per 15–45 s video | The only part that needs your CPU |

Rendering is the bottleneck, so scale workers:
- **Start (up to ~1,000 users):** one 4 vCPU / 8 GB server, `WORKERS=2`, `VOLT_CONCURRENCY=2`. Roughly 250–400 edits an
  hour (6,000+ a day) — about 2–3 edits per user per day for 1,000 users with room for peaks.
- **Growing:** move to 8 vCPU and `WORKERS=3–4`, or add worker-only servers. Every worker takes jobs from the same
  Postgres queue (`FOR UPDATE SKIP LOCKED`), so they never clash; a crashed worker's job is re-queued automatically.
- **Worker-only server:** same image, run only the `worker` service with `.env.production` pointing `DATABASE_URL` at
  the main database (open Postgres to that server's IP only, or use a managed Postgres such as Neon).
- **Keep `WORKERS × VOLT_CONCURRENCY` ≤ vCPUs** so renders don't fight for CPU.
- Turn on **Gemini billing** before launch: the free tier allows only ~20 requests per model per day.

## Launch checklist
- [ ] `/api/health` OK, sign-in email arrives, Google sign-in works
- [ ] Upload a real phone clip → edit finishes → download works (R2 CORS OK)
- [ ] Paste a Google Drive link → it imports
- [ ] Buy Creator on Whop production with a real card → plan upgrades → cancel → "Keep my plan" → refund it in Whop
- [ ] Connect Claude Code with an API key → `kivoedit_list_videos` works
- [ ] Terms & Privacy reviewed by a lawyer; support email set
- [ ] Licensed music tracks added to `assets/music/manifest.json` (otherwise edits use the clips' own audio)
- [ ] `ALLOW_DEV_PLAN_SWITCH=false`, `ALLOW_PRIVATE_URLS=false`, `WHOP_ENVIRONMENT=production`
