#!/usr/bin/env bash
# Start Django, Celery (worker + beat), the dashboard and the website together.
# Ctrl+C stops everything.
set -e
cd "$(dirname "$0")"
source api/.venv/bin/activate

trap 'kill 0' EXIT

(cd api && python manage.py runserver) 2>&1 | sed 's/^/[django] /' &
(cd api && python manage.py celery all) 2>&1 | sed 's/^/[celery] /' &
(cd frontend && pnpm dev) 2>&1 | sed 's/^/[web]    /' &
(cd website && pnpm dev) 2>&1 | sed 's/^/[site]   /' &

wait
