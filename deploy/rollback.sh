#!/usr/bin/env bash
# Switch KivoEdit back to the image that ran before the last deploy:  sudo bash deploy/rollback.sh [<commit>]
#
# Only the containers change. The database keeps whatever the newer version added (migrations only add, so the older
# code still runs on it), and the checkout in /opt/kivoedit stays where it is: fix forward, then deploy again.
# With a <commit>, switches to that kept image instead (docker images volt-app lists them).
set -euo pipefail
cd "$(dirname "$0")/.."
source deploy/common.sh

LOG=/var/log/kivoedit-deploy.log
touch "$LOG" 2>/dev/null && chmod 644 "$LOG" && exec > >(tee -a "$LOG") 2>&1

CURRENT="$(deployed_tag)"
TARGET="${1:-$(cat "$STATE_DIR/deployed.prev" 2>/dev/null || true)}"
if [ -z "$TARGET" ]; then
  echo "No earlier deploy is recorded. Kept images:" >&2
  docker images volt-app >&2
  exit 1
fi
if ! docker image inspect "volt-app:$TARGET" >/dev/null 2>&1; then
  echo "The image volt-app:$TARGET is gone. Kept images:" >&2
  docker images volt-app >&2
  exit 1
fi

WORKERS="${WORKERS:-$({ grep -E '^WORKERS=' .env.production || true; } | tail -n 1 | cut -d= -f2 | tr -dc '0-9')}"
WORKERS="${WORKERS:-1}"
echo "$(date -Is) Rolling back from ${CURRENT:-latest} to $TARGET."
export APP_TAG="$TARGET" SENTRY_RELEASE="$TARGET"
if ! switch_containers "$WORKERS"; then
  alert "rollback-failed" "Rolling back to $TARGET failed (see /var/log/kivoedit-deploy.log): the site may be down."
  exit 1
fi
record_deploy "$TARGET" "$CURRENT"
$COMPOSE ps
echo "$(date -Is) ROLLED BACK to $TARGET. Running $CURRENT again: sudo bash deploy/rollback.sh $CURRENT"
