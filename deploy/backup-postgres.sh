#!/bin/sh
set -eu
: "${PGUSER:?Set PGUSER}"
: "${PGDATABASE:?Set PGDATABASE}"
BACKUP_DIR=${BACKUP_DIR:-/var/backups/tki}
mkdir -p "$BACKUP_DIR"
umask 077
pg_dump --format=custom "$PGDATABASE" > "$BACKUP_DIR/tki-$(date +%F-%H%M%S).dump"
find "$BACKUP_DIR" -type f -name 'tki-*.dump' -mtime +14 -delete
