#!/bin/sh
set -eu
export NEXT_TELEMETRY_DISABLED=1
if [ ! -f .env ]; then node init.mjs; fi
docker compose up -d --wait db
docker compose exec -T db psql -v ON_ERROR_STOP=1 -U kairo <schema.sql
npm run build
docker compose up -d --build app
