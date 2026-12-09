#!/usr/bin/env bash
# Shared by backup.sh, restore.sh and monitor.sh (sourced, not run). Expects to be sourced from /opt/kivoedit/deploy.

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE="docker compose -f $APP_DIR/compose.prod.yml --env-file $APP_DIR/.env.production"
BACKUP_DIR="${BACKUP_DIR:-/var/backups/volt}"
STATE_DIR="${STATE_DIR:-/var/lib/kivoedit}"
# Root-only files written by setup-server.sh: the backup passphrase, and the off-site bucket settings.
PASSPHRASE_FILE="${BACKUP_PASSPHRASE_FILE:-/etc/kivoedit/backup.pass}"
BACKUP_ENV="${BACKUP_ENV:-/etc/kivoedit/backup.env}"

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

# Post to ALERT_WEBHOOK_URL (Slack or Discord) and log. A key is alerted at most once per ALERT_EVERY_MIN (default 180).
alert() {
  local key="$1" text="$2" url stamp now last
  echo "$(date -Is) [alert] $key: $text" >&2
  mkdir -p "$STATE_DIR/alerts"
  stamp="$STATE_DIR/alerts/$key"
  now="$(date +%s)"
  last="$(cat "$stamp" 2>/dev/null || echo 0)"
  if [ $((now - last)) -lt $(( ${ALERT_EVERY_MIN:-180} * 60 )) ]; then return 0; fi
  echo "$now" > "$stamp"
  url="$(env_value ALERT_WEBHOOK_URL)"
  [ -n "$url" ] || return 0
  local body
  body="$(printf 'KivoEdit server alert (%s) on %s: %s' "$key" "$(hostname)" "$text" | sed 's/\\/\\\\/g; s/"/\\"/g')"
  curl -fsS -m 10 -H 'Content-Type: application/json' -d "{\"text\":\"$body\",\"content\":\"$body\"}" "$url" >/dev/null || echo "$(date -Is) [alert] webhook failed" >&2
}

# A key that recovered: the next problem alerts at once.
clear_alert() { rm -f "$STATE_DIR/alerts/$1"; }
