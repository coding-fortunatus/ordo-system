#!/usr/bin/env bash
# Start (or stop) the isolated load-test stack: Daphne on :8100 and one Celery
# worker (--concurrency=4, as in production) on its own Redis broker DB.
#
#   scripts/loadtest/stack.sh start [LOG_DIR]
#   scripts/loadtest/stack.sh stop  [LOG_DIR]
set -euo pipefail
cd "$(dirname "$0")/../.."
source .venv/bin/activate

LOG_DIR="${2:-scripts/loadtest/out}"
mkdir -p "$LOG_DIR"
export DJANGO_SETTINGS_MODULE=scripts.loadtest.settings
export PYTHONUNBUFFERED=1
PORT="${LOADTEST_PORT:-8100}"
CONCURRENCY="${LOADTEST_CONCURRENCY:-4}"

case "${1:-}" in
  start)
    redis-cli -n "${LOADTEST_BROKER_DB:-5}" flushdb >/dev/null
    nohup daphne -b 127.0.0.1 -p "$PORT" core.asgi:application \
      >"$LOG_DIR/daphne.log" 2>&1 &
    echo $! >"$LOG_DIR/daphne.pid"
    nohup celery -A core worker -l info --concurrency="$CONCURRENCY" \
      -n "loadtest@%h" -Q celery >"$LOG_DIR/celery.log" 2>&1 &
    echo $! >"$LOG_DIR/celery.pid"
    for _ in $(seq 1 60); do
      if curl -s -o /dev/null "http://127.0.0.1:$PORT/healthz"; then break; fi
      sleep 1
    done
    echo "daphne pid $(cat "$LOG_DIR/daphne.pid"), celery pid $(cat "$LOG_DIR/celery.pid")"
    ;;
  stop)
    for f in daphne celery; do
      if [ -f "$LOG_DIR/$f.pid" ]; then
        pid=$(cat "$LOG_DIR/$f.pid")
        pkill -TERM -P "$pid" 2>/dev/null || true
        kill -TERM "$pid" 2>/dev/null || true
        rm -f "$LOG_DIR/$f.pid"
      fi
    done
    echo "stopped"
    ;;
  *)
    echo "usage: $0 start|stop [LOG_DIR]" >&2
    exit 1
    ;;
esac
