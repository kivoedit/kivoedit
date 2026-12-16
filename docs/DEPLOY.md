# Deploying KivoEdit

One server runs everything with Docker: **Caddy** (automatic HTTPS) → **web** (Next.js) + **worker** (FFmpeg renders) + **Postgres**. Videos are stored in **Supabase Storage**, through its S3 API. Updates are one command.

```
Users ──https──► Caddy ──► web (Next.js, API, MCP) ──► Postgres
                   │            │  signed upload/download URLs
                   │            ▼
                   │   Supabase Storage  ◄── worker (FFmpeg + Claude: vision, planning; Groq: Whisper, backup)
```

## What it costs per month

| Item | Cost |
|---|---|
| Server: 2 vCPU / 8 GB RAM / ~100 GB disk (Ubuntu 24.04), e.g. Hostinger KVM 2 | ~$9–15 (KVM 2: $8.79 on a 24-month term, $14.99 at renewal; checked 9 December 2026) |
| Domain (.com via Cloudflare Registrar) | ~$1 (≈ $10–12/year) |
| Supabase Storage | Pro plan from $25 (100 GB, then $0.0213/GB; 250 GB egress). The Free plan (1 GB, files up to 50 MB) only suits testing |
| Resend (sign-in emails) | free up to 3,000/month |
| AI (Claude views the footage and plans; Groq transcribes and is the backup, on its paid Developer tier) | pay as you go; the per-edit cost with Claude is still to be measured before launch ([COSTS.md](COSTS.md)) |
| Whop | % per sale only (see whop.com fees) |
| Off-site backups (a Cloudflare R2 bucket: a different provider from the videos, on purpose) | a few cents (one small encrypted dump a night) |
| Alerts (a Discord or Slack webhook) and uptime check (UptimeRobot) | free |

---

## Step 1 — Domain (Cloudflare)
1. Create a Cloudflare account and buy your domain in **Domain Registration** (or move your existing domain's DNS to Cloudflare).

## Step 2 — Server
1. Create an **Ubuntu 24.04** server with **2 vCPU, 8 GB RAM, ~100 GB disk** (the launch target is a Hostinger KVM 2; what it can render is under [Capacity](#capacity-one-2-vcpu--8-gb-server)). Pick a region near your users (Singapore for India/Asia, Germany/US East for Europe/US). Providers: Hostinger, Hetzner, DigitalOcean, Vultr — compare prices.
2. Add your SSH key while creating it. Note the server's **IP address**.

## Step 3 — DNS
In Cloudflare → your domain → **DNS**:
- `A` record: name `@` → your server IP — **Proxy status: DNS only** (grey cloud).
- `CNAME` record: name `www` → `@` — DNS only.

(Keep it grey so Caddy can get the HTTPS certificate. You can turn the orange proxy on later with SSL mode **Full (strict)**.)

## Step 4 — Storage (Cloudflare R2)
KivoEdit moved from Supabase Storage to Cloudflare R2 on 16 December 2026: Supabase paused the free project and its
storage stopped answering. R2 has no egress fees (people download and stream videos for free), never pauses, takes
files up to 5 GB in one upload, and its free tier holds 10 GB.

1. dash.cloudflare.com → **R2 Object Storage** (add a payment method once to turn R2 on; the free tier still applies).
2. **Create bucket**: `kivoedit-media`, location **Automatic**. Keep it private: downloads use signed links.
3. The bucket → **Settings → CORS policy → Add CORS policy**, paste:
   ```json
   [
     {
       "AllowedOrigins": ["https://kivoedit.com", "https://www.kivoedit.com"],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["*"],
       "ExposeHeaders": ["ETag", "Content-Length", "Content-Range", "Accept-Ranges"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
   Browsers upload straight to the bucket with signed links (PUT), and the editor's preview reads frames of the video
   (GET with CORS), so both must be allowed from the site.
4. **R2 → Manage API tokens → Create API token**: permission **Object Read & Write**, limited to `kivoedit-media`.
   Copy the **Access Key ID**, the **Secret Access Key** and the **S3 endpoint**
   (`https://<account-id>.r2.cloudflarestorage.com`). The secret is shown once; it stays on the server.
5. These go into `.env.production`: `STORAGE_DRIVER=s3`, `S3_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com`,
   `S3_REGION=auto`, `S3_BUCKET=kivoedit-media`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`. `npm run check` opens the
   bucket and must show ✔.

## Step 5 — Email (Resend)
1. Sign up at resend.com → **Domains → Add domain** → add the DNS records it shows in Cloudflare → wait until **Verified**.
2. **API Keys → Create** (sending access). Use a from-address on that domain, e.g. `KivoEdit <login@kivoedit.com>`.

## Step 6 — Google sign-in (optional but recommended)
1. console.cloud.google.com → new project → **APIs & Services → OAuth consent screen**: External, app name "KivoEdit", your support email, then **Publish app**.
2. **Credentials → Create credentials → OAuth client ID → Web application**:
   - Authorized JavaScript origin: `https://kivoedit.com`
   - Authorized redirect URI: `https://kivoedit.com/api/auth/callback/google`
3. Copy the Client ID and Client Secret.

## Step 7 — AI key
- Anthropic (Claude): console.anthropic.com → Settings → API keys. Claude views the clips and plans the edit and chat
  changes. Set a monthly spend limit on the key.
- Groq: console.groq.com/keys. Whisper writes the captions, and Groq views and plans when Claude can't.
  Move the account to the paid Developer tier (pay as you go) for production; the free tier is for testing only.

## Step 8 — Payments (Whop, production)
1. In your Whop company (production, not sandbox): finish payout verification, create the **KivoEdit** product with the Agent/Creator/Pro plans (monthly + yearly, optional ₹ versions) and set them to **hidden**.
2. **Developer → Webhooks → Create**: `https://kivoedit.com/api/webhooks/whop` with the `membership.*` events. Copy the signing secret → `WHOP_WEBHOOK_SECRET`.
3. **Developer → API keys → Create** → `WHOP_API_KEY`. Put the plan ids in `WHOP_PLAN_*` and set `WHOP_ENVIRONMENT=production`.

## Step 9 — Put the code on the server
Easiest: push KivoEdit to a **private GitHub repo**, then on the server:

```bash
ssh root@YOUR_SERVER_IP
git clone https://github.com/kivoedit/kivoedit.git /opt/kivoedit
cd /opt/kivoedit
bash deploy/setup-server.sh
```

(Private repo: create a read-only **deploy key** on GitHub, or a fine-grained token, for the clone.)

## Step 10 — Configure and start
```bash
cd /opt/kivoedit
cp .env.production.example .env.production
nano .env.production        # fill everything from steps 1–8, plus SIGNUP_ALLOWLIST and FOUNDER_EMAILS
openssl rand -base64 48      # use for BETTER_AUTH_SECRET
openssl rand -hex 24         # use for POSTGRES_PASSWORD (also inside DATABASE_URL)
bash deploy/deploy.sh
```

The first build takes ~5 minutes. Then open `https://kivoedit.com/api/health` — it should say `"ok":true` and `"db":"up"`,
and within a minute `"worker":{"ok":true,…}` (the worker's heartbeat) and the queue's oldest waiting job.

`setup-server.sh` printed a **backup passphrase** notice: copy `/etc/kivoedit/backup.pass` into your password manager
now — every backup is encrypted with it. Then set up alerts, off-site backups and the uptime check:
[docs/OPERATIONS.md](OPERATIONS.md).

Cached pages (the new home page) are rendered once while the image builds, so `compose.prod.yml` passes six public
settings from `.env.production` into the build: `APP_URL`, `SUPPORT_EMAIL`, the three `LEGAL_*` and `SIGNUP_OPEN`.
Never add secrets to those build args: anyone with the image can read them. Everything else is read when the server
runs, and cached pages re-render with it within 10 minutes.

For the private test, set `SIGNUP_ALLOWLIST` to the founders' addresses (only they can create accounts) and
`FOUNDER_EMAILS` to the same addresses (Pro's limits while checkout is off):
[docs/OPERATIONS.md](OPERATIONS.md#sign-in-protection).

If something is missing, the web/worker container stops with a clear list of missing settings:
```bash
docker compose -f compose.prod.yml --env-file .env.production logs -f web worker
```

### The 9 styles

Nothing to set up: the Docker image installs Chromium (it draws the styles' words and motion graphics, through
`engine/html-layer.ts`), and the person cut-out model ships in `assets/models/modnet.onnx`. It makes a render heavier: roughly 20-40 s more per 30-second video on 4
vCPUs, about twice that on this 2 vCPU server for Headline (the cut-out, `MATTE_THREADS`, runs in a thread of its own only while a word is
behind the person, while Chrome draws the words; the styles that put the person on a new background cut them out the whole time). Chrome uses about 250 MB while it draws; one Chrome draws one drawing at a time. A new version of the same cut (new text, music or graphics) reuses the cut-out. If
Chrome or the model is missing, the edit still renders, with the classic graphics.

### Cut-out effects (Character intro, Beat outline, Clone trail)

Nothing to set up for people: they use the same person model (`assets/models/modnet.onnx`). Each costs a few seconds
on a 15-second edit: the intro cuts out one frame; the outline and trail first judge every shot on a quick look and
make the cut-out only for shots where the person is clear (about 10 s on a desktop CPU, several times that on 2
vCPUs: the gym job under [Capacity](#capacity-one-2-vcpu--8-gb-server)). Shots without a clear person get neither, and
if anything fails the edit renders without them.

The cut-out is for people only. Character intros on cars and products still freeze on the beat and land with a
punch-in, flash and jolt, without a cut-out.

## Step 11 — After launch
- **Backups**: already scheduled by `setup-server.sh` (nightly at 03:17, encrypted, 14 days kept on the server). Add
  the off-site copy and rehearse one restore: [docs/OPERATIONS.md](OPERATIONS.md#backups).
- **Alerts**: emailed to `ALERT_EMAIL` (else the first `ADMIN_EMAILS` or `FOUNDER_EMAILS` address) through Resend. Failed
  edits, billing events that match no plan or account, a stuck worker, low disk, failed backups and deploys, and the
  email quota all alert. Optionally also set `ALERT_WEBHOOK_URL` (a Discord or Slack webhook).
- **Error tracking**: create a free Sentry project and set `SENTRY_DSN` in `.env.production`. Errors from the web app and
  the worker arrive there with their stack traces, scrubbed of personal data ([docs/OPERATIONS.md](OPERATIONS.md#error-tracking-sentry)).
- **Uptime monitoring**: add `https://kivoedit.com/api/health?strict=1` to UptimeRobot (free). It fails when the
  database is down, the worker stops sending its heartbeat or a job has waited over 15 minutes, not only when the site is down.
- **Updates**: see [Updating](#updating) below.
- **More rendering capacity**: not `WORKERS=2` on this server (see [Capacity](#capacity-one-2-vcpu--8-gb-server)): move rendering to its own server.

## Updating

By hand (or let [auto-deploy](#auto-deploy) do it on every push to `main`): push the commit to the server, then deploy it:

```bash
git push kivoedit-vps:/opt/kivoedit <commit>:refs/heads/next-deploy
ssh kivoedit-vps 'cd /opt/kivoedit && git merge --ff-only next-deploy'
ssh -t kivoedit-vps 'sudo bash /opt/kivoedit/deploy/deploy.sh'
```

(The branch is `next-deploy`, not `deploy`: the server's copy has an old `deploy/private-production` branch, and Git
can't hold a branch named `deploy` beside it.)

`deploy.sh` builds `volt-app:<commit>` while the old version keeps serving, saves a database dump (and stops if that
fails), restarts web and waits until it's healthy (it applies the migrations as it starts), then restarts the worker,
which first finishes the edit it's running (up to 30 minutes). If the new version doesn't come up, it alerts and
switches back to the previous image on its own. Everything goes to `/var/log/kivoedit-deploy.log`.

- **Roll back**: `sudo bash deploy/rollback.sh` switches to the image that ran before the last deploy;
  `sudo bash deploy/rollback.sh <commit>` to another kept one (`docker images volt-app`; the running image, the previous
  one and two more are kept). Only the containers change; the database keeps what the newer version added.
- **Migrations only add** (new tables, new nullable or defaulted columns), never drop or rename in the same deploy, so
  an older image always runs on the newer database. Remove something in a later deploy, once nothing reads it.

### Auto-deploy

Once it's on, every push to `main` on GitHub goes live by itself. The server checks `main` every minute
(`kivoedit-autodeploy.timer` runs [deploy/autodeploy.sh](../deploy/autodeploy.sh)), fetches a new commit with its own
read-only deploy key, and runs `deploy.sh` as above. No secret is stored on GitHub, and the key's private half never
leaves the server. The trade-off: whoever can push to `main` can run code on the server, with no sudo password.

- **Turn it on** (once): `sudo bash deploy/setup-autodeploy.sh`, then add the public key it prints to the repo's
  **Settings → Deploy keys**, with "Allow write access" off.
- **What it did**: `/var/log/kivoedit-autodeploy.log` (its decisions) and `/var/log/kivoedit-deploy.log` (the deploys).
- **A failed deploy** isn't tried again: `deploy.sh` alerts and keeps or restores the version before, and the next push
  is tried. Local edits to tracked files in `/opt/kivoedit`, or a `main` that was rewritten, stop it with an alert:
  deploy those by hand, as above.
- **Pause**: `sudo systemctl stop kivoedit-autodeploy.timer` (until the next reboot). **Off**: `sudo systemctl disable
  --now kivoedit-autodeploy.timer`.

## Capacity (one 2 vCPU / 8 GB server)

Rendering is the only part that needs this server's CPU: uploads and downloads go straight to Supabase Storage with signed links, and
the AI runs at Anthropic and Groq. Measured for the production audit on two real 4-clip jobs, pinned to 2 CPUs with this
server's settings (one worker, `VOLT_CONCURRENCY=2`) and AI calls off. Treat every
figure as ±40% until the same two jobs have run on the server itself (launch checklist).

| 15-second 1080×1920 edit | Time on 2 vCPU | Peak memory |
|---|---|---|
| Car: speed ramps, flashes, shake, freeze intro | 69 s | 0.9 GB |
| Gym: cut-out intro, beat outline, clone trail | 122 s | 1.5 GB |

- **A change or hand edit** re-renders from the saved plan: 54 s (car) to 120 s (gym). Real jobs add 10–30 s of network
  waits (AI planning, storage transfers, transcription).
- **Throughput:** about 40 car-style or 25 gym-style renders an hour at 100% CPU. Plan on **15–25 an hour** sustained,
  which keeps CPU under 70% so the site and Postgres stay responsive. Every AI change and hand edit counts as a render.
- **Bursts queue:** the 20th person to submit at the same moment waits roughly 30–50 minutes. A 60-second video takes
  about 4–8 minutes (estimate: time grows with length).
- **Memory:** one render 0.9–1.5 GB, Chrome for designed looks 0.25–0.5 GB more, web 0.3–0.6 GB, Postgres 0.2–0.5 GB,
  OS, Docker and Caddy 0.5–0.8 GB: about 2.2–4 GB in all. `compose.prod.yml` caps the worker at 1.5 CPUs and 4 GB and
  web at 1 GB, and tells the kernel to kill a render before Postgres.
- **One worker.** A second render fits in memory but not in CPU: on 2 vCPUs both run about half as fast, so throughput
  stays flat while waits and memory double. Keep `WORKERS=1` (`deploy.sh` warns otherwise).
- **Disk fills first.** Phone footage is large (4K is roughly 350–450 MB a minute): a Creator project at its 15-minute limit
  is about 6 GB, a Pro project at 30 minutes about 12 GB. The worker keeps its downloaded copy of a project's clips
  for `KEEP_CLIPS_HOURS` (2) after its last job and removes idle projects' copies first when a job needs room, refuses
  to start a job with less than `MIN_FREE_DISK_GB` (15) free, removes the files of deleted projects, expires its cache
  by age and keeps rendered shots under `RENDER_CACHE_GB` (8). `deploy/monitor.sh`
  alerts at 80% and 90% full ([docs/OPERATIONS.md](OPERATIONS.md#disk)).
- Move Groq to the paid **Developer tier** before launch: the free tier views only about 2 clips a minute.

### When to grow

Grow when a measured trigger trips, not on a date: `/api/health` shows how long the oldest job has waited
(`queue.oldestQueuedSec`), and the alerts cover disk. In order:

1. **Rendering on its own server.** The cheapest step and roughly 2–4× the capacity, because this server is then left
   to web and Postgres. Run only the `worker` service there, one worker per 2 dedicated vCPUs (CPU-optimised plans).
   It reaches Postgres over a private link (WireGuard or Tailscale), never through port 5432 opened to the internet.
   Every worker takes jobs from the same Postgres queue (`FOR UPDATE SKIP LOCKED`). Before a second worker runs, do the
   multi-worker fix from the audit (P1: heartbeat and `locked_by` checks, one job folder per attempt).
2. **Managed Postgres.** Point-in-time restore replaces the nightly dump, and the database leaves the disk that renders
   fill. Add a connection pooler once more than about five processes connect (each opens up to `DB_POOL_SIZE`, 10).
3. **More workers** on the same queue, and shared caches in object storage so any worker can serve a change without paying to view the clips again.

### Many visitors (the website)

Visitors who only browse cost far less than edits, and the site is built so a spike lands on caches:

- **Site pages are cached.** The home page, Pricing, Styles, Templates, FAQ and the legal pages are prerendered and
  re-rendered in the background at most every 10 minutes (`revalidate` in `app/(marketing)/layout.tsx`). No session
  lookup, database query or render runs per visit; "Open KivoEdit" for signed-in visitors is picked by CSS from the
  `kivo_in` cookie (proxy.ts, app/layout.tsx). Keep it that way: nothing in those pages may read cookies, headers or
  the session.
- **Media is cacheable.** Showcase videos, mascots and fonts are sent with a one-day cache (next.config.ts), so
  browsers don't ask again and a CDN can hold them.
- **Put Cloudflare's proxy in front** (the orange cloud on the `@` and `www` records, SSL mode *Full (strict)*) once
  traffic grows: it then serves the cached pages and media from its edge, and the server only sees what changes.
- **Before a second web server:** move the rate limiter (`lib/ratelimit.ts`, in memory per process) to Postgres or
  Redis, so the limits hold across servers. Then any number of `web` containers can run behind a load balancer: they
  keep no other state, and sessions live in Postgres.

## Launch checklist
- [ ] `/api/health` OK, sign-in email arrives, Google sign-in works
- [ ] Upload a real phone clip over 50 MB from a browser on `https://kivoedit.com` → edit finishes → download works (proves Supabase's CORS, the raised upload limit and signed links)
- [ ] Paste a Google Drive link → it imports
- [ ] Buy Creator on Whop production with a real card → plan upgrades → cancel → "Keep my plan" → refund it in Whop
- [ ] Connect Claude Code with an API key → `kivoedit_list_videos` works
- [ ] Terms & Privacy reviewed by a lawyer; support email set
- [ ] Optional: licensed music added to `assets/music/manifest.json`, next to the 7 generated tracks
- [ ] `ALLOW_DEV_PLAN_SWITCH=false`, `ALLOW_PRIVATE_URLS=false`, `WHOP_ENVIRONMENT=production`
- [ ] Sign-up: `SIGNUP_ALLOWLIST` lists exactly who may join (an unlisted address is told it's invite-only), or
      `SIGNUP_OPEN=true` opens it on purpose for the public launch (with neither, the web server won't start)
- [ ] A test alert arrives by email ([docs/OPERATIONS.md](OPERATIONS.md#alerts))
- [ ] `SENTRY_DSN` set, a test event arrives, and the DSN has a rate limit ([docs/OPERATIONS.md](OPERATIONS.md#error-tracking-sentry))
- [ ] Backup passphrase in your password manager, off-site bucket set, one restore rehearsed with `deploy/restore.sh`
- [ ] UptimeRobot watches `/api/health?strict=1`
- [ ] Turnstile keys set (`TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`) and email sign-in still works
- [ ] The two benchmark jobs from [Capacity](#capacity-one-2-vcpu--8-gb-server) run on the server; numbers updated
