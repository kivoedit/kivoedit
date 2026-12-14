#!/usr/bin/env bash
# Turn on auto-deploy (deploy/autodeploy.sh), once:  sudo bash deploy/setup-autodeploy.sh [owner/repo]
#
#   1. makes a read-only deploy key for GitHub, as the checkout's owner, unless there's one. Its public half goes in the
#      repo's Settings → Deploy keys with write access off: it lets this server read the repo, nothing more, and the
#      private half never leaves the server;
#   2. pins GitHub's SSH host key (checked against the fingerprint GitHub publishes) beside the deploy key, and finds
#      the way out: port 22, else ssh.github.com on port 443;
#   3. writes /etc/kivoedit/autodeploy.env and starts kivoedit-autodeploy.timer, which checks main every minute.
#
# Safe to run again: it keeps the key. Off: sudo systemctl disable --now kivoedit-autodeploy.timer
set -euo pipefail
cd "$(dirname "$0")/.."
APP_DIR="$PWD"
REPO="${1:-kivoedit/kivoedit}"
[ "$(id -u)" = 0 ] || { echo "Run it with sudo: sudo bash deploy/setup-autodeploy.sh" >&2; exit 1; }
[[ "$REPO" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]] || { echo "The repo is owner/name, like kivoedit/kivoedit." >&2; exit 1; }
command -v systemctl >/dev/null || { echo "Auto-deploy needs systemd." >&2; exit 1; }

OWNER="$(stat -c %U "$APP_DIR")"
OWNER_HOME="$(getent passwd "$OWNER" | cut -d: -f6)"
KEY="$OWNER_HOME/.ssh/kivoedit_github_readonly"
# GitHub's pinned host key sits beside the deploy key, where the checkout's owner (who runs ssh) can read it:
# /etc/kivoedit is root-only (it holds the backup passphrase), so a file there reads as "no host key known".
KNOWN="$OWNER_HOME/.ssh/kivoedit_github_known_hosts"
# GitHub's Ed25519 host key, and the fingerprint GitHub publishes for it (docs.github.com, "GitHub's SSH key fingerprints").
GITHUB_KEY="ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl"
GITHUB_FP="SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU"

mkdir -p /etc/kivoedit
[ -d "$OWNER_HOME/.ssh" ] || install -d -m 700 -o "$OWNER" -g "$(id -gn "$OWNER")" "$OWNER_HOME/.ssh"
printf 'github.com %s\n[ssh.github.com]:443 %s\n' "$GITHUB_KEY" "$GITHUB_KEY" > "$KNOWN"
chown "$OWNER:$(id -gn "$OWNER")" "$KNOWN"
chmod 644 "$KNOWN"
if [ "$(ssh-keygen -lf "$KNOWN" | awk 'NR == 1 { print $2 }')" != "$GITHUB_FP" ]; then
  echo "The pinned GitHub key doesn't match GitHub's published fingerprint: stopping." >&2
  exit 1
fi

if [ ! -f "$KEY" ]; then
  runuser -u "$OWNER" -- ssh-keygen -q -t ed25519 -N "" -C "kivoedit-server-readonly" -f "$KEY"
fi

# GitHub answers "Permission denied" (the key isn't on GitHub yet) or "successfully authenticated": either way, this
# server reaches it.
github_says() {
  runuser -u "$OWNER" -- ssh -i "$KEY" -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes \
    -o UserKnownHostsFile="$KNOWN" -o HostKeyAlgorithms=ssh-ed25519 -o ConnectTimeout=15 -T "$@" 2>&1 || true
}
reached() { printf '%s' "$1" | grep -qE 'successfully authenticated|Permission denied'; }
ANSWER="$(github_says -p 22 git@github.com)"
if reached "$ANSWER"; then
  URL="git@github.com:$REPO.git"
else
  ANSWER="$(github_says -p 443 git@ssh.github.com)"
  reached "$ANSWER" || { echo "This server can't reach GitHub over SSH (port 22 or 443): $ANSWER" >&2; exit 1; }
  URL="ssh://git@ssh.github.com:443/$REPO.git"
fi

cat > /etc/kivoedit/autodeploy.env <<EOF
# Read by deploy/autodeploy.sh; written by deploy/setup-autodeploy.sh.
AUTODEPLOY_REPO=$URL
AUTODEPLOY_BRANCH=main
AUTODEPLOY_KEY=$KEY
AUTODEPLOY_KNOWN_HOSTS=$KNOWN
EOF
chmod 644 /etc/kivoedit/autodeploy.env
sed "s#/opt/kivoedit#$APP_DIR#g" deploy/kivoedit-autodeploy.service > /etc/systemd/system/kivoedit-autodeploy.service
install -m 644 deploy/kivoedit-autodeploy.timer /etc/systemd/system/kivoedit-autodeploy.timer
touch /var/log/kivoedit-autodeploy.log
chmod 644 /var/log/kivoedit-autodeploy.log
systemctl daemon-reload
systemctl enable --now kivoedit-autodeploy.timer >/dev/null

echo
echo "Auto-deploy is on: this server checks main on GitHub every minute and deploys a new commit by itself."
echo "What it decides goes to /var/log/kivoedit-autodeploy.log. Pause it: sudo systemctl stop kivoedit-autodeploy.timer"
if printf '%s' "$ANSWER" | grep -q 'successfully authenticated'; then
  echo "GitHub already accepts this server's deploy key."
else
  echo
  echo "One step left, on GitHub: github.com/$REPO → Settings → Deploy keys → Add deploy key."
  echo "Title: kivoedit server (read-only). Leave \"Allow write access\" off. The key (public, safe to share):"
  echo
  cat "$KEY.pub"
fi
