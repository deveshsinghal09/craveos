#!/usr/bin/env bash
set -euo pipefail
export PORT=4000
if [[ -z "${DATABASE_URL:-}" ]]; then
  export PGDATA=/home/node/demo-db
  if [[ ! -f "$PGDATA/PG_VERSION" ]]; then
    initdb -D "$PGDATA" --auth-local=trust --auth-host=scram-sha-256 --encoding=UTF8 --locale=C
  fi
  pg_ctl -D "$PGDATA" -o "-k /tmp -h 127.0.0.1" -w start
  password=$(node -p "require('crypto').randomBytes(32).toString('hex')")
  psql -h /tmp -d postgres -v ON_ERROR_STOP=1 <<SQL
ALTER ROLE node PASSWORD '$password';
SQL
  export DATABASE_URL="postgresql://node:$password@127.0.0.1:5432/postgres"
  unset password
fi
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
