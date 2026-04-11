import { sql } from '../index.js'

/**
 * Get a cached value by key. Returns null if not found or expired.
 * @param {import('postgres').Sql} db
 * @param {string} key
 * @returns {Promise<any>}
 */
export async function cacheGet(db, key) {
  const [row] = await db`
    SELECT value FROM cache.cache_entries
    WHERE key = ${key} AND expires_at > NOW()
  `
  return row?.value ?? null
}

/**
 * Set a cache entry with TTL.
 * Uses INSERT ON CONFLICT to upsert.
 * @param {import('postgres').Sql} db
 * @param {string} key
 * @param {any} value — must be JSON-serializable
 * @param {number} [ttlSeconds=300] — time to live in seconds
 */
export async function cacheSet(db, key, value, ttlSeconds = 300) {
  await db`
    INSERT INTO cache.cache_entries (key, value, expires_at)
    VALUES (${key}, ${value}, NOW() + ${ttlSeconds + ' seconds'}::interval)
    ON CONFLICT (key) DO UPDATE SET
      value = EXCLUDED.value,
      expires_at = EXCLUDED.expires_at
  `
}

/**
 * Delete a cache entry.
 * @param {import('postgres').Sql} db
 * @param {string} key
 */
export async function cacheDelete(db, key) {
  await db`DELETE FROM cache.cache_entries WHERE key = ${key}`
}
