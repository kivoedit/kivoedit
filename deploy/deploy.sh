#!/usr/bin/env bash
# Build and (re)start KivoEdit from the commit checked out in /opt/kivoedit:  sudo bash deploy/deploy.sh
#
# The server can't reach GitHub, so code arrives by push (docs/DEPLOY.md, "Updating"):
#   git push kivoedit-vps:/opt/kivoedit <commit>:refs/heads/next-deploy
#   ssh kivoedit-vps 'cd /opt/kivoedit && git merge --ff-only next-deploy'
#
# What it does:
#   1. builds volt-app:<commit> while the old version keeps serving;
#   2. backs up the database (the new web container applies migrations; a failed dump stops the deploy);
#   3. restarts web and waits until it's healthy, then the worker, which first finishes the edit it's running;
#   4. if the new version doesn't come up, alerts and switches back to the previous image on its own.
# The previous image is kept: sudo bash deploy/rollback.sh switches back in one command. Migrations only ever add
# (docs/DEPLOY.md), so an older image still runs on the newer database. Everything is logged to
# /var/log/kivoedit-deploy.log. One worker suits a 2 vCPU server (docs/DEPLOY.md, Capacity); WORKERS=N runs more.
set -euo pipefail
cd "$(dirname "$0")/.."
source deploy/common.sh

LOG=/var/log/kivoedit-deploy.log
touch "$LOG" 2>/dev/null && chmod 644 "$LOG" && exec > >(tee -a "$LOG") 2>&1

if [ ! -f .env.production ]; then
  echo "Missing .env.production — copy .env.production.example and fill it in." >&2
  exit 1
fi

# The commit being deployed. Root runs this in a checkout another user owns: say that's expected, or git refuses.
g() { git -c safe.directory="$PWD" "$@"; }
COMMIT="$(g rev-parse --short=12 HEAD 2>/dev/null || true)"
[ -n "$COMMIT" ] || { echo "Not a git checkout: can't name the image after its commit." >&2; exit 1; }
if [ -n "$(g status --porcelain --untracked-files=no 2>/dev/null)" ]; then
  echo "WARNING: $PWD has uncommitted changes. They're built into volt-app:$COMMIT but aren't part of that commit." >&2
fi
PREV="$(deployed_tag)"
# The first deploy with commit tags: keep the image running now as volt-app:pre-tags, so there's one to roll back to.
if [ -z "$PREV" ]; then
  running_image="$(docker inspect -f '{{.Image}}' "$($COMPOSE ps -q web 2>/dev/null | head -n 1)" 2>/dev/null || true)"
  if [ -n "$running_image" ]; then docker tag "$running_image" volt-app:pre-tags && PREV=pre-tags; fi
fi
export APP_TAG="$COMMIT"
# Sentry tags each error with the commit that was running (compose.prod.yml passes it on).
export SENTRY_RELEASE="${SENTRY_RELEASE:-$COMMIT}"

# WORKERS from the shell, else from .env.production, else 1.
WORKERS="${WORKERS:-$({ grep -E '^WORKERS=' .env.production || true; } | tail -n 1 | cut -d= -f2 | tr -dc '0-9')}"
WORKERS="${WORKERS:-1}"
if [ "$WORKERS" -gt 1 ]; then
  echo "WARNING: WORKERS=${WORKERS}. On 2 vCPUs a second worker only makes every render slower, and two workers can render the same job twice until the P1 multi-worker fix lands." >&2
fi

echo "$(date -Is) Deploying $COMMIT ($(g log -1 --format=%s 2>/dev/null || true)). Running now: ${PREV:-nothing}."
$COMPOSE build
# The web container applies database migrations when it starts: dump the database first, and stop if the dump fails.
# (Skipped on the very first deploy, before Postgres exists. SKIP_BACKUP=1 skips it on purpose.)
if [ "${SKIP_BACKUP:-0}" != 1 ] && [ -n "$($COMPOSE ps -q --status running postgres 2>/dev/null)" ]; then
  bash deploy/backup.sh pre-deploy
fi

if ! switch_containers "$WORKERS"; then
  if [ -n "$PREV" ] && [ "$PREV" != "$COMMIT" ] && docker image inspect "volt-app:$PREV" >/dev/null 2>&1; then
    alert "deploy-failed" "Deploy of $COMMIT failed (see /var/log/kivoedit-deploy.log). Switched back to $PREV."
    export APP_TAG="$PREV" SENTRY_RELEASE="$PREV"
    switch_containers "$WORKERS" || alert "rollback-failed" "Switching back to $PREV after the failed deploy of $COMMIT also failed: the site may be down."
    $COMPOSE ps
  else
    alert "deploy-failed" "Deploy of $COMMIT failed and there's no previous image to switch back to (see /var/log/kivoedit-deploy.log)."
  fi
  exit 1
fi
clear_alert deploy-failed
record_deploy "$COMMIT" "$PREV"
prune_images "$COMMIT" "$PREV"
$COMPOSE ps

DOMAIN="$(env_value DOMAIN)"
if [ -n "$DOMAIN" ] && curl -fsS -m 15 "https://$DOMAIN/api/health" >/dev/null 2>&1; then
  echo "https://$DOMAIN/api/health answers OK."
else
  echo "WARNING: https://${DOMAIN:-<DOMAIN>}/api/health didn't answer OK from here (DNS or Caddy?). The containers are up." >&2
fi
echo "$(date -Is) DEPLOYED $COMMIT. Roll back with: sudo bash deploy/rollback.sh   (to ${PREV:-nothing}). Logs: $COMPOSE logs -f web worker"
