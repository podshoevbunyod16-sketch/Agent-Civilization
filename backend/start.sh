#!/bin/sh
set -eu
cd "$(dirname "$0")"

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
  attempts="${MIGRATION_ATTEMPTS:-10}"
  attempt=1
  until python -m alembic upgrade head; do
    if [ "$attempt" -ge "$attempts" ]; then
      echo "Alembic failed after ${attempts} attempts" >&2
      exit 1
    fi
    attempt=$((attempt + 1))
    sleep "${MIGRATION_RETRY_SECONDS:-3}"
  done
fi

host="${HOST:-0.0.0.0}"
port="${PORT:-8000}"
forwarded_allow_ips="${FORWARDED_ALLOW_IPS:-127.0.0.1}"

exec uvicorn app.main:app \
  --host "$host" \
  --port "$port" \
  --proxy-headers \
  --forwarded-allow-ips "$forwarded_allow_ips"
