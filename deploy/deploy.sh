#!/usr/bin/env bash
# Build and (re)start KivoEdit. Run on the server from /opt/volt:  bash deploy/deploy.sh
# Add more workers for more rendering capacity:  WORKERS=2 bash deploy/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f .env.production ]; then
  echo "Missing .env.production — copy .env.production.example and fill it in." >&2
  exit 1
fi

if git remote get-url origin >/dev/null 2>&1; then git pull --ff-only; fi

COMPOSE="docker compose -f compose.prod.yml --env-file .env.production"
$COMPOSE build
$COMPOSE up -d --remove-orphans --scale worker="${WORKERS:-1}"
docker image prune -f >/dev/null
$COMPOSE ps
echo "Deployed. Logs: $COMPOSE logs -f web worker"
