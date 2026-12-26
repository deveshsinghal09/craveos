#!/usr/bin/env bash
set -euo pipefail
export PORT=4000
: "${DATABASE_URL:?Configure persistent PostgreSQL before startup}"
pnpm db:seed
pnpm --filter @craveos/server start &
api=$!
for attempt in {1..60}; do
  kill -0 "$api"
  if curl --silent --fail http://127.0.0.1:4000/ready >/dev/null; then break; fi
  sleep 1
done
curl --fail --silent http://127.0.0.1:4000/ready >/dev/null
pnpm --filter @craveos/web exec next start -H 0.0.0.0 -p 7860 &
web=$!
trap 'kill "$api" "$web" 2>/dev/null || true' TERM INT EXIT
wait -n "$api" "$web"
