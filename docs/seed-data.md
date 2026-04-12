# Seed Data (Development)

The seed script populates the database with realistic dummy data for local development. It's optional — run it after migrations:

```bash
npm run db:seed
```

To re-seed, reset the database first:

```bash
npm run db:reset && npm run db:seed
```

The script is idempotent — it skips if seed data already exists.

## What's Created

- 2 companies (Happy Paws Pet Care, Sunrise Wellness Studio)
- 17 users across all roles (see table below)
- 10 services (6 pet care + 4 wellness) with discounts and cancellation policies
- 11 resources (8 pets with vaccination records + 3 wellness "self" resources)
- ~70+ bookings with service sessions (past, today, and future — dates are always relative to now)
- 5 invoices (paid, pending, draft, overdue)
- 3 recurring booking mandates
- Chat messages, support messages, audit log entries
- Client groups, booking groups, routes

## Seed Users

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
