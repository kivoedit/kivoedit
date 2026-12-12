#!/usr/bin/env bash
# Auto-deploy: the server deploys main from GitHub when it moves. kivoedit-autodeploy.timer runs this every minute, as
# root (turned on once with: sudo bash deploy/setup-autodeploy.sh).
#
#   1. asks GitHub which commit main is on, with the server's read-only deploy key (it can read the repo, nothing else);
#   2. when that isn't the commit running, fetches it into this checkout and moves to it (fast-forward only);
#   3. runs deploy/deploy.sh, which builds it while the old version serves, backs up the database, switches over, and
#      switches back on its own if the new version doesn't come up.
#
# So whoever can push to main on GitHub can run code on this server: that's what auto-deploy means. A commit whose
# deploy failed isn't tried again; the next push is. Local edits to tracked files here, or a main that was rewritten (not
# a fast-forward), stop it and alert: deploy those by hand (docs/DEPLOY.md, "Updating").
#
# What it decided: /var/log/kivoedit-autodeploy.log. The deploys: /var/log/kivoedit-deploy.log (and journalctl -u
# kivoedit-autodeploy). Pause: sudo systemctl stop kivoedit-autodeploy.timer. Off: sudo systemctl disable --now
# kivoedit-autodeploy.timer
#
# All of it runs inside main(): bash reads the whole function first, so a deploy that changes this file can't change the
# copy that's running.
main() {
  set -euo pipefail
  cd "$(dirname "$0")/.."
  # shellcheck source=deploy/common.sh
  source deploy/common.sh

  local conf=/etc/kivoedit/autodeploy.env logfile=/var/log/kivoedit-autodeploy.log
  [ -f "$conf" ] || { echo "No $conf: turn auto-deploy on with sudo bash deploy/setup-autodeploy.sh" >&2; return 1; }
  # AUTODEPLOY_REPO, AUTODEPLOY_BRANCH, AUTODEPLOY_KEY and AUTODEPLOY_KNOWN_HOSTS, written by setup-autodeploy.sh.
  # shellcheck disable=SC1090
  . "$conf"
  local branch="${AUTODEPLOY_BRANCH:-main}"

  log() { echo "$(date -Is) $*" >> "$logfile"; }
  # A problem that lasts (GitHub unreachable, the key not added yet) is logged once an hour, not every minute.
  note_hourly() {
    local stamp="$STATE_DIR/autodeploy.$1" now last
    now="$(date +%s)"
    last="$(cat "$stamp" 2>/dev/null || echo 0)"
    [ $((now - last)) -ge 3600 ] || return 0
    mkdir -p "$STATE_DIR"
    echo "$now" > "$stamp"
    log "$2"
  }
  # A commit it won't deploy without a person: remembered (not retried), logged and alerted.
  refuse() {
    mkdir -p "$STATE_DIR"
    printf '%s\n' "$1" > "$STATE_DIR/autodeploy.failed"
    log "$2"
    alert autodeploy-blocked "$2"
  }

  # Git runs as the checkout's owner, so its files stay theirs, with the deploy key and GitHub's pinned host key.
  # (HOME too: git stops when it can't read root's config.)
  local owner owner_home ssh_cmd
  owner="$(stat -c %U "$APP_DIR")"
  owner_home="$(getent passwd "$owner" | cut -d: -f6)"
  ssh_cmd="ssh -i $AUTODEPLOY_KEY -o IdentitiesOnly=yes -o BatchMode=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$AUTODEPLOY_KNOWN_HOSTS -o HostKeyAlgorithms=ssh-ed25519 -o ConnectTimeout=20"
  as_owner() { runuser -u "$owner" -- env "HOME=$owner_home" "GIT_SSH_COMMAND=$ssh_cmd" git -C "$APP_DIR" "$@"; }

  # One at a time, and never during a deploy, rollback or restore someone started by hand.
  exec 9>/run/lock/kivoedit-autodeploy.lock
  flock -n 9 || return 0
  if pgrep -f 'deploy/(deploy|rollback|restore)\.sh' >/dev/null; then return 0; fi

  local answer remote running
  if ! answer="$(as_owner ls-remote "$AUTODEPLOY_REPO" "refs/heads/$branch" 2>&1)"; then
    note_hourly unreachable "Couldn't ask GitHub for $branch: $(printf '%s' "$answer" | tail -n 1)"
    return 0
  fi
  remote="$(printf '%s' "$answer" | cut -f1)"
  if ! [[ "$remote" =~ ^[0-9a-f]{40}$ ]]; then
    note_hourly unreachable "GitHub has no $branch branch at $AUTODEPLOY_REPO."
    return 0
  fi
  rm -f "$STATE_DIR/autodeploy.unreachable"

  running="$(deployed_tag)"
  if [ -n "$running" ] && [[ "$remote" == "$running"* ]]; then return 0; fi
  if [ "$(cat "$STATE_DIR/autodeploy.failed" 2>/dev/null || true)" = "$remote" ]; then return 0; fi

  log "$branch is at ${remote:0:12} on GitHub and ${running:-nothing} is running: deploying it."
  if [ -n "$(as_owner status --porcelain --untracked-files=no)" ]; then
    refuse "$remote" "$APP_DIR has local changes to tracked files, so ${remote:0:12} wasn't deployed: commit or undo them, then deploy by hand."
    return 1
  fi
  if ! as_owner fetch -q --no-tags "$AUTODEPLOY_REPO" "+refs/heads/$branch:refs/heads/next-deploy"; then
    log "The fetch failed: it tries again in a minute."
    return 1
  fi
  # main may have moved on since it asked: deploy what arrived.
  remote="$(as_owner rev-parse refs/heads/next-deploy)"
  if ! as_owner merge-base --is-ancestor HEAD refs/heads/next-deploy; then
    refuse "$remote" "$branch (${remote:0:12}) doesn't follow on from the commit checked out here ($(as_owner rev-parse --short=12 HEAD)): it was rewritten. Deploy it by hand."
    return 1
  fi
  as_owner merge -q --ff-only refs/heads/next-deploy

  if /bin/bash deploy/deploy.sh; then
    rm -f "$STATE_DIR/autodeploy.failed"
    clear_alert autodeploy-blocked
    log "Deployed ${remote:0:12}."
  else
    mkdir -p "$STATE_DIR"
    printf '%s\n' "$remote" > "$STATE_DIR/autodeploy.failed"
    log "The deploy of ${remote:0:12} failed: deploy.sh alerted and kept or restored the version before. The next push to $branch is tried, not this commit again."
    return 1
  fi
}
main "$@"; exit $?
