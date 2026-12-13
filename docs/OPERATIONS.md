# Running KivoEdit in production

What watches the server, what to do when something alerts, and how to restore a backup. Setting the server up is
[DEPLOY.md](DEPLOY.md). Commands below run on the server from `/opt/kivoedit`, where
`C="docker compose -f compose.prod.yml --env-file .env.production"`.

## Alerts

Problems are emailed through Resend (the account that sends the sign-in links) to `ALERT_EMAIL`, else the first
address in `ADMIN_EMAILS`, else in `FOUNDER_EMAILS`, from `alerts@` on the `EMAIL_FROM` domain. They're also posted to
`ALERT_WEBHOOK_URL` when it's set: a Discord webhook (channel → Edit → Integrations → Webhooks → New → Copy URL) or a
Slack incoming webhook. Every alert is logged too, as a line starting with `[alert]`.

| From | Alerts |
|---|---|
| web and worker (`lib/alert.ts`) | an edit that failed or ran past its deadline, a stuck worker, API errors (500s), a Whop event for an unknown plan or no account, a replaced membership that couldn't be stopped, the Resend quota at 70/90/100%, Turnstile unreachable, low disk on the worker, cleanup that keeps failing |
| server (`deploy/monitor.sh`, every 5 min) | disk over 80% and 90%, no successful backup for 26 hours, a container that is down or unhealthy (it is restarted) |
| deploys (`deploy/deploy.sh`, `deploy/rollback.sh`) | a deploy that didn't come up (it switches back to the previous image on its own), a rollback that failed |
| backups (`deploy/backup.sh`) | a failed dump, check, encryption or off-site copy; backups not copied off-site |

The same problem is emailed at most once every 6 hours while it lasts, and at most `ALERT_EMAILS_PER_DAY` (10) alert
emails go out a day from the app and 10 from the server scripts, so alerts can't use up the sign-in links' daily
quota. The app counts in Postgres, so a process that crashes in a loop can't send one email per restart. The webhook
gets the same problem at most every `ALERT_THROTTLE_MIN` minutes (15) from the app. Email addresses, tokens and keys
are removed from alert text.

Test it from the server (the email should arrive within a minute):

```bash
sudo bash -c 'source deploy/common.sh; ALERT_EVERY_MIN=0 alert test "Test alert: alerts reach you"'
```

## Error tracking (Sentry)

With `SENTRY_DSN` set in `.env.production`, every error the alerts report (a failed edit, an API 500, a crashed
worker, a failed Whop webhook…) also goes to Sentry, every time, with its stack trace, the log lines just before it and
what was running (`job j_… (generate, attempt 1)`, `GET /api/…`), plus errors nothing caught in the web app. The
non-error alerts (low disk, a Whop plan that matches nothing, the email quota) arrive as warnings, one issue per kind.
Events are tagged `service:web` or `service:worker` and `alert:<key>`, e.g. `alert:job-failed`.

Set it up once:

1. sentry.io → Create Project → Next.js. One project serves both web and worker. Copy its DSN (Project Settings →
   Client Keys).
2. Add `SENTRY_DSN=…` to `.env.production` and run `bash deploy/deploy.sh`. Both logs then say `[sentry] error tracking on`.
3. Send a test event: `$C exec worker npx tsx scripts/sentry-test.ts`. It shows in Sentry → Issues within a minute.
4. Client Keys → your key → Rate Limiting: 100 events per hour, so a failure storm can't use up the month's quota (the
   app already sends the same error at most once every 5 minutes per process).
5. Sentry emails the project owner about new issues by default (Alerts → "Send a notification for new issues").

Sentry receives error messages and stack traces (with a few lines of our source code around each frame), recent log
lines, the request's method and path, and the alert key. It never receives IP addresses, cookies, headers, query
strings, request or response bodies, user names or emails, or local variables, and email addresses, URL query strings
(signed links) and tokens are removed from every string before an event leaves the server (`lib/sentry.ts`). No
performance traces, sessions or replays are sent, and no trace headers are added to requests to other services.

Web stack traces name our source files, e.g. `app/api/webhooks/whop/route.ts` line 15, not minified chunks. The build
keeps server source maps in `.next/server` (`next.config.ts`), and `lib/sentry.ts` maps each frame through them when an
event is sent, so nothing needs uploading to Sentry. Server logs still show the minified stacks.

Each deploy is tagged with its git commit (`SENTRY_RELEASE`, set by `deploy.sh`), so an issue shows the deploy that
introduced it. To turn Sentry off, empty `SENTRY_DSN` and deploy; the SDK isn't even loaded then.

## Health check

`GET /api/health` answers `ok`, `db`, the worker's last heartbeat (`worker.heartbeatAgeSec`, `worker.diskFreeGb`) and the
queue (`queue.queued`, `queue.running`, `queue.oldestQueuedSec`). `GET /api/health?strict=1` answers 503 when the
database is down, the worker's heartbeat is older than 2 minutes, or a job has waited over 15 minutes. Point the uptime
monitor (UptimeRobot, 5-minute checks) at the strict URL.

When it fails:

- **db down**: `$C ps postgres` and `$C logs --tail 100 postgres`. A full disk stops Postgres: see [Disk](#disk).
- **worker stale**: `$C logs --tail 200 worker`. The worker writes its heartbeat every 30 s from a timer, so a stale one
  means the process hung or exited. `monitor.sh` restarts an unhealthy worker within 5 minutes; `$C restart worker` does it now.
- **queue stale with a healthy worker**: the worker is busy with long jobs or is refusing jobs for lack of disk (its log
  says `disk low`). See [Capacity](DEPLOY.md#capacity-one-2-vcpu--8-gb-server).

## Logs

```bash
$C logs -f --tail 200 web worker      # app and renders
$C logs -f --tail 200 caddy           # one JSON line per request (sign-in tokens and other secrets in URLs are redacted)
tail -n 50 /var/log/kivoedit-backup.log /var/log/kivoedit-monitor.log
```

Docker keeps at most 5 × 20 MB of logs per container (`/etc/docker/daemon.json`, written by `setup-server.sh`; it
applies to containers created after it, which `deploy.sh` does).

## Stuck and failed edits

- Every edit has a deadline, `JOB_DEADLINE_MIN` (60). Past it, FFmpeg, AI calls and transfers are stopped, the user is
  refunded and told to try again, and an alert fires. AI calls and stock-footage requests also have their own timeouts.
- If a job ignores the stop, the worker gives up 10 minutes later: it fails and refunds the job, alerts and exits, and
  Docker starts it again.
- A job whose worker crashed goes back to the queue after 10 minutes without a heartbeat (after 3 attempts it fails,
  and the user is told).

## Quality check on every video

The picture is measured while the final render pass encodes it (black and frozen frames; the same pass makes the cover
and the timeline strip), the sound in a quick pass over the finished file (after the AAC encoder, so the peaks are the
ones people hear), plus ffprobe:

| Check | Passes when | Otherwise |
|---|---|---|
| Video format | H.264, yuv420p | Warning: may not play everywhere |
| Audio track | Present | Fail |
| Size | Matches the edit | Fail |
| Frame rate | Matches the edit | Warning |
| Length | Within 0.3 s of the edit | Warning up to 1 s, then fail |
| Black frames | None | Warning for a black opening frame or a second of black; fail if the whole video is black |
| Frozen frames | No hold of 3 s or more | Warning |
| Sound | Audible | Warning if silent throughout |
| Loudness | Within 2 LU of −14 LUFS | Warning |
| Peaks | True peak at or under −0.5 dBFS | Warning: may clip after upload |
| Ending | Sound runs to the end | Warning if the last 2 s are silent |
| Streaming | Index at the front of the file | Warning |

A warning or failure never blocks the download. It is information for the person about to post the video.

## The status screen and its time estimate

While an edit runs, the editor asks `GET /api/jobs/:id` every 1.5 s (every 15 s from a hidden tab). It answers with the
job's steps grouped into phases (watching the clips, listening, planning, cutting the shots, the look, final polish),
each with what it is doing and how long it took, and the time left (`lib/job-status.ts`, `lib/job-live.ts`).

The time left is learned from the last 200 finished edits (`lib/eta.ts`): each step's time per second of footage
(before planning) or per second of finished video (the render), the middle half of its recent figures, per kind of job
(first edit, chat change, settings change, hand edit) and, in the render, per look. Bench figures fill in until a kind
of job has history, and the range shown is wider then. A queued job's estimate includes everything ahead of it.

The composer asks the same model before anything is made (`POST /api/estimate`, half a second after the clips or the
settings last change): the footage's length, the template's look and effects, the number of takes and a style
reference, plus what is running and queued at the person's priority or above. It shows "takes about 3–5 min (2 edits
ahead of yours)" under the field.

A hidden tab shows the progress in its title, then "✓ Ready" and a browser notification (if the person allowed them).
An edit that took more than 3 minutes while nobody had the editor open emails "Your video is ready"
(`READY_EMAILS_PER_DAY`, 20): at most one per person per half hour, and none once the day's emails pass 60% of
`RESEND_DAILY_QUOTA`, so sign-in links keep room. An AI agent polling the job doesn't count as watching it.

## Stop

The status card and the first-edit screen have a Stop button (`POST /api/jobs/:id/stop`, `lib/job-stop.ts`). An edit
still in the queue ends at once; a running one gets `jobs.stop_requested_at`, which the worker checks every second and
stops everything the job started, the way a deadline does (the cut-out checks before each frame). Either way it is
refunded, the project goes back to its last version and the chat says "You stopped this change. You weren't charged."
Requests typed while an AI change renders wait in the page and send themselves, in order, once it's done.

## Slow edits

Every edit records its steps as it runs, in `jobs.steps`: each step's key, its start and end (epoch ms) and how far
it got. Next to them are the footage's length, the planned video's length and what was rendered (`input_seconds`,
`output_seconds`, `profile`). To see where the last five edits spent their time:

```sh
$C exec -T postgres psql -U volt -d volt -c "select id, status, input_seconds, output_seconds, profile->>'look' as look,
  (select string_agg(s->>'k' || ' ' || round(((s->>'e')::numeric - (s->>'s')::numeric) / 1000, 1) || 's', ', ')
   from jsonb_array_elements(steps) s where s ? 'e') as took
  from jobs where steps is not null order by created_at desc limit 5"
```

Keys read like paths: `render.look.matte` is the look's cut-out inside the render. A step that failed carries
`"failed": true`. A step without an end was still running when the job stopped. Steps from a second or later take carry
`take`.

## Disk

Everything shares the root disk: Postgres, Docker images, the worker's files and the local backups.

- The worker keeps per project `work/<project>/` (the clip list and saved plans) and an analysis cache, B-roll and
  translation cache in `.volt/cache`. Each job's scratch files are deleted when the job ends. The downloaded clips
  (`work/<project>/src`) stay for `KEEP_CLIPS_HOURS` (2) after the project's last job, so the next change starts without
  a download; with the disk short of room for a job, the worker removes idle projects' clips first, oldest first.
- Each project's render cache, `work/<project>/cache`, keeps its rendered shots, B-roll cutaways, cut-out mattes and
  drawings, so a change that keeps the cut only re-renders the final pass. For a version with a designed look or a
  cut-out effect it also keeps the picture below the captions (about 130 MB for 30 s), made while the worker has no job
  (engine/spare-time.ts, at low priority; a job that comes in stops it): the next version that keeps the cut and the
  look (new captions, text, graphics, emojis, music or sound) starts its final pass from that picture, about half the
  time. The cache goes with the project, expires by age like the cache above, and all projects together stay under
  `RENDER_CACHE_GB` (8): the least recently used entries go first.
- Every hour the worker deletes the folders of deleted projects, scratch files older than 6 hours, kept clips idle for
  `KEEP_CLIPS_HOURS`, and cache files older than `CACHE_MAX_AGE_DAYS` (default `RAW_RETENTION_DAYS` + 1 = 8). The
  translation cache expires by age only. Nothing of a project with a running job is touched.
- With less than `MIN_FREE_DISK_GB` (15) free after that cleanup, the worker stops taking jobs and alerts; a job whose
  clips wouldn't fit fails with a message and a refund.

At 90%: `df -h /`, then `docker system df` (`docker image prune -a` removes old images), `du -sh /var/backups/volt`
(14 days of dumps) and `du -sh /var/lib/docker/volumes/*`.

## Backups

- **What**: the Postgres database (accounts, projects, plans, billing). Videos are in Supabase Storage and are not
  part of it.
- **When**: nightly at 03:17 (`/etc/cron.d/kivoedit`), and before every deploy (`deploy.sh` stops if that dump fails).
- **How**: `pg_dump` to a temporary file → checked (`gzip -t` and pg_dump's closing line) → encrypted with AES-256 →
  checked to decrypt → moved into `/var/backups/volt/volt-<date>-<time>.sql.gz.gpg`. A broken dump never replaces a good one.
- **Passphrase**: `/etc/kivoedit/backup.pass`, made by `setup-server.sh`. Keep a copy in your password manager: without
  it no backup can be read, and a new server needs it to restore.
- **Kept**: 14 days on the server, 30 days off-site (`BACKUP_REMOTE_KEEP_DAYS`). Deleted accounts and projects stay in
  backups until those copies expire, which the privacy page should say.

### Off-site copy (do this before launch)

The copy goes to a different provider from the videos on purpose: a Cloudflare R2 bucket (free up to 10 GB), with a
token that opens that bucket only. (Supabase's S3 keys open every bucket in a project, so a backups bucket beside the
videos would share the media key.)

1. Cloudflare → R2 → create a bucket `kivoedit-backups`.
2. R2 → Manage API tokens → Create: *Object Read & Write*, limited to `kivoedit-backups` only.
3. `nano /etc/kivoedit/backup.env`: uncomment the lines and fill in the key, secret and endpoint.
4. `bash deploy/backup.sh` → the last line says `copied to offsite:kivoedit-backups/db`; `bash deploy/restore.sh --list`
   shows it off-site.

## Restore a backup

**Rehearse** (before launch, then every few months; safe at any time):

```bash
bash deploy/restore.sh --list
bash deploy/restore.sh /var/backups/volt/volt-2026-12-07-0317.sql.gz.gpg
```

It restores into a scratch database, `volt_restore`, and prints row counts to compare with the live site. Drop it
afterwards with the command it prints.

**Replace the live database** (data written since that backup is lost):

```bash
bash deploy/restore.sh --into-live /var/backups/volt/volt-2026-12-07-0317.sql.gz.gpg
```

It asks you to type RESTORE, stops web and worker, saves a dump of the current database first, restores and starts
them again. Then check `/api/health` and sign in.

**On a new server** (the old one is gone): run `bash deploy/setup-server.sh`, put the saved passphrase in
`/etc/kivoedit/backup.pass` (`chmod 600`), fill `/etc/kivoedit/backup.env`, create `.env.production` and run
`bash deploy/deploy.sh`. Then:

```bash
bash deploy/restore.sh --list
bash deploy/restore.sh --fetch volt-2026-12-07-0317.sql.gz.gpg --into-live
```

## Deleting data

- **A project** (the trash button): its rows go at once, then its stored files and the worker's folder and cached
  analyses of its clips. If storage or the worker can't be reached, the worker retries every 30 seconds and alerts
  after 3 failures.
- **An account** (Billing → Delete account, confirmed by typing the email): any paid plan is cancelled in Whop at once
  (refunds stay a decision made in Whop), then every row is deleted, all of the user's stored files (`u/<id>/`) and the
  worker's files. If Whop can't be reached, nothing is deleted and the user is asked to try again, so nobody keeps
  paying for a deleted account.

## Sign-in protection

- **Invite-only sign-up** (`SIGNUP_ALLOWLIST`): comma-separated addresses that may create an account, and
  `@example.com` entries for whole domains. While it is set, anyone else is told "KivoEdit is invite-only for now."
  before a sign-in email goes out, and Google sign-in can't create their account either (checked when the account
  would be created). People who already have an account always sign in. It fails closed: empty in production, nobody
  can sign up and the web server refuses to start, unless `SIGNUP_OPEN=true` opens sign-up to anyone on purpose.
- **Founder access** (`FOUNDER_EMAILS`): these accounts get the Pro plan's limits with no subscription while checkout
  is off (no Whop keys), and Plan & billing shows "Founder access (Pro)". Once checkout is on, founders get the plan
  they pay for. List founders in `SIGNUP_ALLOWLIST` too, so they can create their accounts.
- Sign-in emails per address: 3 per 15 minutes and 10 a day, counted in Postgres (Gmail dots and `+tags` count as one address).
- The Resend quota is counted (`RESEND_DAILY_QUOTA` 100, `RESEND_MONTHLY_QUOTA` 3000: the free plan) and alerts at
  70, 90 and 100%. Raise both when you upgrade Resend.
- **Turnstile** (bot check on the sign-in form): Cloudflare → Turnstile → Add widget, domain `kivoedit.com`, mode
  Managed; set `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`, then deploy. Off while either is unset. If Cloudflare
  can't be reached, sign-in is allowed and an alert fires.
- Magic-link tokens are stored hashed, and expire after 10 minutes.

## Settings

All optional; the defaults suit the 2 vCPU server.

| Setting | Default | What it does |
|---|---|---|
| `ALERT_EMAIL` | first `ADMIN_EMAILS` / `FOUNDER_EMAILS` | Who gets alert emails |
| `ALERT_EMAILS_PER_DAY` | 10 | Most alert emails a day (app and server scripts each) |
| `READY_EMAILS_PER_DAY` | 20 | Most "your video is ready" emails a day, all people together |
| `ALERT_WEBHOOK_URL` | (none) | Discord or Slack webhook for alerts |
| `ALERT_THROTTLE_MIN` | 15 | Minutes between repeats of the same alert from the app |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | (none) | Bot check on sign-in; off while either is unset |
| `RESEND_DAILY_QUOTA`, `RESEND_MONTHLY_QUOTA` | 100, 3000 | Your Resend plan's limits, for the quota alerts |
| `SIGNUP_ALLOWLIST` | required in production | Who may create an account; see [Sign-in protection](#sign-in-protection) |
| `SIGNUP_OPEN` | off | `true`: anyone can create an account (the public launch) |
| `FOUNDER_EMAILS` | (none) | Accounts with Pro's limits while checkout is off |
| `FREE_HAND_EDITS_PER_DAY` | (none: no limit) | A cap on the timeline edits a Free account can render per 24 hours (each is a full render) |
| `JOB_DEADLINE_MIN` | 60 | Longest an edit may run before it is stopped and refunded |
| `MIN_FREE_DISK_GB` | 15 (2 in development) | The worker takes no job with less free disk |
| `CACHE_MAX_AGE_DAYS` | `RAW_RETENTION_DAYS` + 1 | Age at which the worker's cache files are deleted |
| `RENDER_CACHE_GB` | 8 | Room for rendered shots and mattes kept between versions, all projects together |
| `KEEP_CLIPS_HOURS` | 2 | How long a project's downloaded clips stay on the worker after its last job |
| `DB_POOL_SIZE` | 10 | Postgres connections per process |
| `DB_STATEMENT_TIMEOUT_MS`, `DB_LOCK_TIMEOUT_MS`, `DB_IDLE_TX_TIMEOUT_MS` | 30000, 10000, 60000 | Postgres stops a query, a wait for a lock, or an idle transaction after this long |
| `VOLT_CPUS` | 2 (compose), else the machine's | CPUs the worker sizes its thread pools for: set it to the container's CPU limit, which Node can't see |
| `MATTE_THREADS` | `VOLT_CPUS` (compose: 2) | CPUs for the cut-out model, which runs in a thread of its own so it never holds up Chrome drawing the look (more than the CPUs halves its speed) |
| `MATTE_WORKERS` | 1 | Model threads sharing those CPUs, each with its own copy of the model (on 2 vCPUs one did as well as two; for a bigger server) |
| `CHROME_EXECUTABLE` | set in the Docker image | The Chromium that draws the looks and the motion graphics (`engine/html-layer.ts`) |
| `WORKERS` | 1 | Worker containers started by `deploy.sh`; keep 1 on 2 vCPU |
