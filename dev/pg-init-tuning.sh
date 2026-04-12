#!/bin/sh
# Runs once during container initialization (docker-entrypoint-initdb.d).
#
# 1. Appends an include directive for the tuning config to postgresql.conf.
# 2. Sets cron.database_name to the app database so pg_cron can be installed
#    there (pg_cron only allows CREATE EXTENSION in the database named by
#    cron.database_name, which defaults to 'postgres').

CONF="$PGDATA/postgresql.conf"

# ── Tuning config ────────────────────────────────────────────────────────────

if ! grep -q 'postgresql-tuning.conf' "$CONF" 2>/dev/null; then
  echo "include = '/etc/postgresql/postgresql-tuning.conf'" >> "$CONF"
  echo "pg-init-tuning: appended tuning config to postgresql.conf"
fi

# ── pg_cron database target ──────────────────────────────────────────────────
# pg_cron requires CREATE EXTENSION to run in the database specified by
# cron.database_name. Point it at the app database so migrations can install
# and schedule jobs there directly.

if ! grep -q 'cron.database_name' "$CONF" 2>/dev/null; then
  echo "cron.database_name = '${POSTGRES_DB:-db}'" >> "$CONF"
  echo "pg-init-tuning: set cron.database_name = '${POSTGRES_DB:-db}'"
fi
