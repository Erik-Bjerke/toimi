#!/bin/sh
# Appends an include directive to postgresql.conf on first init.
# This runs once during container initialization (docker-entrypoint-initdb.d).

CONF="$PGDATA/postgresql.conf"

if ! grep -q 'postgresql-tuning.conf' "$CONF" 2>/dev/null; then
  echo "include = '/etc/postgresql/postgresql-tuning.conf'" >> "$CONF"
  echo "pg-init-tuning: appended tuning config to postgresql.conf"
fi
