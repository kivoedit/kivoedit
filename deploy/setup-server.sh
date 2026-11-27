#!/usr/bin/env bash
# One-time setup for a fresh Ubuntu 24.04 server (run as root):  bash deploy/setup-server.sh
set -euo pipefail

apt-get update && apt-get upgrade -y
apt-get install -y docker.io docker-compose-v2 git ufw fail2ban unattended-upgrades
systemctl enable --now docker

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

mkdir -p /opt/volt /var/backups/volt
echo "Server ready. Next: put the KivoEdit code in /opt/volt, create .env.production, run deploy/deploy.sh"
