# Deploying Volt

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
| AI (Gemini + Groq) | ~$0.06–0.12 per video, pay as you go |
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
    "AllowedOrigins": ["https://volt.example.com"],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedHeaders": ["content-type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

## Step 5 — Email (Resend)
1. Sign up at resend.com → **Domains → Add domain** → add the DNS records it shows in Cloudflare → wait until **Verified**.
2. **API Keys → Create** (sending access). Use a from-address on that domain, e.g. `Volt <login@volt.example.com>`.

## Step 6 — Google sign-in (optional but recommended)
1. console.cloud.google.com → new project → **APIs & Services → OAuth consent screen**: External, app name "Volt", your support email, then **Publish app**.
2. **Credentials → Create credentials → OAuth client ID → Web application**:
   - Authorized JavaScript origin: `https://volt.example.com`
   - Authorized redirect URI: `https://volt.example.com/api/auth/callback/google`
3. Copy the Client ID and Client Secret.

## Step 7 — AI keys
- Gemini: aistudio.google.com/apikey (enable billing for production limits).
- Groq: console.groq.com/keys.

## Step 8 — Payments (Whop, production)
1. In your Whop company (production, not sandbox): finish payout verification, create the **Volt** product with the Agent/Creator/Pro plans (monthly + yearly, optional ₹ versions) and set them to **hidden**.
2. **Developer → Webhooks → Create**: `https://volt.example.com/api/webhooks/whop` with the `membership.*` events. Copy the signing secret → `WHOP_WEBHOOK_SECRET`.
3. **Developer → API keys → Create** → `WHOP_API_KEY`. Put the plan ids in `WHOP_PLAN_*` and set `WHOP_ENVIRONMENT=production`.

## Step 9 — Put the code on the server
Easiest: push Volt to a **private GitHub repo**, then on the server:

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

The first build takes ~5 minutes. Then open `https://volt.example.com/api/health` — it should say `{"ok":true,"db":"up"}`.

If something is missing, the web/worker container stops with a clear list of missing settings:
```bash
docker compose -f compose.prod.yml --env-file .env.production logs -f web worker
```

## Step 11 — After launch
- **Backups**: `crontab -e` and add
  `0 3 * * * /opt/volt/deploy/backup.sh >> /var/log/volt-backup.log 2>&1`
  (optional off-site copy: install rclone with an R2 remote named `r2`).
- **Uptime monitoring**: add `https://volt.example.com/api/health` to UptimeRobot (free).
- **Updates**: `cd /opt/volt && bash deploy/deploy.sh` (pulls, rebuilds, migrates the database, restarts; running edits finish first).
- **More rendering capacity**: `WORKERS=2 bash deploy/deploy.sh`, or move to a bigger server. Each worker renders one video at a time using `VOLT_CONCURRENCY` CPU threads of FFmpeg.

## Launch checklist
- [ ] `/api/health` OK, sign-in email arrives, Google sign-in works
- [ ] Upload a real phone clip → edit finishes → download works (R2 CORS OK)
- [ ] Paste a Google Drive link → it imports
- [ ] Buy Creator on Whop production with a real card → plan upgrades → cancel → "Keep my plan" → refund it in Whop
- [ ] Connect Claude Code with an API key → `volt_list_videos` works
- [ ] Terms & Privacy reviewed by a lawyer; support email set
- [ ] Licensed music tracks added to `assets/music/manifest.json` (otherwise edits use the clips' own audio)
- [ ] `ALLOW_DEV_PLAN_SWITCH=false`, `ALLOW_PRIVATE_URLS=false`, `WHOP_ENVIRONMENT=production`
