#!/bin/bash
set -euo pipefail
umask 077
cd /srv/kairo-os
mkdir -p backups
file="backups/kairo-$(date -u +%F-%H%M%S).dump"
docker exec kairo-os-db-1 pg_dump -U kairo -Fc kairo > "$file.part"
docker exec -i kairo-os-db-1 pg_restore --list < "$file.part" >/dev/null
mv "$file.part" "$file"
find backups -type f -name 'kairo-*.dump' -mtime +13 -delete
