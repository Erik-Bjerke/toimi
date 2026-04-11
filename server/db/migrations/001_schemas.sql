-- 001_schemas.sql
-- Create logical schema namespaces for domain separation.

CREATE SCHEMA IF NOT EXISTS app;      -- Core domain data
CREATE SCHEMA IF NOT EXISTS auth;     -- Users, sessions, roles, OTPs
CREATE SCHEMA IF NOT EXISTS cache;    -- UNLOGGED cache tables
CREATE SCHEMA IF NOT EXISTS queue;    -- Job queue tables
CREATE SCHEMA IF NOT EXISTS events;   -- Append-only event log
