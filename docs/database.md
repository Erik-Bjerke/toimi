# Database

Toimi uses PostgreSQL 18 as the single source of truth for all metadata and state. Raw parameterized SQL via `postgres.js` — no ORM.

## Connection Pools

The app uses two PgBouncer pools, configured in `server/db/index.js`:

| Pool | Variable | Port | Mode | Use Case |
|---|---|---|---|---|
| `sql` | Transaction | 6432 | `transaction` | Most queries — connections returned after each transaction |
| `sqlSession` | Session | 6433 | `session` | LISTEN/NOTIFY, advisory locks, `SET LOCAL`, RLS context |

Import them in server code:

```javascript
import { sql, sqlSession } from '~/server/db/index.js'
```

## Schema Organization

Tables are organized into PostgreSQL schemas:

| Schema | Purpose |
|---|---|
| `app` | Core domain data (bookings, services, resources, invoices, etc.) |
| `auth` | Users, sessions, company memberships, roles |
| `cache` | UNLOGGED cache tables (fast, ephemeral) |
| `queue` | Job queue tables (pgmq) |
| `events` | Append-only audit log |

## PostgreSQL Extensions

The base `postgres:18-alpine` image only includes `pg_stat_statements`, `pg_trgm`, `pgcrypto`, and `uuid-ossp`. The remaining extensions are compiled from source in a custom image (`dev/postgres/Dockerfile`):

| Extension | Purpose | In base image |
|---|---|---|
| `pg_stat_statements` | Query performance tracking | ✓ |
| `pg_trgm` | Fuzzy text search with trigram similarity | ✓ |
| `pgcrypto` | bcrypt password hashing, secure random tokens | ✓ |
| `uuid-ossp` | UUID generation | ✓ |
| `pgjwt` | JWT signing and verification (`sign()`, `verify()`) | — |
| `pg_cron` | Scheduled jobs (session cleanup, cache expiry) | — |
| `pg_partman` | Automatic table partitioning | — |
| `pgaudit` | DDL and role change audit logging | — |
| `pgmq` | SQS-style message queue | — |

## Migrations

Migrations are plain `.sql` files in `server/db/migrations/`, applied in alphabetical order:

```
000_extensions.sql      — PostgreSQL extensions
001_schemas.sql         — Schema creation (app, auth, cache, queue, events)
002_company_tables.sql  — Companies, settings
003_auth_tables.sql     — Users, sessions, memberships
004_service_tables.sql  — Services, pricing
005_booking_tables.sql  — Bookings, service sessions
006_financial_chat_supporting_tables.sql — Invoices, payouts, chat, notifications
007_infrastructure.sql  — Cache, queues, rate limiting, audit
008_files.sql           — File metadata
009_partitioning.sql    — pg_partman partitioning for large tables
010_super_admin_root.sql — Root super admin user
011_gateway_configs.sql  — Payment gateway configuration storage
012_gateway_test_mode.sql — Test/live mode support for gateway credentials
013_instance_settings.sql — Instance-level settings (email/SMTP, etc.)
```

The migration runner (`server/db/migrate.js`) connects directly to PostgreSQL (bypassing PgBouncer) and tracks applied migrations in a `public.migrations` table. Only pending migrations are applied.

### Running migrations

```bash
npm run migrate
```

Make sure PostgreSQL is up first: `npm run infra:status`

### Starting fresh

```bash
npm run db:reset
```

Wipes volumes, restarts DB, re-runs all migrations.

### Adding a new migration

```bash
touch server/db/migrations/014_your_change.sql
npm run migrate
```

## Row-Level Security (RLS)

RLS policies enforce tenant isolation at the database layer. The server auth middleware sets the tenant context on each request:

```sql
SELECT set_config('app.tenant_id', '<company_id>', TRUE)
```

RLS policies on tenant-scoped tables use `current_setting('app.tenant_id')` to filter rows automatically.

## PostgreSQL Tuning

The file `server/db/postgresql-tuning.conf` is mounted into the PostgreSQL container. Baselined for 1 GB RAM — scale proportionally:

| RAM | shared_buffers | effective_cache_size | work_mem | maintenance_work_mem |
|---|---|---|---|---|
| 1 GB | 256 MB | 768 MB | 4 MB | 128 MB |
| 4 GB | 1 GB | 3 GB | 8 MB | 512 MB |
| 16 GB | 4 GB | 12 GB | 32 MB | 2 GB |
| 64 GB | 8 GB | 48 GB | 64 MB | 2 GB |

## Partitioning

Large append-heavy tables are partitioned monthly via `pg_partman`:

| Table | Retention |
|---|---|
| `app.service_sessions` | 24 months |
| `app.chat_messages` | 12 months |
| `events.audit_log` | 36 months |

`pg_cron` runs `partman.run_maintenance_proc()` hourly to create upcoming partitions and drop expired ones.
