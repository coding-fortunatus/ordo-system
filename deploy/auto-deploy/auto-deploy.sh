#!/bin/bash
# Keeps a test server on the newest commit of main. A systemd timer runs it
# every 5 minutes; deploy/README.md has the setup.
#
#   auto-deploy.sh           deploy if there's something new
#   auto-deploy.sh --check   only say what it would do
#   auto-deploy.sh --retry   try a commit again after its deploy failed
#
# The server only ever reads from GitHub, so it needs no key and no open port.
# It never rolls back by itself: the new migrations may already have run.
#
# Settings, in deploy/.env:
#   COMPOSE_FILE         the Compose files, such as compose.prod.yml:compose.duckdns.yml
#   AUTO_DEPLOY_EMAIL    who hears about failures (default: ACME_EMAIL)
#   AUTO_DEPLOY_BRANCH   default: main

set -uo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
STATE=${AUTO_DEPLOY_STATE:-$HOME/.ordo-deploy}
REPO=coding-fortunatus/ordo-system
IMAGES=ghcr.io/coding-fortunatus
SELF=deploy/auto-deploy/auto-deploy.sh

log() { echo "$*"; }
setting() { sed -n "s/^$1=//p" "$ROOT/deploy/.env" | tail -1; }
# Runs in deploy/, where Compose finds .env and with it COMPOSE_FILE.
dc() { (cd "$ROOT/deploy" && docker compose "$@"); }

# One email per commit and reason, however often the timer comes by.
notify() {
  local key="$SHA $1"
  grep -qxF "$key" "$STATE/notified" 2>/dev/null && return
  python3 "$ROOT/deploy/auto-deploy/notify.py" "$ROOT/deploy/.env.prod" \
    "$(setting AUTO_DEPLOY_EMAIL | grep . || setting ACME_EMAIL)" \
    "Ordo deploy problem on $(setting PLATFORM_BASE_DOMAIN)" \
    "$1

Commit: https://github.com/$REPO/commit/$SHA
On the server, see: journalctl -u ordo-deploy -n 100" && echo "$key" >> "$STATE/notified"
}

# Before anything has changed: say so, and let the next run try again.
stop() { log "$1"; notify "$1 The server still runs the previous version."; exit 1; }

# After the new version started: don't touch it again until --retry or a new commit.
broken() {
  log "$1"
  echo "$SHA" > "$STATE/failed"
  notify "$1 It needs someone to look at it."
  exit 1
}

set_image() { sed -i "s#^$1=.*#$1=$2#" "$ROOT/deploy/.env"; grep -q "^$1=" "$ROOT/deploy/.env" || echo "$1=$2" >> "$ROOT/deploy/.env"; }

# Every service up and healthy, twice in a row, so a crash loop isn't missed.
wait_until_healthy() {
  local good=0 problems=""
  for _ in $(seq 24); do
    if problems=$(dc ps -a --format json | python3 "$ROOT/deploy/auto-deploy/health.py"); then
      good=$((good + 1))
      [ "$good" -ge 2 ] && return 0
    else
      good=0
    fi
    sleep 10
  done
  log "Not healthy: $problems"
  return 1
}

main() {
  local mode=${1:-} branch deployed tag url
  mkdir -p "$STATE"
  exec 9> "$STATE/lock"
  flock -n 9 || { log "Another deploy is running."; exit 0; }

  cd "$ROOT" || exit 1
  branch=${AUTO_DEPLOY_BRANCH:-$(setting AUTO_DEPLOY_BRANCH)}
  branch=${branch:-main}
  git fetch -q origin "+refs/heads/$branch:refs/remotes/origin/$branch" || { log "GitHub can't be reached."; exit 0; }
  SHA=$(git rev-parse "origin/$branch")
  deployed=$(cat "$STATE/deployed" 2>/dev/null) || { log "Write the running commit to $STATE/deployed first."; exit 1; }

  if git merge-base --is-ancestor "$SHA" "$deployed"; then log "Up to date (${deployed:0:7})."; exit 0; fi
  # A commit without this script would switch auto deploy off.
  git cat-file -e "$SHA:$SELF" 2>/dev/null || { log "${SHA:0:7} has no $SELF yet. Waiting."; exit 0; }
  if [ "$mode" = --retry ]; then rm -f "$STATE/failed"; fi
  if [ "$(cat "$STATE/failed" 2>/dev/null)" = "$SHA" ]; then log "${SHA:0:7} failed before. Use --retry to try again."; exit 0; fi

  git rev-list --first-parent -n 20 "$deployed..$SHA" | python3 "$ROOT/deploy/auto-deploy/checks.py" "$REPO"
  case $? in
    0) ;;
    2) log "Waiting for the checks of ${SHA:0:7}."; exit 0 ;;
    *) stop "The checks of ${SHA:0:7} failed, so it wasn't deployed." ;;
  esac
  if [ "$mode" = --check ]; then log "Would deploy ${SHA:0:7}."; exit 0; fi

  log "Deploying ${SHA:0:7} (now ${deployed:0:7})."
  git checkout -q -f --detach "$SHA" || stop "The new files couldn't be checked out."
  tag=sha-${SHA:0:7}
  dc pull -q --ignore-buildable \
    && docker pull -q "$IMAGES/ordo-api:$tag" && docker pull -q "$IMAGES/ordo-dashboard:$tag" \
    || stop "The images of ${SHA:0:7} couldn't be downloaded."
  # Not grep -q: it hangs up early, which pipefail counts as a failure.
  if dc config --services | grep -x website > /dev/null; then
    dc build -q website || stop "The website of ${SHA:0:7} couldn't be built."
  fi

  # Still the old version. A dump in progress would block the migrations, so
  # the backup service stops first (deploy/README.md).
  dc stop backup
  if ! dc run --rm --no-deps -T backup python manage.py backup_database; then
    dc start backup
    stop "The backup before deploying ${SHA:0:7} failed."
  fi

  set_image API_IMAGE "$IMAGES/ordo-api:$tag"
  set_image DASHBOARD_IMAGE "$IMAGES/ordo-dashboard:$tag"
  dc up -d --no-build || broken "Starting ${SHA:0:7} failed, perhaps in its migrations."
  # Containers keep the old copy of a changed config file until recreated.
  if ! git diff --quiet "$deployed" "$SHA" -- deploy/traefik deploy/grafana; then
    dc up -d --no-build --no-deps --force-recreate traefik alloy tempo loki grafana \
      || broken "Restarting Traefik and Grafana for ${SHA:0:7} failed."
  fi

  wait_until_healthy || broken "${SHA:0:7} is deployed, but not every service is healthy."
  url="https://$(setting PLATFORM_CONSOLE_SUBDOMAIN).$(setting PLATFORM_BASE_DOMAIN)/"
  curl -fsS -o /dev/null -m 20 --retry 5 --retry-all-errors "$url" || broken "${SHA:0:7} is deployed, but $url doesn't load."

  echo "$SHA" > "$STATE/deployed"
  rm -f "$STATE/failed"
  docker image prune -af --filter until=168h > /dev/null
  docker builder prune -f --filter until=168h > /dev/null
  log "Deployed ${SHA:0:7}."
}

# On the last line, so bash has read the whole file before a deploy replaces it.
main "$@"; exit
