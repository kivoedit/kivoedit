#!/usr/bin/env bash
# Nightly Postgres backup (keeps 14 days). Cron:  0 3 * * * /opt/volt/deploy/backup.sh >> /var/log/volt-backup.log 2>&1
# Optional off-site copy: install rclone and configure a remote named "r2" (Cloudflare R2).
set -euo pipefail
cd "$(dirname "$0")/.."

DIR=/var/backups/volt
mkdir -p "$DIR"
FILE="$DIR/volt-$(date +%F-%H%M).sql.gz"
docker compose -f compose.prod.yml --env-file .env.production exec -T postgres pg_dump -U volt volt | gzip > "$FILE"
find "$DIR" -name 'volt-*.sql.gz' -mtime +14 -delete

if command -v rclone >/dev/null && rclone listremotes | grep -q '^r2:'; then
  rclone copy "$FILE" "r2:${BACKUP_BUCKET:-volt-backups}/db/"
fi
echo "$(date -Is) backup written: $FILE"
