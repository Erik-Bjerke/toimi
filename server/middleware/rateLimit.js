import { sql } from '../db/index.js'

/**
 * Returns middleware that enforces rate limiting using PostgreSQL counters.
 * Uses atomic INSERT ON CONFLICT DO UPDATE on app.rate_limits table.
 *
 * @param {Object} options
 * @param {number} options.maxRequests — max requests per window
 * @param {number} options.windowSeconds — window duration in seconds
 * @param {(event: import('h3').H3Event) => string} [options.keyFn] — function to derive the rate limit key (defaults to IP)
 * @returns {import('h3').EventHandler}
 */
export function rateLimit({ maxRequests, windowSeconds, keyFn }) {
  return defineEventHandler(async (event) => {
    const key = keyFn
      ? keyFn(event)
      : getRequestHeader(event, 'x-forwarded-for') || 'unknown'

    const windowStart = new Date(
      Math.floor(Date.now() / (windowSeconds * 1000)) * windowSeconds * 1000
    )

    const [row] = await sql`
      INSERT INTO app.rate_limits (key, window_start, count)
      VALUES (${key}, ${windowStart}, 1)
      ON CONFLICT (key, window_start)
      DO UPDATE SET count = app.rate_limits.count + 1
      RETURNING count
    `

    if (row.count > maxRequests) {
      throw createError({
        statusCode: 429,
        message: 'Too many requests',
      })
    }
  })
}
