#!/usr/bin/env bash
# Shared by deploy.sh, rollback.sh, backup.sh, restore.sh and monitor.sh (sourced, not run), from /opt/kivoedit/deploy.

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE="docker compose -f $APP_DIR/compose.prod.yml --env-file $APP_DIR/.env.production"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/volt}"
STATE_DIR="${STATE_DIR:-/var/lib/kivoedit}"
# Root-only files written by setup-server.sh: the backup passphrase, and the off-site bucket settings.
PASSPHRASE_FILE="${BACKUP_PASSPHRASE_FILE:-/etc/kivoedit/backup.pass}"
BACKUP_ENV="${BACKUP_ENV:-/etc/kivoedit/backup.env}"

# The image the containers run: volt-app:<commit>, as recorded by the last deploy (compose.prod.yml reads APP_TAG).
# Before the first tagged deploy there's no record, and it's "latest".
deployed_tag() { cat "$STATE_DIR/deployed" 2>/dev/null || true; }
APP_TAG="${APP_TAG:-$(deployed_tag)}"
export APP_TAG="${APP_TAG:-latest}"

# One value from .env.production, without sourcing it (values like "KivoEdit <login@...>" aren't shell-safe).
env_value() {
  local line
  line="$(grep -E "^$1=" "$APP_DIR/.env.production" 2>/dev/null | tail -n 1 || true)"
  line="${line#*=}"
  line="${line%\"}"; line="${line#\"}"
  line="${line%\'}"; line="${line#\'}"
  printf '%s' "$line"
}

# Off-site settings (BACKUP_REMOTE and the rclone remote), from a file only root can read.
load_backup_env() {
  if [ -f "$BACKUP_ENV" ]; then
    set -a
    # shellcheck disable=SC1090
    . "$BACKUP_ENV"
    set +a
  fi
}

# An alert: logged, emailed (send_alert_email) and posted to ALERT_WEBHOOK_URL (Slack or Discord) when that's set.
# Each key goes out at most once per ALERT_EVERY_MIN minutes (default 360, 6 hours) while the problem lasts.
alert() {
  local key="$1" text="$2" url stamp now last
  echo "$(date -Is) [alert] $key: $text" >&2
  mkdir -p "$STATE_DIR/alerts"
  stamp="$STATE_DIR/alerts/$key"
  now="$(date +%s)"
  last="$(cat "$stamp" 2>/dev/null || echo 0)"
  if [ $((now - last)) -lt $(( ${ALERT_EVERY_MIN:-360} * 60 )) ]; then return 0; fi
  echo "$now" > "$stamp"
  send_alert_email "$key" "$text"
  url="$(env_value ALERT_WEBHOOK_URL)"
  [ -n "$url" ] || return 0
  local body
  body="$(printf 'KivoEdit server alert (%s) on %s: %s' "$key" "$(hostname)" "$text" | sed 's/\\/\\\\/g; s/"/\\"/g')"
  curl -fsS -m 10 -H 'Content-Type: application/json' -d "{\"text\":\"$body\",\"content\":\"$body\"}" "$url" >/dev/null || echo "$(date -Is) [alert] webhook failed" >&2
}

# A key that recovered: the next problem alerts at once.
clear_alert() { rm -f "$STATE_DIR/alerts/$1"; }

# Email an alert through Resend (the account that sends the sign-in links) to ALERT_EMAIL, else the first address in
# ADMIN_EMAILS or FOUNDER_EMAILS. At most ALERT_EMAILS_PER_DAY (default 10) a day from the server's scripts, so alerts
# can't use up the sign-in links' daily quota. The key and the address never appear on a command line.
send_alert_email() {
  local key="$1" text="$2" api to from day count tmp
  api="$(env_value RESEND_API_KEY)"
  to="$(env_value ALERT_EMAIL)"
  [ -n "$to" ] || to="$(env_value ADMIN_EMAILS)"
  [ -n "$to" ] || to="$(env_value FOUNDER_EMAILS)"
  to="$(printf '%s' "$to" | cut -d, -f1 | tr -d '[:space:]')"
  [ -n "$api" ] && [ -n "$to" ] || return 0
  command -v python3 >/dev/null || { echo "$(date -Is) [alert] no python3: email skipped" >&2; return 0; }
  from="$(env_value EMAIL_FROM)"
  # "KivoEdit <login@kivoedit.com>" -> "KivoEdit alerts <alerts@kivoedit.com>" (any address on the verified domain works).
  case "$from" in *@*) from="KivoEdit alerts <alerts@$(printf '%s' "$from" | sed 's/.*@//; s/>.*//')>" ;; *) return 0 ;; esac
  day="$STATE_DIR/alerts/.emails-$(date -u +%F)"
  count="$(cat "$day" 2>/dev/null || echo 0)"
  if [ "$count" -ge "${ALERT_EMAILS_PER_DAY:-10}" ]; then echo "$(date -Is) [alert] daily email cap reached: email skipped" >&2; return 0; fi
  echo $((count + 1)) > "$day"
  find "$STATE_DIR/alerts" -maxdepth 1 -name '.emails-*' -mtime +7 -delete 2>/dev/null || true
  tmp="$(mktemp)"
  chmod 600 "$tmp"
  A_FROM="$from" A_TO="$to" A_KEY="$key" A_TEXT="$text" A_HOST="$(hostname)" python3 -c '
import json, os
e = os.environ
text = e["A_TEXT"] + "\n\nServer: " + e["A_HOST"] + "\nProblem: " + e["A_KEY"] + "\n\nThe server sends this at most once every 6 hours while the problem lasts. Logs: /var/log/kivoedit-*.log"
print(json.dumps({"from": e["A_FROM"], "to": [e["A_TO"]], "subject": "KivoEdit server alert: " + e["A_KEY"], "text": text}))
' > "$tmp"
  printf 'header = "Authorization: Bearer %s"\n' "$api" \
    | curl -fsS -m 15 -K - -H 'Content-Type: application/json' --data-binary "@$tmp" https://api.resend.com/emails >/dev/null \
    || echo "$(date -Is) [alert] email failed" >&2
  rm -f "$tmp"
}

# ---- deploys (deploy.sh, rollback.sh) ----

# Wait until the web container is healthy (its healthcheck calls /api/health). Fails if it turns unhealthy, stops,
# or isn't healthy after $1 seconds (default 300).
wait_web_healthy() {
  local limit="${1:-300}" waited=0 id status
  while [ "$waited" -lt "$limit" ]; do
    id="$($COMPOSE ps -q web 2>/dev/null | head -n 1)"
    status="$( [ -n "$id" ] && docker inspect -f '{{.State.Status}}/{{if .State.Health}}{{.State.Health.Status}}{{end}}' "$id" 2>/dev/null || echo missing)"
    case "$status" in
      running/healthy) return 0 ;;
      running/unhealthy|exited/*|dead/*|missing) [ "$waited" -ge 20 ] && { echo "web is $status" >&2; return 1; } ;;
    esac
    sleep 5
    waited=$((waited + 5))
  done
  echo "web wasn't healthy after ${limit}s (last: $status)" >&2
  return 1
}

# The worker is up (not restarting in a loop) 60 s after it started.
worker_settled() {
  local id status
  sleep 60
  id="$($COMPOSE ps -q worker 2>/dev/null | head -n 1)"
  [ -n "$id" ] || { echo "no worker container" >&2; return 1; }
  status="$(docker inspect -f '{{.State.Status}} {{.RestartCount}}' "$id" 2>/dev/null || echo missing)"
  case "$status" in "running 0") return 0 ;; esac
  echo "worker: $status" >&2
  return 1
}

# Switch the running containers to volt-app:$APP_TAG: web first (it applies migrations, and the site is back once it's
# healthy), then the worker, which finishes the edit it's running before it stops (compose.prod.yml).
switch_containers() {
  local workers="$1"
  $COMPOSE up -d --no-deps web || return 1
  wait_web_healthy 300 || return 1
  if [ -n "$($COMPOSE ps -q --status running worker 2>/dev/null)" ]; then
    local running
    running="$($COMPOSE exec -T postgres psql -U volt -d volt -tAc "select count(*) from jobs where status = 'running'" 2>/dev/null | tr -dc '0-9' || true)"
    [ "${running:-0}" -gt 0 ] && echo "An edit is running: the old worker finishes it before it restarts (up to 30 minutes)."
  fi
  $COMPOSE up -d --no-deps --scale worker="$workers" worker || return 1
  worker_settled || return 1
  # Caddy and Postgres change only when their own settings do; this is a no-op otherwise.
  $COMPOSE up -d --remove-orphans --scale worker="$workers" || return 1
  $COMPOSE exec -T caddy caddy reload --config /etc/caddy/Caddyfile >/dev/null 2>&1 || echo "Caddy didn't reload its config (it keeps the old one)." >&2
}

# Record what's running now; the one before becomes the rollback target. volt-app:latest follows the running image.
record_deploy() {
  local tag="$1" prev="$2"
  mkdir -p "$STATE_DIR"
  [ -n "$prev" ] && [ "$prev" != "$tag" ] && printf '%s\n' "$prev" > "$STATE_DIR/deployed.prev"
  printf '%s\n' "$tag" > "$STATE_DIR/deployed"
  docker tag "volt-app:$tag" volt-app:latest
}

# Keep the running image, the rollback target and the two newest others; drop older images and old build cache.
prune_images() {
  local keep="$1" prev="$2" extra=0 tag
  while read -r tag; do
    case "$tag" in latest|"<none>"|"$keep"|"$prev") continue ;; esac
    extra=$((extra + 1))
    [ "$extra" -le 2 ] && continue
    docker rmi "volt-app:$tag" >/dev/null 2>&1 || true
  done < <(docker images volt-app --format '{{.Tag}}')
  docker image prune -f >/dev/null 2>&1 || true
  docker builder prune -f --filter until=168h >/dev/null 2>&1 || true
}
