# Toimi

> *Act, operate — get things done.*

Toimi is a generic, multi-purpose booking management platform built as a single Nuxt 4 application. It serves both the API (via Nuxt server routes) and the frontend (Vue 3 SPA) from one codebase. The platform is industry-agnostic — configurable for dog walking, kennels, hair salons, general appointment booking, or any service-based business — with renameable core concepts (e.g. "Walk" → "Appointment", "Session", "Stay").

---

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Development Workflow](#development-workflow)
- [Testing](#testing)
- [Deployment](#deployment)
- [Super Admin Dashboard](#super-admin-dashboard)
- [Key Design Decisions](#key-design-decisions)
- [Further Reading](#further-reading)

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

The frontend is a pure SPA (`ssr: false`) — all rendering happens in the browser. Hard requirement for Capacitor compatibility (future native mobile builds). The server only serves the static SPA bundle and API endpoints.

### Request Flow

```
Page (.vue) → Composable (useState) → $fetch → server/api/ handler
  → server/middleware/ (auth, validation)
  → server/services/ (business logic)
  → server/db/queries/ (parameterized SQL)
  → PostgreSQL
```

### Multi-Tenancy

Multi-tenant at the company level. A single user can hold memberships across multiple companies, each with a different role (admin, staff, client, guest). Row-Level Security (RLS) policies enforce data isolation at the database layer.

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
│   ├── pages/                  # Route pages — no business logic
│   ├── components/             # Vue components organized by domain
│   ├── composables/            # Reactive state + API calls (one concern per file)
│   ├── middleware/              # Client-side route guards
│   ├── plugins/                # Nuxt plugins
│   ├── layouts/                # default, auth, public, super-admin
│   └── app.vue
│
├── shared/                     # Shared JSDoc types + validators (client + server)
│
├── server/
│   ├── api/                    # API route handlers by domain
│   ├── db/
│   │   ├── index.js            # postgres.js connection pools
│   │   ├── migrate.js          # SQL migration runner
│   │   ├── queries/            # Raw SQL query functions by domain
│   │   └── migrations/         # Ordered .sql migration files
│   ├── services/               # Business logic by domain
│   ├── plugins/
│   │   └── gateways.js         # Registers gateways + loads settings at startup
│   ├── gateways/
│   │   ├── paymentGateway.js   # Gateway interface (JSDoc contract)
│   │   ├── gatewayRegistry.js  # Registry: register, select, get gateway
│   │   ├── configStore.js      # DB-backed config store
│   │   ├── webhookHandlers.js  # Shared normalized webhook event handlers
│   │   ├── stripe/             # Stripe implementation
│   │   └── mollie/             # Mollie implementation
│   ├── middleware/              # Server middleware (auth, validation)
│   └── utils/                  # Server utilities
│
├── docs/                       # Documentation
│   ├── database.md             # Connection pools, schemas, extensions, migrations, RLS, tuning
│   ├── payment-gateways.md     # Gateway architecture, interface, adding new providers
│   ├── seed-data.md            # Dev seed data: users, companies, bookings
│   ├── SCALING.md              # PostgreSQL scaling roadmap
│   └── push-notifications-setup.md
│
├── i18n/locales/               # Translation files
├── pgbouncer/                  # PgBouncer configs (transaction + session)
├── dev/postgres/               # Custom PG18 image with extensions
├── docker-compose.yml          # Production stack
├── docker-compose.dev.yml      # Dev overrides (adds Mailpit, disables app container)
└── Dockerfile                  # Multi-stage production build
```

### Design Rules

- Pages contain no business logic — they compose components and invoke composables.
- Components never call APIs directly — they use composables.
- Client code never imports server code — the boundary is enforced via `$fetch` only.
- Each composable, service, and query file handles exactly one domain concern.
- Tests are co-located with source files (`*.test.js` alongside `*.js`).

---

## Getting Started

```bash
cd toimi
npm run setup
npm run dev
```

The app is at `http://localhost:3000`.

`npm run setup` copies `.env.dev` → `.env`, installs dependencies, starts Docker Compose, waits for PostgreSQL, and runs migrations.

### What's Running

| Service | Port | Purpose |
|---|---|---|
| Toimi app | `3000` | Nuxt dev server (in dev) / production build (in prod) |
| PostgreSQL 18 | `5432` | Primary database |
| PgBouncer (tx) | `6432` | Connection pool — most queries |
| PgBouncer (sess) | `6433` | Connection pool — LISTEN/NOTIFY, RLS |
| MinIO (S3) | `9000` | File storage |
| MinIO Console | [`localhost:9001`](http://localhost:9001) | MinIO web UI |
| Mailpit | [`localhost:8025`](http://localhost:8025) | Email inbox (dev only) |
| Mailpit SMTP | `1025` | SMTP server (dev only) |

### Default Credentials

| Service | User | Password |
|---|---|---|
| PostgreSQL | `user` | `password` |
| MinIO | `minioadmin` | `minioadmin` |
| Super Admin | `root` | `ChangeMe100%` |

### npm Scripts

| Script | Description |
|---|---|
| `npm run setup` | One-time setup: env, deps, infra, migrations |
| `npm run dev` | Start the Nuxt dev server |
| `npm run migrate` | Run pending database migrations |
| `npm run db:seed` | Populate with [dev seed data](docs/seed-data.md) |
| `npm run db:reset` | Wipe database and re-migrate |
| `npm run infra:up` | Start all infrastructure containers |
| `npm run infra:down` | Stop containers (keeps data) |
| `npm run infra:reset` | Wipe everything and start fresh |
| `npm test` | Run tests (single run) |

---

## Environment Variables

Two templates are provided: `.env.dev` (ready-to-use dev defaults) and `.env.example` (full reference).

### Core

| Variable | Description | Default (dev) |
|---|---|---|
| `JWT_SECRET` | Secret for pgjwt token signing. **Change in production.** | `dev-secret` |
| `NODE_ENV` | Set to `production` in deployed environments. | _(unset)_ |

### PostgreSQL (direct — migrations only)

| Variable | Default |
|---|---|
| `PG_HOST` | `localhost` |
| `PG_PORT` | `5432` |
| `PG_DATABASE` / `PG_USER` / `PG_PASSWORD` | `db` / `user` / `password` |

### PgBouncer

| Variable | Default |
|---|---|
| `PGBOUNCER_TX_HOST` / `PGBOUNCER_TX_PORT` | `localhost` / `6432` |
| `PGBOUNCER_SESS_HOST` / `PGBOUNCER_SESS_PORT` | `localhost` / `6433` |
| `PGBOUNCER_DB` / `PGBOUNCER_USER` / `PGBOUNCER_PASSWORD` | `db` / `user` / `password` |

### S3 File Storage

| Variable | Default (dev) |
|---|---|
| `S3_PRIMARY_ENDPOINT` | `http://localhost:9000` |
| `S3_PRIMARY_BUCKET` | `toimi-uploads` |
| `S3_PRIMARY_ACCESS_KEY` / `S3_PRIMARY_SECRET_KEY` | `minioadmin` / `minioadmin` |

### Push Notifications

See [`docs/push-notifications-setup.md`](docs/push-notifications-setup.md) for the full setup guide.

| Variable | Required |
|---|---|
| `FCM_PROJECT_ID` | For push |
| `GOOGLE_APPLICATION_CREDENTIALS` or `FCM_SERVICE_ACCOUNT_JSON` | For push |
| `NUXT_PUBLIC_VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | For web push |

### Managed via Super Admin Dashboard (no env vars)

| Setting | Dashboard Location |
|---|---|
| Payment gateway credentials (Stripe, Mollie) | Super Admin → Payment Gateways |
| Email / SMTP configuration | Super Admin → Email & Services |

---

## Development Workflow

### Code Conventions

- Plain JavaScript everywhere (no TypeScript for app code). JSDoc for types.
- Shared validators in `shared/` used by both client and server.
- Composable pattern: `useState` for state, `$fetch` for API calls.
- Service pattern: API handlers → services → query functions → SQL.

### Adding a New Feature

1. Shared validation in `shared/<domain>.js`
2. Migration + queries in `server/db/`
3. Service in `server/services/`
4. API routes in `server/api/<domain>/`
5. Composable in `app/composables/`
6. Components + page in `app/`

### Payment Gateways

See [`docs/payment-gateways.md`](docs/payment-gateways.md) for the full architecture, interface reference, and how to add new providers.

---

## Testing

Tests use Vitest, co-located with source files:

```bash
npm test              # single run
npm run test:watch    # watch mode
npm run test:coverage # with coverage
```

Property-based tests use `fast-check` (see `shared/*.test.js`).

---

## Deployment

### Docker Compose (production)

```bash
docker compose up -d
```

Starts the Nuxt app, PostgreSQL, PgBouncer, and MinIO.

### Docker Build (app only)

```bash
docker build -t toimi .
docker run -p 3000:3000 --env-file .env toimi
```

### Production Checklist

- [ ] Set a strong `JWT_SECRET`
- [ ] Set `NODE_ENV=production`
- [ ] Change `PG_USER`, `PG_PASSWORD` to strong credentials
- [ ] Point `PG_*` and `PGBOUNCER_*` at production PostgreSQL
- [ ] Run `npm run migrate`
- [ ] Configure payment gateways in Super Admin → Payment Gateways
- [ ] Configure email/SMTP in Super Admin → Email & Services
- [ ] Configure S3 storage (`S3_PRIMARY_*` variables)
- [ ] Set push notification variables (see [docs](docs/push-notifications-setup.md))
- [ ] Ensure `SEND_OTP_IN_RESPONSE` is not set
- [ ] Tune PostgreSQL (see [`docs/database.md`](docs/database.md))

---

## Super Admin Dashboard

Instance-level management panel at `/super-admin`. Requires the `is_super_admin` flag on the user record.

| Route | Purpose |
|---|---|
| `/super-admin` | Dashboard — high-level stats |
| `/super-admin/companies` | Browse and edit all companies |
| `/super-admin/users` | Browse and edit all users |
| `/super-admin/subscriptions` | Manage subscriptions |
| `/super-admin/config` | Instance configuration and terminology |
| `/super-admin/gateways` | Payment gateway credentials (test/live, enable/disable) |
| `/super-admin/settings` | Email/SMTP and service configuration |
| `/super-admin/system` | System information |
| `/super-admin/maintenance` | Data maintenance operations |
| `/super-admin/audit` | Audit log |

---

## Key Design Decisions

| Decision | Rationale |
|---|---|
| SPA-only (`ssr: false`) | Hard requirement for Capacitor native mobile builds. |
| PostgreSQL-first | Single source of truth. No Redis/RabbitMQ/Elasticsearch unless a measured bottleneck justifies it. |
| No ORM | Raw parameterized SQL. Full control, no abstraction leaks. |
| No TypeScript (app code) | Plain JS + JSDoc. Faster iteration, simpler builds. |
| No Pinia | `useState` composables are sufficient. |
| Modular payment gateway | Self-describing modules with config schemas and onboarding schemas. Credentials in DB, managed via Super Admin. Zero payment env vars. User never sees provider UI. |
| Presigned URLs for files | Server never proxies file bytes. Direct client ↔ S3. |
| PgBouncer dual-pool | Transaction pooling for throughput, session pooling for connection affinity. |
| Co-located tests | Tests next to source files. No `__tests__/` directory. |

---

## Further Reading

| Document | Description |
|---|---|
| [`docs/database.md`](docs/database.md) | Connection pools, schemas, extensions, migrations, RLS, tuning, partitioning |
| [`docs/payment-gateways.md`](docs/payment-gateways.md) | Gateway architecture, interface, config schemas, adding new providers |
| [`docs/seed-data.md`](docs/seed-data.md) | Development seed data: users, companies, bookings |
| [`docs/SCALING.md`](docs/SCALING.md) | PostgreSQL scaling roadmap (vertical → partitioning → replicas → HA) |
| [`docs/push-notifications-setup.md`](docs/push-notifications-setup.md) | Firebase + VAPID setup for push notifications |
