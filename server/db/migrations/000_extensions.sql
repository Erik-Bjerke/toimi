-- 000_extensions.sql
-- Install required PostgreSQL extensions.
-- Must be run with superuser privileges on a direct connection (not PgBouncer).
--
-- NOTE: pg_cron requires cron.database_name to match this database.
-- This is configured in dev/pg-init-tuning.sh during container initialization.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pgjwt;          -- depends on pgcrypto
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pgaudit;
CREATE EXTENSION IF NOT EXISTS pgmq;

-- pg_partman is installed into its own schema so its functions and tables
-- (e.g. partman.create_parent, partman.part_config) don't pollute public.
CREATE SCHEMA IF NOT EXISTS partman;
CREATE EXTENSION IF NOT EXISTS pg_partman SCHEMA partman;
