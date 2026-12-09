#!/usr/bin/env bash
# Restore a backup made by deploy/backup.sh. The runbook is in docs/OPERATIONS.md ("Restore a backup").
#
#   deploy/restore.sh FILE                      restore into a scratch database, volt_restore, and print row counts.
#                                               Safe at any time: the live database is not touched (use it to rehearse).
#   deploy/restore.sh --into-live FILE          replace the live database: stops web and worker, saves a dump of the
#                                               current database first, restores, starts them again. Asks to confirm.
#   deploy/restore.sh --fetch NAME [...]        first download NAME (e.g. volt-2026-12-07-0317.sql.gz.gpg) from
#                                               BACKUP_REMOTE, for when this server's own copies are gone.
#   deploy/restore.sh --list                    list local and off-site backups.
#
# FILE is a .sql.gz.gpg (decrypted with /etc/kivoedit/backup.pass) or an older unencrypted .sql.gz.
set -euo pipefail
source "$(dirname "$0")/common.sh"
load_backup_env

LIVE=0 FETCH=0 YES=0
while [ $# -gt 0 ]; do
  case "$1" in
    --into-live) LIVE=1 ;;
    --fetch) FETCH=1 ;;
    --yes) YES=1 ;;
    --list)
      echo "On this server ($BACKUP_DIR):"; ls -lh "$BACKUP_DIR" 2>/dev/null | grep -E 'volt-.*\.sql\.gz' || echo "  (none)"
      if [ -n "${BACKUP_REMOTE:-}" ]; then echo "Off-site ($BACKUP_REMOTE):"; rclone lsl "$BACKUP_REMOTE" --include 'volt-*' || true; fi
      exit 0 ;;
    -h|--help) sed -n '2,14p' "$0"; exit 0 ;;
    *) FILE="$1" ;;
  esac
  shift
done
[ -n "${FILE:-}" ] || { sed -n '2,14p' "$0"; exit 1; }

if [ "$FETCH" = 1 ]; then
  [ -n "${BACKUP_REMOTE:-}" ] || { echo "BACKUP_REMOTE is not set in $BACKUP_ENV" >&2; exit 1; }
  mkdir -p "$BACKUP_DIR"
  rclone copyto "$BACKUP_REMOTE/$(basename "$FILE")" "$BACKUP_DIR/$(basename "$FILE")"
  FILE="$BACKUP_DIR/$(basename "$FILE")"
fi
[ -f "$FILE" ] || { echo "No such file: $FILE" >&2; exit 1; }

# The dump as plain SQL on stdout.
plain() {
  case "$FILE" in
    *.gpg) gpg --batch --quiet --pinentry-mode loopback --passphrase-file "$PASSPHRASE_FILE" -d "$FILE" | gunzip ;;
    *.gz) gunzip -c "$FILE" ;;
    *) echo "Unknown backup type: $FILE" >&2; exit 1 ;;
  esac
}
psql_as() { $COMPOSE exec -T postgres psql -U volt -v ON_ERROR_STOP=1 -q "$@"; }

echo "Checking $FILE ..."
plain | tail -n 20 | grep -F "PostgreSQL database dump complete" >/dev/null || { echo "This backup is incomplete or can't be decrypted." >&2; exit 1; }

if [ "$LIVE" = 0 ]; then
  psql_as -d postgres -c "drop database if exists volt_restore" -c "create database volt_restore"
  plain | psql_as -d volt_restore --single-transaction >/dev/null
  echo "Restored into the scratch database volt_restore. Row counts:"
  psql_as -d volt_restore -c "select 'users' as table, count(*) from \"user\" union all select 'projects', count(*) from projects union all select 'versions', count(*) from versions union all select 'subscriptions', count(*) from subscriptions union all select 'jobs', count(*) from jobs"
  echo "Compare with the live database, then drop the copy:  $COMPOSE exec postgres psql -U volt -d postgres -c 'drop database volt_restore'"
  exit 0
fi

echo "This REPLACES the live database with $FILE. Everything written since that backup is lost (a dump of the current database is saved first)."
if [ "$YES" != 1 ]; then
  read -r -p "Type RESTORE to continue: " answer
  [ "$answer" = RESTORE ] || { echo "Cancelled."; exit 1; }
fi
$COMPOSE stop web worker
bash "$APP_DIR/deploy/backup.sh" before-restore
psql_as -d postgres -c "drop database volt with (force)" -c "create database volt"
plain | psql_as -d volt --single-transaction >/dev/null
$COMPOSE start web worker
echo "Restored $FILE into the live database; web and worker are starting. Check: curl -s https://\$DOMAIN/api/health"
