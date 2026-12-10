#!/usr/bin/env bash
# Server checks every 5 minutes, from /etc/cron.d/kivoedit (installed by deploy/setup-server.sh). Alerts are emailed
# (deploy/common.sh, send_alert_email) and posted to ALERT_WEBHOOK_URL if set, each problem at most every 6 hours:
#   - disk: the root disk (Postgres, the worker's files, Docker, backups) over 80% used, urgent over 90%
#   - backups: no successful backup for 26 hours
#   - containers: a container marked unhealthy is restarted (Docker itself only marks it), or one that isn't running
set -uo pipefail
source "$(dirname "$0")/common.sh"

# Disk.
USED="$(df --output=pcent / | tail -n 1 | tr -dc '0-9')"
if [ "${USED:-0}" -ge 90 ]; then
  alert "disk-90" "Disk ${USED}% full: Postgres stops writing when it fills. Free space now (docs/OPERATIONS.md, Disk)."
elif [ "${USED:-0}" -ge 80 ]; then
  alert "disk-80" "Disk ${USED}% full (docs/OPERATIONS.md, Disk)."
else
  clear_alert disk-90
  clear_alert disk-80
fi

# Backups.
LAST="$(cat "$STATE_DIR/last-backup-ok" 2>/dev/null || echo 0)"
AGE_H=$(( ($(date +%s) - LAST) / 3600 ))
if [ "$AGE_H" -ge 26 ]; then
  [ "$LAST" = 0 ] && WHEN="ever" || WHEN="for ${AGE_H} hours"
  alert "backup-stale" "No successful database backup $WHEN. Check /var/log/kivoedit-backup.log."
else
  clear_alert backup-stale
fi

# Containers.
for svc in caddy web worker postgres; do
  id="$($COMPOSE ps -q "$svc" 2>/dev/null | head -n 1)"
  if [ -z "$id" ]; then
    alert "down-$svc" "The $svc container is not running."
    continue
  fi
  clear_alert "down-$svc"
  health="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$id" 2>/dev/null || echo unknown)"
  if [ "$health" = unhealthy ]; then
    alert "unhealthy-$svc" "The $svc container was unhealthy and has been restarted."
    docker restart "$id" >/dev/null
  fi
done
exit 0
