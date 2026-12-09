#!/usr/bin/env bash
# Build and (re)start KivoEdit. Run on the server from /opt/kivoedit:  bash deploy/deploy.sh
# One worker is right for a 2 vCPU server (docs/DEPLOY.md, Capacity). WORKERS=N runs more, for bigger servers only.
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f .env.production ]; then
  echo "Missing .env.production — copy .env.production.example and fill it in." >&2
  exit 1
fi

if git remote get-url origin >/dev/null 2>&1; then git pull --ff-only; fi
# Sentry tags each error with the commit that was running (compose.prod.yml passes it on; empty outside a git checkout).
SENTRY_RELEASE="${SENTRY_RELEASE:-$(git rev-parse --short HEAD 2>/dev/null || true)}"
export SENTRY_RELEASE

COMPOSE="docker compose -f compose.prod.yml --env-file .env.production"
# WORKERS from the shell, else from .env.production, else 1.
WORKERS="${WORKERS:-$({ grep -E '^WORKERS=' .env.production || true; } | tail -n 1 | cut -d= -f2 | tr -dc '0-9')}"
WORKERS="${WORKERS:-1}"
if [ "$WORKERS" -gt 1 ]; then
  echo "WARNING: WORKERS=${WORKERS}. On 2 vCPUs a second worker only makes every render slower, and two workers can render the same job twice until the P1 multi-worker fix lands." >&2
fi
$COMPOSE build
# The web container applies database migrations when it starts: dump the database first, and stop if the dump fails.
# (Skipped on the very first deploy, before Postgres exists. SKIP_BACKUP=1 skips it on purpose.)
if [ "${SKIP_BACKUP:-0}" != 1 ] && [ -n "$($COMPOSE ps -q --status running postgres 2>/dev/null)" ]; then
  bash deploy/backup.sh pre-deploy
fi
$COMPOSE up -d --remove-orphans --scale worker="$WORKERS"
docker image prune -f >/dev/null
$COMPOSE ps
echo "Deployed. Logs: $COMPOSE logs -f web worker"
