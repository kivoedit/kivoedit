#!/usr/bin/env bash
# One-time setup for a fresh Ubuntu 24.04 server (run as root):  bash deploy/setup-server.sh
# Safe to run again: every step checks before it changes anything. The package upgrade can restart Docker (and with it
# the site and a running render), so on a live server run it when nothing is rendering.
set -euo pipefail
APP_DIR="$(cd "$(dirname "$0")/.." && pwd)"

apt-get update && apt-get upgrade -y
apt-get install -y git ufw fail2ban unattended-upgrades gnupg rclone curl
# Docker: keep one that is already installed. Hostinger's Docker template ships Docker's own docker-ce packages, which
# Ubuntu's docker.io would replace (apt removes the running engine and every container stops).
command -v docker >/dev/null || apt-get install -y docker.io docker-compose-v2
systemctl enable --now docker

# Docker logs rotate (the default json-file driver grows without limit until the disk is full).
# Applies to containers created after this; deploy/deploy.sh recreates them.
if [ ! -f /etc/docker/daemon.json ]; then
  cat > /etc/docker/daemon.json <<'JSON'
{
  "log-driver": "local",
  "log-opts": { "max-size": "20m", "max-file": "5" }
}
JSON
  systemctl restart docker
elif ! grep -q '"log-driver"' /etc/docker/daemon.json; then
  echo "WARNING: /etc/docker/daemon.json exists without a log-driver; add \"log-driver\": \"local\" to it by hand." >&2
fi

# Firewall: SSH + web only. Postgres is never exposed.
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

# 4 GB swap so big renders don't run out of memory.
if ! swapon --show | grep -q /swapfile; then
  fallocate -l 4G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile none swap sw 0 0' >> /etc/fstab
fi

# Automatic security updates.
dpkg-reconfigure -f noninteractive unattended-upgrades

mkdir -p /opt/kivoedit /var/backups/volt /var/lib/kivoedit
chmod 700 /var/backups/volt

# Backups: an encryption passphrase only root can read, and the off-site settings to fill in (docs/OPERATIONS.md).
install -d -m 700 /etc/kivoedit
if [ ! -s /etc/kivoedit/backup.pass ]; then
  (umask 077 && openssl rand -base64 48 > /etc/kivoedit/backup.pass)
  NEW_PASSPHRASE=1
fi
if [ ! -f /etc/kivoedit/backup.env ]; then
  (umask 077 && cat > /etc/kivoedit/backup.env <<'ENV'
# Off-site backup copies (deploy/backup.sh): a bucket at another provider than the videos (Supabase), with its own token.
# Cloudflare R2: create bucket "kivoedit-backups" and an Object Read & Write token for that bucket only.
# BACKUP_REMOTE=offsite:kivoedit-backups/db
# RCLONE_CONFIG_OFFSITE_TYPE=s3
# RCLONE_CONFIG_OFFSITE_PROVIDER=Cloudflare
# RCLONE_CONFIG_OFFSITE_ACCESS_KEY_ID=
# RCLONE_CONFIG_OFFSITE_SECRET_ACCESS_KEY=
# RCLONE_CONFIG_OFFSITE_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
# RCLONE_CONFIG_OFFSITE_NO_CHECK_BUCKET=true
# Days the off-site copies are kept (local copies: 14).
# BACKUP_REMOTE_KEEP_DAYS=30
ENV
  )
fi

# Nightly backup and the 5-minute checks (disk, backup age, unhealthy containers). Run through bash: a checkout without
# the scripts' executable bit (one made on Windows, for example) would otherwise fail every night with "Permission denied".
cat > /etc/cron.d/kivoedit <<CRON
SHELL=/bin/bash
PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
17 3 * * * root /bin/bash $APP_DIR/deploy/backup.sh >> /var/log/kivoedit-backup.log 2>&1
*/5 * * * * root /bin/bash $APP_DIR/deploy/monitor.sh >> /var/log/kivoedit-monitor.log 2>&1
CRON
chmod 644 /etc/cron.d/kivoedit
cat > /etc/logrotate.d/kivoedit <<'ROTATE'
/var/log/kivoedit-*.log {
  weekly
  rotate 8
  compress
  missingok
  notifempty
}
ROTATE

echo "Server ready. Next: put the KivoEdit code in $APP_DIR, create .env.production, run bash deploy/deploy.sh"
if [ "${NEW_PASSPHRASE:-0}" = 1 ]; then
  echo
  echo "IMPORTANT: backups are encrypted with the passphrase in /etc/kivoedit/backup.pass."
  echo "Copy it into your password manager now (cat /etc/kivoedit/backup.pass): without it no backup can be restored."
fi
echo "Off-site backups: fill in /etc/kivoedit/backup.env (docs/OPERATIONS.md)."
