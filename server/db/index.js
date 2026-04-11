import postgres from 'postgres'

/**
 * Transaction pooling connection — for most queries.
 * Routes through PgBouncer in transaction mode (port 6432).
 * Connections are returned to the pool after each transaction,
 * enabling high concurrency with a small number of PostgreSQL connections.
 *
 * @type {import('postgres').Sql}
 */
export const sql = postgres({
  host: process.env.PGBOUNCER_TX_HOST || 'localhost',
  port: Number(process.env.PGBOUNCER_TX_PORT) || 6432,
  database: process.env.PGBOUNCER_DB || 'db',
  username: process.env.PGBOUNCER_USER || 'user',
  password: process.env.PGBOUNCER_PASSWORD || 'password',
  max: 20,
  idle_timeout: 20,
  connect_timeout: 10,
})

/**
 * Session pooling connection — for LISTEN/NOTIFY, advisory locks, SET LOCAL.
 * Routes through PgBouncer in session mode (port 6433).
 * Connections are held for the duration of the client session,
 * allowing session-scoped features like prepared statements and notifications.
 *
 * @type {import('postgres').Sql}
 */
export const sqlSession = postgres({
  host: process.env.PGBOUNCER_SESS_HOST || 'localhost',
  port: Number(process.env.PGBOUNCER_SESS_PORT) || 6433,
  database: process.env.PGBOUNCER_DB || 'db',
  username: process.env.PGBOUNCER_USER || 'user',
  password: process.env.PGBOUNCER_PASSWORD || 'password',
  max: 10,
  idle_timeout: 0,
  connect_timeout: 10,
})
