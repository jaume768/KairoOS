#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
: "${KAIRO_SSH:?Indica el destino SSH}"
: "${KAIRO_KEY:?Indica la clave SSH}"
remote=(ssh -i "$KAIRO_KEY" -o BatchMode=yes -o IdentitiesOnly=yes "$KAIRO_SSH")
tar --exclude='.env*' -czf - .next/standalone .next/static public Dockerfile .dockerignore compose.yaml compose.prod.yaml schema.sql Caddyfile.kazairo | "${remote[@]}" 'cd /srv/kairo-os && tar xzf - --no-same-owner'
"${remote[@]}" 'cd /srv/kairo-os && docker compose -f compose.yaml -f compose.prod.yaml up -d --wait db && docker compose -f compose.yaml -f compose.prod.yaml exec -T db psql -v ON_ERROR_STOP=1 -U kairo <schema.sql && docker compose -f compose.yaml -f compose.prod.yaml up -d --build app'
