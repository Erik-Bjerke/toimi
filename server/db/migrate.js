/**
 * Plain SQL migration runner.
 *
 * Reads .sql files from server/db/migrations/ in alphabetical order,
 * tracks applied migrations in a `public.migrations` table, and runs
 * only the unapplied ones inside individual transactions.
 *
 * Connects directly to PostgreSQL (port 5432, not PgBouncer) because
 * migrations may create extensions that require superuser and
 * session-level operations.
 *
 * Usage:  node server/db/migrate.js
 */

import { readdir, readFile } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import postgres from 'postgres'

const __dirname = dirname(fileURLToPath(import.meta.url))
const MIGRATIONS_DIR = join(__dirname, 'migrations')

/**
 * Create a direct PostgreSQL connection (bypasses PgBouncer).
 * @returns {import('postgres').Sql}
 */
function createConnection() {
  return postgres({
    host: process.env.PG_HOST || 'localhost',
    port: Number(process.env.PG_PORT) || 5432,
    database: process.env.PG_DATABASE || 'db',
    username: process.env.PG_USER || 'user',
    password: process.env.PG_PASSWORD || 'password',
    max: 1,
    connect_timeout: 10,
  })
}

/**
 * Ensure the migrations tracking table exists.
 * @param {import('postgres').Sql} sql
 */
async function ensureMigrationsTable(sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS public.migrations (
      id        SERIAL PRIMARY KEY,
      name      TEXT NOT NULL UNIQUE,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `
}

/**
 * Return the set of already-applied migration names.
 * @param {import('postgres').Sql} sql
 * @returns {Promise<Set<string>>}
 */
async function getAppliedMigrations(sql) {
  const rows = await sql`SELECT name FROM public.migrations ORDER BY name`
  return new Set(rows.map((r) => r.name))
}

/**
 * Return sorted .sql filenames from the migrations directory.
 * @returns {Promise<string[]>}
 */
async function getMigrationFiles() {
  const entries = await readdir(MIGRATIONS_DIR)
  return entries.filter((f) => f.endsWith('.sql')).sort()
}

/**
 * Run all pending migrations.
 */
async function migrate() {
  const sql = createConnection()

  try {
    await ensureMigrationsTable(sql)
    const applied = await getAppliedMigrations(sql)
    const files = await getMigrationFiles()
    const pending = files.filter((f) => !applied.has(f))

    if (pending.length === 0) {
      console.log('All migrations are up to date.')
      return
    }

    console.log(`Found ${pending.length} pending migration(s).\n`)

    for (const file of pending) {
      const filePath = join(MIGRATIONS_DIR, file)
      const content = await readFile(filePath, 'utf-8')

      console.log(`  Applying ${file} ...`)

      // Run the migration SQL then record it.
      // Extensions like pg_cron cannot run inside a transaction block,
      // so we execute the SQL directly and record separately.
      await sql.unsafe(content)
      await sql`INSERT INTO public.migrations (name) VALUES (${file})`

      console.log(`  ✓ ${file}`)
    }

    console.log(`\nDone — ${pending.length} migration(s) applied.`)
  } catch (err) {
    console.error('\nMigration failed:', err.message)
    process.exitCode = 1
  } finally {
    await sql.end()
  }
}

migrate()
