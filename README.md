# Toimi

> *Act, operate — get things done.*

Toimi is a generic, multi-purpose booking management platform built as a single Nuxt 4 application. It serves both the API (via Nuxt server routes) and the frontend (Vue 3 SPA) from one codebase. The platform is industry-agnostic — configurable for dog walking, kennels, hair salons, general appointment booking, or any service-based business — with renameable core concepts (e.g. "Walk" → "Appointment", "Session", "Stay").

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Database](#database)
- [Seed Data (Development)](#seed-data-development)
- [Development Workflow](#development-workflow)
- [Testing](#testing)
- [Deployment](#deployment)
- [Scaling](#scaling)
- [Super Admin Dashboard](#super-admin-dashboard)
- [Key Design Decisions](#key-design-decisions)

---

## Architecture Overview

```
Browser / PWA / Capacitor
        │
        │  $fetch('/api/...')
        ▼
┌──────────────────────────────────┐
│         Nuxt 4 Server            │
│  server/api/   → route handlers  │
│  server/services/ → biz logic    │
│  server/db/queries/ → raw SQL    │
│  server/gateways/  → payments    │
└──────────┬───────────────────────┘
           │
     ┌─────┴─────┐
     │ PgBouncer  │
     │ tx  :6432  │  transaction pooling (most queries)
     │ sess:6433  │  session pooling (LISTEN/NOTIFY, advisory locks)
     └─────┬─────┘
           │
     ┌─────┴─────┐
     │ PostgreSQL │  Single source of truth for all metadata and state
     │   :5432    │  Extensions: pgjwt, pgcrypto, pg_trgm, pg_cron,
     └───────────┘  pg_partman, pgaudit, pgmq, uuid-ossp
```

The frontend is a pure SPA (`ssr: false`). All page rendering happens in the browser. This is a hard requirement for Capacitor compatibility (future native mobile builds). The server never renders HTML — it only serves the static SPA bundle and API endpoints.

### Request Flow

```
Page (.vue) → Composable (useState) → $fetch → server/api/ handler
  → server/middleware/ (auth, validation)
  → server/services/ (business logic)
  → server/db/queries/ (parameterized SQL)
  → PostgreSQL
```

### Multi-Tenancy

Toimi is multi-tenant at the company level. A single user can hold memberships across multiple companies, each with a different role (admin, staff, client, guest). Row-Level Security (RLS) policies enforce data isolation at the database layer. The server middleware sets `app.tenant_id` via `SET LOCAL` on each authenticated request.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Nuxt 4.4.2 (Vue 3) |
| Language | Plain JavaScript (`.js` + JSDoc), `.vue` with `<script setup>` |
| Styling | Tailwind CSS 4 + DaisyUI 5 |
| State | Composables with `useState` (no Pinia) |
| i18n | @nuxtjs/i18n v10 (file-based, `en-GB` + `es-ES`) |
| Icons / Fonts | @nuxt/icon, @nuxt/fonts (Inter) |
| PWA | @vite-pwa/nuxt |
| Utilities | VueUse (@vueuse/nuxt) |
| Calendar | vue-cal (monthly/weekly) + custom LineCalendar |
| Database | PostgreSQL 18 + raw SQL via `postgres.js` (no ORM) |
| Connection pooling | PgBouncer (transaction + session modes) |
| Payments | Modular gateway interface → Stripe + Mollie implementations |
| File storage | S3-compatible (MinIO local, AWS S3 / Cloudflare R2 prod) |
| Images | @nuxt/image (WebP/AVIF, responsive) |
| Testing | Vitest + fast-check (property-based) |
| Runtime | Node.js 22.20.0 |
| Containerization | Docker (multi-stage build) |

---

## Project Structure

```
toimi/
├── app/                        # Client-side (Nuxt 4 app/ directory)
│   ├── pages/                  # Route pages — no business logic, delegate to composables
│   ├── components/             # Vue components organized by domain
│   │   ├── ui/                 #   Generic UI primitives (sidebar, theme toggle, etc.)
│   │   ├── auth/               #   Auth forms, company switcher
│   │   ├── booking/            #   Booking cards, forms, status badges
│   │   ├── calendar/           #   LineCalendar, vue-cal wrappers, view switcher
│   │   ├── client/             #   Client forms, cards, search
│   │   ├── resource/           #   Generic resource management (pets, rooms, etc.)
│   │   ├── service/            #   Service config, pricing, flow types
│   │   ├── staff/              #   Staff management, permissions editor
│   │   ├── chat/               #   Chat window, contacts, messages
│   │   ├── invoice/            #   Invoice cards, forms
│   │   ├── payment/            #   Payment card forms, checkout
│   │   ├── payout/             #   Payout cards, details
│   │   ├── recurring/          #   Recurring booking mandates
│   │   ├── report/             #   Report generation
│   │   ├── notification/       #   Push notification UI
│   │   ├── signup/             #   Signup wizard, company form
│   │   └── super-admin/        #   Instance management components
│   ├── composables/            # Reactive state + API calls (one concern per file)
│   ├── middleware/              # Client-side route guards (auth, consent, subscription)
│   ├── plugins/                # Nuxt plugins (error handler, PWA)
│   ├── layouts/                # default, auth, public, super-admin
│   ├── assets/css/             # Tailwind + DaisyUI config (main.css)
│   └── app.vue                 # Root component
│
├── shared/                     # Shared between client + server (Nuxt 4 built-in)
│   ├── auth.js                 #   JSDoc types + validation functions
│   ├── booking.js              #   (e.g. validateBookingPayload)
│   ├── user.js
│   ├── service.js
│   └── ...
│
├── server/                     # Server-side (Nitro)
│   ├── api/                    # API route handlers by domain
│   │   ├── auth/               #   OTP, login, logout, password, shadow, signup/
│   │   ├── booking/            #   Booking CRUD, pricing
│   │   ├── session/            #   Service session management
│   │   ├── calendar/           #   Calendar data
│   │   ├── chat/               #   DM, group, support chat
│   │   ├── company/            #   Company settings
│   │   ├── file/               #   Presigned URL generation (never handles bytes)
│   │   ├── groups/             #   Booking groups, client groups
│   │   ├── invoice/            #   Invoice CRUD
│   │   ├── payout/             #   Payout operations
│   │   ├── profile/            #   User profile
│   │   ├── push/               #   FCM tokens
│   │   ├── recurring/          #   Booking mandates
│   │   ├── report/             #   Reports
│   │   ├── resource/           #   Generic resource CRUD
│   │   ├── route/              #   Multi-stop route management
│   │   ├── service/            #   Service CRUD
│   │   ├── staff/              #   Staff CRUD
│   │   ├── gateway/             #   Generic webhook endpoints (routes by gateway name)
│   │   │   ├── webhook/[name].post.js        # POST /api/gateway/webhook/:name
│   │   │   └── webhook-connect/[name].post.js # POST /api/gateway/webhook-connect/:name
│   │   ├── subscription/       #   Subscription management
│   │   ├── super-admin/        #   Instance management
│   │   ├── user/               #   User CRUD
│   │   └── utils/              #   Server time, test helpers
│   ├── db/
│   │   ├── index.js            # postgres.js connection pools (tx + session)
│   │   ├── migrate.js          # Plain SQL migration runner
│   │   ├── queries/            # Raw SQL query functions by domain
│   │   ├── migrations/         # Ordered .sql migration files (000–009+)
│   │   ├── postgresql-tuning.conf  # Production-ready PG tuning
│   │   └── SCALING.md          # PostgreSQL scaling guide
│   ├── services/               # Business logic by domain
│   ├── gateways/
│   │   ├── paymentGateway.js   # Gateway interface (JSDoc contract + onboarding schema types)
│   │   ├── gatewayRegistry.js  # Registry: register, select, get gateway
│   │   ├── configStore.js     # DB-backed config store (encrypted credentials)
│   │   ├── webhookHandlers.js # Shared normalized webhook event handlers
│   │   ├── stripe/             # Stripe implementation
│   │   │   ├── stripeModule.js #   PaymentGateway implementation (Custom accounts, API-only)
│   │   │   ├── helpers.js      #   SDK init, status mapping, account normalization
│   │   │   └── onboardingSchema.js  # KYC field schema for Stripe onboarding
│   │   └── mollie/             # Mollie implementation
│   │       ├── mollieModule.js #   PaymentGateway implementation (Connect, card tokens)
│   │       ├── helpers.js      #   SDK init, amount formatting, status mapping
│   │       └── onboardingSchema.js  # KYC field schema for Mollie onboarding
│   ├── middleware/
│   │   └── auth.js             # JWT verify (pgjwt), session check, RLS tenant_id
│   └── utils/                  # Server utilities (errors, permissions, pricing, dates, etc.)
│
├── i18n/locales/               # Translation files (en-GB.json, es-ES.json)
├── pgbouncer/                  # PgBouncer configs
│   ├── transaction/pgbouncer.ini   # Transaction pooling (port 6432)
│   ├── session/pgbouncer.ini       # Session pooling (port 6433)
│   └── userlist.txt
├── public/                     # Static files (favicon, manifest, robots.txt)
│
├── dev/
│   ├── postgres/Dockerfile     # Custom PG18 image (pg_cron, pgaudit, pg_partman, pgjwt, pgmq)
│   └── pg-init-tuning.sh       # Appends tuning config on first DB init
├── .env.dev                    # Pre-filled dev defaults (committed — copy to .env)
├── .env.example                # Full variable reference for all environments (committed)
├── docker-compose.yml          # Production: app + PostgreSQL + PgBouncer + MinIO
├── docker-compose.dev.yml      # Dev overrides: disables app container, adds Mailpit
├── Dockerfile                  # Multi-stage production build
├── nuxt.config.ts              # Nuxt configuration
├── vitest.config.js            # Test configuration
├── mise.toml                   # Node.js version (22.20.0)
└── package.json
```

### Design Rules

- Pages contain no business logic — they compose components and invoke composables.
- Components never call APIs directly — they use composables.
- Client code never imports server code — the boundary is enforced via `$fetch` only.
- Each composable, service, and query file handles exactly one domain concern.
- Tests are co-located with source files (`*.test.js` alongside `*.js`).
- Nuxt auto-imports are used for components, composables, and utilities — no manual imports for auto-importable items.

---

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (or Docker Engine + Compose plugin)
- [Node.js 22.20.0](https://nodejs.org/) — managed via [mise](https://mise.jdx.dev/) (`mise.toml` included) or nvm
- npm (ships with Node.js)

---

## Getting Started

```bash
cd toimi
npm run setup
npm run dev
```

That's it. The app is at `http://localhost:3000`.

`npm run setup` copies `.env.dev` → `.env` (won't overwrite if `.env` already exists), installs dependencies, builds and starts Docker Compose, waits for PostgreSQL to be healthy, and runs migrations — all in one command.

### Environment files

| File | Purpose | Committed |
|---|---|---|
| `.env.dev` | Ready-to-use dev defaults. Rename/copy to `.env` to get started. | Yes |
| `.env.example` | Full variable reference with documentation for all environments. | Yes |
| `.env` | Your local config (created by `npm run setup` or manually). | No (gitignored) |

### What's running

Infrastructure is split into two Compose files:

| File | Purpose |
|---|---|
| `docker-compose.yml` | Production baseline — app, PostgreSQL, PgBouncer, MinIO |
| `docker-compose.dev.yml` | Dev overrides — disables the app container (you run `npm run dev` instead), adds Mailpit |

All `npm run infra:*` scripts automatically use both files. In production, use `docker compose up -d` (base file only).

| Service | Port | Dev | Prod | Purpose |
|---|---|---|---|---|
| Toimi app | `3000` | — | ✓ | Nuxt production build (in dev, run `npm run dev` instead) |
| PostgreSQL 18 | `5432` | ✓ | ✓ | Primary database |
| PgBouncer (transaction) | `6432` | ✓ | ✓ | Connection pool — most queries |
| PgBouncer (session) | `6433` | ✓ | ✓ | Connection pool — LISTEN/NOTIFY, advisory locks, RLS |
| MinIO (S3 API) | `9000` | ✓ | ✓ | S3-compatible file storage |
| MinIO Console | [`localhost:9001`](http://localhost:9001) | ✓ | ✓ | MinIO web UI (`minioadmin` / `minioadmin`) |
| Mailpit | [`localhost:8025`](http://localhost:8025) | ✓ | — | Email inbox — catches all outgoing mail |
| Mailpit SMTP | `1025` | ✓ | — | SMTP server (configure in Super Admin → Settings) |

### Default credentials

All pre-configured in `.env.dev`. No manual setup needed.

| Service | User | Password |
|---|---|---|
| PostgreSQL | `user` | `password` |
| MinIO | `minioadmin` | `minioadmin` |

### npm scripts

| Script | Description |
|---|---|
| `npm run setup` | One-time setup: copies `.env.dev` → `.env`, installs deps, starts infra, waits for DB, runs migrations |
| `npm run dev` | Start the Nuxt dev server |
| `npm run migrate` | Run pending database migrations |
| `npm run db:up` | Start only the database stack (PostgreSQL + PgBouncer) |
| `npm run db:wait` | Block until PostgreSQL is accepting connections |
| `npm run db:seed` | Populate the database with dummy data (users, services, bookings, etc.) |
| `npm run db:reset` | Wipe database volumes and re-migrate from scratch |
| `npm run infra:up` | Build images (if needed) and start all infrastructure containers |
| `npm run infra:down` | Stop and remove containers (keeps data volumes) |
| `npm run infra:reset` | Wipe everything and start fresh (volumes + migrations) |
| `npm run infra:logs` | Tail logs from all containers |
| `npm run infra:status` | Show container status |
| `npm test` | Run tests (single run) |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Run tests with coverage |

### Troubleshooting

**Port conflicts** — if a port is already in use, create a `docker-compose.override.yml`:

```yaml
services:
  postgres:
    ports:
      - "5433:5432"
```

**Migrations fail** — make sure PostgreSQL is healthy first: `npm run infra:status`

**MinIO bucket missing** — the `minio-setup` container creates it on first run. If it failed: `docker compose run --rm minio-setup`

---

## Environment Variables

Two env templates are provided:

- **`.env.dev`** — pre-filled with dev defaults, ready to rename to `.env` and go (committed to git)
- **`.env.example`** — full reference with documentation for all variables including production (committed to git)

### Core

| Variable | Description | Default (dev) |
|---|---|---|
| `JWT_SECRET` | Secret for pgjwt token signing. **Change in production.** | `dev-secret` |
| `NODE_ENV` | Set to `production` in deployed environments. Controls secure cookie flags. | _(unset)_ |

### PostgreSQL (direct — migrations only)

The migration runner (`server/db/migrate.js`) connects directly to PostgreSQL, bypassing PgBouncer.

| Variable | Description | Default (dev) |
|---|---|---|
| `PG_HOST` | PostgreSQL host | `localhost` |
| `PG_PORT` | PostgreSQL port | `5432` |
| `PG_DATABASE` | Database name | `db` |
| `PG_USER` | Database user | `user` |
| `PG_PASSWORD` | Database password | `password` |

### PgBouncer

| Variable | Description | Default (dev) |
|---|---|---|
| `PGBOUNCER_TX_HOST` | Transaction pool host | `localhost` |
| `PGBOUNCER_TX_PORT` | Transaction pool port | `6432` |
| `PGBOUNCER_SESS_HOST` | Session pool host | `localhost` |
| `PGBOUNCER_SESS_PORT` | Session pool port | `6433` |
| `PGBOUNCER_DB` | Database name | `db` |
| `PGBOUNCER_USER` | Database user | `user` |
| `PGBOUNCER_PASSWORD` | Database password | `password` |

### Payment Gateways

Payment gateway credentials (API keys, webhook secrets, etc.) are configured entirely through the Super Admin dashboard at `/super-admin/gateways`. There are no payment-related environment variables.

| Variable | Description | Required |
|---|---|---|
| _(none)_ | All gateway settings are managed in Super Admin → Payment Gateways | — |

### S3-Compatible File Storage

| Variable | Description | Required |
|---|---|---|
| `S3_PRIMARY_ENDPOINT` | S3 endpoint URL (e.g. `http://localhost:9000` for MinIO) | For file uploads |
| `S3_PRIMARY_BUCKET` | Bucket name | For file uploads |
| `S3_PRIMARY_REGION` | AWS region | Defaults to `us-east-1` |
| `S3_PRIMARY_ACCESS_KEY` | Access key ID | For file uploads |
| `S3_PRIMARY_SECRET_KEY` | Secret access key | For file uploads |

Optional replicas use the same keys with `S3_REPLICA_1_*`, `S3_REPLICA_2_*`, etc. (up to 5).

### Push Notifications (FCM + Web Push)

See [`docs/push-notifications-setup.md`](docs/push-notifications-setup.md) for the full setup guide, including Firebase project creation, service account setup, VAPID key generation, and service worker configuration.

| Variable | Description | Required |
|---|---|---|
| `FCM_PROJECT_ID` | Firebase project ID | For push notifications |
| `GOOGLE_APPLICATION_CREDENTIALS` | Path to FCM service account JSON key file | For push notifications |
| `FCM_SERVICE_ACCOUNT_JSON` | Inline service account JSON (alternative to file path) | For containerised deployments |
| `NUXT_PUBLIC_VAPID_PUBLIC_KEY` | VAPID public key for Web Push subscriptions | For web push |
| `VAPID_PRIVATE_KEY` | VAPID private key (server-only, signs push payloads) | For web push |

Generate a VAPID key pair with `npx web-push generate-vapid-keys`.

### Development Helpers

| Variable | Description | Default |
|---|---|---|
| `SEND_OTP_IN_RESPONSE` | When `true`, OTP codes are returned in API responses. **Never enable in production.** | _(unset)_ |

### SMTP (email)

Email/SMTP settings are configured entirely through the Super Admin dashboard at `/super-admin/settings`. There are no SMTP-related environment variables. For local development, Mailpit is included in `docker-compose.dev.yml` — configure `localhost` port `1025` in the Super Admin settings and view caught emails at [`localhost:8025`](http://localhost:8025).

---

## Database

### Connection Pools

The app uses two PgBouncer pools, configured in `server/db/index.js`:

| Pool | Variable | Port | Mode | Use Case |
|---|---|---|---|---|
| `sql` | Transaction | 6432 | `transaction` | Most queries — connections returned after each transaction |
| `sqlSession` | Session | 6433 | `session` | LISTEN/NOTIFY, advisory locks, `SET LOCAL`, RLS context |

Import them in server code:

```javascript
import { sql, sqlSession } from '~/server/db/index.js'
```

### Schema Organization

Tables are organized into PostgreSQL schemas:

| Schema | Purpose |
|---|---|
| `app` | Core domain data (bookings, services, resources, invoices, etc.) |
| `auth` | Users, sessions, company memberships, roles |
| `cache` | UNLOGGED cache tables (fast, ephemeral) |
| `queue` | Job queue tables (pgmq) |
| `events` | Append-only audit log |

### PostgreSQL Extensions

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

### Migrations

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
011_gateway_configs.sql  — Payment gateway configuration storage (encrypted credentials)
```

The migration runner (`server/db/migrate.js`) connects directly to PostgreSQL (bypassing PgBouncer) and tracks applied migrations in a `public.migrations` table. Only pending migrations are applied — files already recorded in that table are skipped.

#### Running migrations in dev

Make sure PostgreSQL is up and healthy before migrating:

```bash
# If infrastructure isn't running yet
npm run infra:up
npm run db:wait

# Run pending migrations
npm run migrate
```

If you only need the database stack (no MinIO, no Mailpit):

```bash
npm run db:up
npm run db:wait
npm run migrate
```

`npm run infra:status` will show you whether containers are running if you're unsure.

#### Starting fresh

To wipe the database and re-run all migrations from scratch:

```bash
npm run db:reset
```

This tears down containers, deletes volumes (all data), restarts the DB, waits for it, and runs every migration. Use `npm run infra:reset` if you also want to rebuild all infrastructure containers (MinIO, Mailpit, etc.).

#### Adding a new migration

Create a new `.sql` file in `server/db/migrations/` with the next number prefix:

```bash
# Example
touch server/db/migrations/010_your_change.sql
```

Then run `npm run migrate` to apply it. The runner picks up any files not yet recorded in `public.migrations`.

### Row-Level Security (RLS)

RLS policies enforce tenant isolation at the database layer. The server auth middleware sets the tenant context on each request:

```sql
SELECT set_config('app.tenant_id', '<company_id>', TRUE)
```

RLS policies on tenant-scoped tables use `current_setting('app.tenant_id')` to filter rows automatically.

---

### Seed Data (Development)

The seed script populates the database with realistic dummy data for local development. It's optional — run it after migrations:

```bash
npm run db:seed
```

To re-seed, reset the database first:

```bash
npm run db:reset && npm run db:seed
```

The script is idempotent — it skips if seed data already exists.

#### What's created

- 2 companies (Happy Paws Pet Care, Sunrise Wellness Studio)
- 17 users across all roles (see table below)
- 10 services (6 pet care + 4 wellness) with discounts and cancellation policies
- 11 resources (8 pets with vaccination records + 3 wellness "self" resources)
- ~70+ bookings with service sessions (past, today, and future — dates are always relative to now)
- 5 invoices (paid, pending, draft, overdue)
- 3 recurring booking mandates
- Chat messages, support messages, audit log entries
- Client groups, booking groups, routes

#### Seed Users

All seed users share the password: `devpassword123`

| Name | Email | Phone | Company | Role |
|---|---|---|---|---|
| Alice Admin | alice@happypaws.dev | +1000000001 | Happy Paws | admin |
| Bob Boss | bob@happypaws.dev | +1000000002 | Happy Paws | admin |
| Charlie Walker | charlie@happypaws.dev | +1000000003 | Happy Paws | staff |
| Diana Trainer | diana@happypaws.dev | +1000000004 | Happy Paws | staff |
| Eddie Groomer | eddie@happypaws.dev | +1000000005 | Happy Paws | staff |
| Fiona Client | fiona@example.com | +1000000006 | Happy Paws + Sunrise | client |
| George Owner | george@example.com | +1000000007 | Happy Paws | client |
| Hannah Pet Mom | hannah@example.com | +1000000008 | Happy Paws | client |
| Ivan Dogfather | ivan@example.com | +1000000009 | Happy Paws | client |
| Julia Guest | julia@example.com | +1000000010 | Happy Paws | guest (read-only, granted by Fiona) |
| Kevin Visitor | kevin@example.com | +1000000011 | Happy Paws | guest (full, granted by George) |
| Laura Manager | laura@sunrisewellness.dev | +1000000012 | Sunrise | admin |
| Mike Therapist | mike@sunrisewellness.dev | +1000000013 | Sunrise | staff |
| Nina Yoga | nina@sunrisewellness.dev | +1000000014 | Sunrise | staff |
| Oscar Wellness | oscar@example.com | +1000000015 | Sunrise | client |
| Penny Relaxer | penny@example.com | +1000000016 | Sunrise | client |
| Quinn Observer | quinn@example.com | +1000000017 | Sunrise | guest (read-only, granted by Oscar) |

The root super admin (`root@localhost` / `ChangeMe100%`) is created by migration `010_super_admin_root.sql`, not the seed script.

---

## Development Workflow

### Code Conventions

- **Plain JavaScript** everywhere (no TypeScript for application code). Framework config files (`nuxt.config.ts`, `tsconfig.json`) may remain in TypeScript.
- **JSDoc** for documenting function signatures and complex types.
- **Shared validators** in `shared/` are used by both client and server — write validation logic once.
- **Composable pattern**: each composable uses `useState` for shared reactive state and `$fetch` for API calls.
- **Service pattern**: API handlers call services, services call query functions, query functions execute parameterized SQL.

### Adding a New Feature

1. **Shared validation** — add validators in `shared/<domain>.js`
2. **Database** — add migration in `server/db/migrations/`, query functions in `server/db/queries/<domain>.js`
3. **Service** — add business logic in `server/services/<domain>Service.js`
4. **API routes** — add handlers in `server/api/<domain>/`
5. **Composable** — add `app/composables/use<Domain>.js`
6. **Components** — add in `app/components/<domain>/`
7. **Page** — add in `app/pages/<domain>/`

### Payment Gateway

Payments use a modular gateway interface (`server/gateways/paymentGateway.js`). The registry (`gatewayRegistry.js`) supports a global default and per-company overrides. Two implementations are included: Stripe (Custom accounts) and Mollie (Connect).

**Key principles:**
- All payment operations go through the provider's API exclusively — no hosted payment pages, no provider widgets, no embedded components.
- Card details are tokenized client-side by the provider's JS library (Stripe.js / Mollie.js) and passed as a `cardToken` to the server. The user only sees the Toimi UI.
- Connected account onboarding is fully API-driven — admins fill in business details, identity, and bank account info within Toimi. No redirect to Stripe Dashboard or Mollie Dashboard.
- Gateway credentials (API keys, webhook secrets) are stored in the database and managed via the Super Admin dashboard — zero payment-related env vars.
- Each gateway module declares a `configSchema` — the Super Admin dashboard renders a settings form from it.
- Each gateway module declares an `onboardingSchema` — the frontend renders the KYC form dynamically from this schema, enforcing required fields per provider.
- The only external redirect is 3DS authentication (card issuer's bank page) — this is a regulatory requirement, not a provider UI.

**Gateway interface highlights:**
- `configSchema` — declares all settings the gateway needs (rendered in Super Admin → Payment Gateways)
- `onboardingSchema` / `getOnboardingSchema()` — KYC field schema for connected account onboarding forms
- `createPaymentIntent` / `createSetupIntent` — accept `cardToken` for API-only card payments
- `createAccount` / `updateAccount` — full connected account management via API
- `upsertAccountPerson` / `listAccountPersons` — KYC person management (owners, directors)
- `uploadAccountDocument` / `submitAccountDocument` — identity verification documents
- `getAccountRequirements` — outstanding KYC requirements from the provider
- `handleWebhook` / `handleConnectWebhook` — normalize provider events into generic types

To add a new payment provider:
1. Create `server/gateways/<provider>/` with `<provider>Module.js`, `helpers.js`, and `onboardingSchema.js`
2. Implement all methods from `paymentGateway.js`
3. Declare `configSchema` and `onboardingSchema` on the module
4. Call `registerGateway('<provider>', module)` — configs are loaded from the DB at startup
5. No provider-specific files outside `server/gateways/<provider>/` — webhook URLs use the generic `/api/gateway/webhook/:name` endpoint
6. Configure the gateway in Super Admin → Payment Gateways (no env vars, no redeployment)

### File Uploads

The server never handles file bytes. The flow is:
1. Client requests a presigned upload URL from `server/api/file/`
2. Client uploads directly to S3 using the presigned URL
3. File metadata is stored in PostgreSQL
4. Downloads use presigned download URLs

---

## Testing

Tests use Vitest and are co-located with source files:

```bash
# Run all tests (single run)
npm test

# Watch mode
npm run test:watch

# Coverage
npm run test:coverage
```

Property-based tests use `fast-check` for fuzzy input validation testing (see `shared/*.test.js`).

Test files follow the naming convention `<source>.test.js` next to their source file.

---

## Deployment

### Docker Compose (production)

The base `docker-compose.yml` runs the full stack in production mode:

```bash
docker compose up -d
```

This starts the Nuxt app, PostgreSQL (custom image with extensions), PgBouncer, and MinIO. All credentials are read from `.env` — see `.env.example` for the full reference.

The custom PostgreSQL image (`dev/postgres/Dockerfile`) is built automatically on first run. It compiles `pg_cron`, `pgaudit`, `pg_partman`, `pgjwt`, and `pgmq` from source on top of `postgres:18-alpine`.

### Docker Build (app only)

The app Dockerfile uses a multi-stage build:

1. **Build stage** — installs dependencies, runs `nuxt build`
2. **Production stage** — copies only `.output/`, runs as non-root user (`nuxt:nodejs`)

```bash
docker build -t toimi .
docker run -p 3000:3000 --env-file .env toimi
```

The production server runs `node .output/server/index.mjs` (Nitro output).

### Production Checklist

- [ ] Set a strong `JWT_SECRET` (not the dev default)
- [ ] Set `NODE_ENV=production`
- [ ] Change `PG_USER`, `PG_PASSWORD` to strong production credentials
- [ ] Change `MINIO_ROOT_USER`, `MINIO_ROOT_PASSWORD` (or point `S3_PRIMARY_ENDPOINT` at AWS S3 / Cloudflare R2)
- [ ] Point `PG_*` variables at your production PostgreSQL (for migrations)
- [ ] Point `PGBOUNCER_*` variables at your production PgBouncer/PostgreSQL
- [ ] Run `npm run migrate` against the production database
- [ ] Configure payment gateway credentials in Super Admin → Payment Gateways (after first login)
- [ ] Configure S3 storage: `S3_PRIMARY_ENDPOINT`, `S3_PRIMARY_BUCKET`, `S3_PRIMARY_ACCESS_KEY`, `S3_PRIMARY_SECRET_KEY`
- [ ] Set `FCM_PROJECT_ID`, `GOOGLE_APPLICATION_CREDENTIALS` (or `FCM_SERVICE_ACCOUNT_JSON`), `NUXT_PUBLIC_VAPID_PUBLIC_KEY`, and `VAPID_PRIVATE_KEY` for push notifications (see [`docs/push-notifications-setup.md`](docs/push-notifications-setup.md))
- [ ] Ensure `SEND_OTP_IN_RESPONSE` is **not** set (or set to `false`)
- [ ] Tune PostgreSQL using `server/db/postgresql-tuning.conf` for your server's RAM (see scaling table in the file)
- [ ] Set `log_min_duration_statement` to catch slow queries
- [ ] Enable `pg_stat_statements` for query performance tracking

### PostgreSQL Tuning

The file `server/db/postgresql-tuning.conf` is mounted into the PostgreSQL container. It's baselined for 1 GB RAM. Scale proportionally:

| RAM | shared_buffers | effective_cache_size | work_mem | maintenance_work_mem |
|---|---|---|---|---|
| 1 GB | 256 MB | 768 MB | 4 MB | 128 MB |
| 4 GB | 1 GB | 3 GB | 8 MB | 512 MB |
| 16 GB | 4 GB | 12 GB | 32 MB | 2 GB |
| 64 GB | 8 GB | 48 GB | 64 MB | 2 GB |

---

## Scaling

The scaling philosophy is **vertical first** — tune the single PostgreSQL node before adding complexity. See `server/db/SCALING.md` for the full guide.

### Scaling Roadmap

| Stage | Trigger | Action |
|---|---|---|
| 1. Tune | First deployment | Apply `postgresql-tuning.conf`, enable `pg_stat_statements` |
| 2. Partition | Tables exceed ~10M rows | Run `009_partitioning.sql` (monthly partitions for sessions, chat, audit) |
| 3. Read replica | Read queries saturate primary CPU | Add streaming replica, route reports/search to it |
| 4. HA | Production SLA requires uptime | Deploy Patroni + PgBouncer + HAProxy |
| 5. Horizontal shard | Single node can't hold the dataset | Evaluate Citus |

### PgBouncer

PgBouncer sits between the app and PostgreSQL, multiplexing many app connections onto fewer database connections:

- **Transaction pool** (port 6432): `max_client_conn=1000`, `default_pool_size=20`. Used for most queries.
- **Session pool** (port 6433): `max_client_conn=200`, `default_pool_size=10`. Used for LISTEN/NOTIFY, advisory locks, and RLS context.

### Partitioning

Large append-heavy tables are partitioned monthly via `pg_partman`:

| Table | Retention |
|---|---|
| `app.service_sessions` | 24 months |
| `app.chat_messages` | 12 months |
| `events.audit_log` | 36 months |

`pg_cron` runs `partman.run_maintenance_proc()` hourly to create upcoming partitions and drop expired ones.

---

## Super Admin Dashboard

The super admin dashboard is an instance-level management panel at `/super-admin`. It provides oversight of all companies, users, subscriptions, and system configuration — independent of any single company context.

### Access

Access requires the `is_super_admin` flag on the user's `auth.users` row. This is a boolean column, `FALSE` by default. To promote a user, run against the database:

```sql
UPDATE auth.users SET is_super_admin = TRUE WHERE phone = '+1234567890';
```

Both the client-side route middleware (`app/middleware/super-admin.js`) and every `/api/super-admin/*` handler check this flag. Users without it are redirected to `/` on the frontend and receive a `403` from the API.

### Available Pages

| Route | Purpose |
|---|---|
| `/super-admin` | Instance dashboard — high-level stats |
| `/super-admin/companies` | Browse and edit all companies |
| `/super-admin/users` | Browse and edit all users |
| `/super-admin/subscriptions` | View and manage subscriptions |
| `/super-admin/config` | Instance-wide configuration and terminology overrides |
| `/super-admin/gateways` | Payment gateway configuration (API keys, webhook secrets, enable/disable) |
| `/super-admin/settings` | Instance settings (email/SMTP, push notifications) |
| `/super-admin/system` | System information |
| `/super-admin/maintenance` | Run maintenance operations |
| `/super-admin/audit` | Searchable audit log of super admin actions |

---

## Key Design Decisions

| Decision | Rationale |
|---|---|
| SPA-only (`ssr: false`) | Hard requirement for Capacitor native mobile builds. No server-rendered HTML. |
| PostgreSQL-first | Single source of truth. No Redis, no RabbitMQ, no Elasticsearch — unless a measured production bottleneck justifies it. PostgreSQL handles caching (UNLOGGED tables), queues (pgmq), search (pg_trgm + tsvector), cron (pg_cron), and auth (pgjwt + pgcrypto). |
| No ORM | Raw parameterized SQL via `postgres.js`. Full control over queries, no abstraction leaks, easier to optimize. |
| No TypeScript (app code) | Plain JS + JSDoc. Reduces build complexity, faster iteration. Framework configs stay in TS as that's the Nuxt default. |
| No Pinia | Composables with `useState` are sufficient. One less dependency, simpler mental model. |
| Modular payment gateway | Provider-agnostic interface with self-describing modules. Each gateway declares its config schema (rendered in Super Admin), onboarding field schema, and KYC requirements. Stripe and Mollie are included; switching or adding providers requires no changes outside `server/gateways/`. Gateway credentials are stored in the database — zero payment env vars. The user never sees provider UI — all card input, onboarding, and account management happens within Toimi. |
| Presigned URLs for files | The server never proxies file bytes. Clients upload/download directly to/from S3. PostgreSQL stores all metadata. |
| PgBouncer dual-pool | Transaction pooling for high-concurrency short queries. Session pooling for features that need connection affinity (LISTEN/NOTIFY, SET LOCAL). |
| Co-located tests | Tests live next to source files. No separate `__tests__/` directory. Easier to find and maintain. |
