#!/usr/bin/env bash
# Postgres backup: dump -> check -> encrypt -> keep 14 days on this server -> copy to the off-site bucket.
#
#   deploy/backup.sh               nightly, from /etc/cron.d/kivoedit (installed by deploy/setup-server.sh)
#   deploy/backup.sh pre-deploy    before migrations, from deploy/deploy.sh (a failed dump stops the deploy)
#
# Files: /var/backups/volt/volt-<date>-<time>[-<tag>].sql.gz.gpg, AES-256 with the passphrase in
# /etc/kivoedit/backup.pass (made by setup-server.sh; keep a copy in your password manager: without it no backup can be
# read). Off-site: set BACKUP_REMOTE and the rclone remote in /etc/kivoedit/backup.env (docs/OPERATIONS.md).
# Any failure is emailed as an alert (deploy/common.sh); deploy/monitor.sh alerts when no backup has succeeded for 26 hours.
set -euo pipefail
source "$(dirname "$0")/common.sh"
load_backup_env

TAG="${1:-nightly}"
STAMP="$(date +%F-%H%M)"
NAME="volt-$STAMP$([ "$TAG" = nightly ] || echo "-$TAG").sql.gz.gpg"
TMP_SQL="$BACKUP_DIR/.$NAME.sql.gz.tmp"
TMP_GPG="$BACKUP_DIR/.$NAME.tmp"

fail() {
  alert "backup-failed" "Backup ($TAG) failed: $1"
  rm -f "$TMP_SQL" "$TMP_GPG"
  exit 1
}
trap 'fail "unexpected error on line $LINENO"' ERR

[ -s "$PASSPHRASE_FILE" ] || fail "no passphrase at $PASSPHRASE_FILE (run deploy/setup-server.sh); refusing to write an unencrypted backup"
mkdir -p "$BACKUP_DIR" "$STATE_DIR"
chmod 700 "$BACKUP_DIR"
umask 077

# 1. Dump to a temporary file, never over a good backup.
$COMPOSE exec -T postgres pg_dump -U volt volt | gzip > "$TMP_SQL" || fail "pg_dump did not finish"
# 2. The file is a whole gzip stream, and pg_dump wrote its closing line (a dump cut short has no footer).
gzip -t "$TMP_SQL" || fail "the dump is not a valid gzip file"
zcat "$TMP_SQL" | tail -n 20 | grep -F "PostgreSQL database dump complete" >/dev/null || fail "the dump has no completion footer (cut short?)"
# 3. Encrypt, and prove the encrypted copy decrypts back to a valid dump before it replaces anything.
gpg --batch --yes --quiet --pinentry-mode loopback --passphrase-file "$PASSPHRASE_FILE" --symmetric --cipher-algo AES256 -o "$TMP_GPG" "$TMP_SQL" || fail "encryption failed"
gpg --batch --quiet --pinentry-mode loopback --passphrase-file "$PASSPHRASE_FILE" -d "$TMP_GPG" | gzip -t || fail "the encrypted file does not decrypt to a valid dump"
rm -f "$TMP_SQL"
mv "$TMP_GPG" "$BACKUP_DIR/$NAME"
SIZE="$(du -h "$BACKUP_DIR/$NAME" | cut -f1)"

# 4. Local copies: 14 days (unencrypted dumps from before encryption existed go too).
find "$BACKUP_DIR" -maxdepth 1 \( -name 'volt-*.sql.gz.gpg' -o -name 'volt-*.sql.gz' \) -mtime +14 -delete

# 5. Off-site: a separate bucket, so losing this server (or its disk) loses nothing older than a day.
if [ -n "${BACKUP_REMOTE:-}" ]; then
  command -v rclone >/dev/null || fail "rclone is not installed (run deploy/setup-server.sh)"
  rclone copyto "$BACKUP_DIR/$NAME" "$BACKUP_REMOTE/$NAME" --retries 3 --low-level-retries 10 || fail "the off-site copy to $BACKUP_REMOTE failed"
  rclone delete "$BACKUP_REMOTE" --min-age "${BACKUP_REMOTE_KEEP_DAYS:-30}d" --include 'volt-*.sql.gz.gpg' || alert "backup-prune" "Old off-site backups could not be pruned"
  OFFSITE="copied to $BACKUP_REMOTE"
else
  alert "backup-no-offsite" "Backups are only on this server: set BACKUP_REMOTE in $BACKUP_ENV (docs/OPERATIONS.md)"
  OFFSITE="NOT copied off-site (BACKUP_REMOTE unset)"
fi

trap - ERR
date +%s > "$STATE_DIR/last-backup-ok"
clear_alert backup-failed
echo "$(date -Is) backup written: $BACKUP_DIR/$NAME ($SIZE), $OFFSITE"
