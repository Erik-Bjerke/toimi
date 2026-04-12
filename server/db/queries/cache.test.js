import { describe, it, expect, vi, beforeEach } from 'vitest'
import fc from 'fast-check'
import { cacheGet, cacheSet, cacheDelete } from './cache.js'

/**
 * Property 38: Cache entry round-trip and expiry
 * Validates: Requirements 32.1, 32.3
 *
 * For any key-value pair stored in the cache with a positive TTL, retrieving
 * the key before expiry should return the original value. For any cache entry
 * whose expires_at is in the past, retrieval should return null.
 */

/**
 * Creates a mock db tagged-template function backed by an in-memory store.
 * Simulates INSERT/SELECT/DELETE matching the postgres.js tagged-template API.
 *
 * @param {Map<string, { value: any, expires_at: Date }>} store
 * @param {{ value: Date }} clock - mutable clock object
 */
function createMockDb(store, clock) {
  const db = vi.fn((strings, ...values) => {
    const query = strings.join('?').replace(/\s+/g, ' ').trim()

    // SELECT value FROM cache.cache_entries WHERE key = ? AND expires_at > NOW()
    if (query.includes('SELECT value FROM')) {
      const key = values[0]
      const entry = store.get(key)
      if (entry && entry.expires_at > clock.value) {
        return [{ value: entry.value }]
      }
      return []
    }

    // INSERT INTO cache.cache_entries ... ON CONFLICT (key) DO UPDATE
    if (query.includes('INSERT INTO cache.cache_entries')) {
      const key = values[0]
      const value = values[1]
      const intervalStr = values[2] // e.g. "300 seconds"
      const seconds = parseInt(intervalStr, 10)
      const expires_at = new Date(clock.value.getTime() + seconds * 1000)
      store.set(key, { value, expires_at })
      return []
    }

    // DELETE FROM cache.cache_entries WHERE key = ?
    if (query.includes('DELETE FROM cache.cache_entries')) {
      const key = values[0]
      store.delete(key)
      return []
    }

    return []
  })
  return db
}

// Arbitraries
const keyArb = fc.string({ minLength: 1, maxLength: 100 })
const jsonValueArb = fc.oneof(
  fc.string(),
  fc.integer(),
  fc.boolean(),
  fc.constant(null),
  fc.dictionary(fc.string({ minLength: 1, maxLength: 10 }), fc.oneof(fc.string(), fc.integer(), fc.boolean())),
  fc.array(fc.oneof(fc.string(), fc.integer()), { maxLength: 5 }),
)
const ttlArb = fc.integer({ min: 1, max: 86400 }) // 1 second to 1 day

describe('Property 38: Cache entry round-trip and expiry', () => {
  let store
  let clock

  beforeEach(() => {
    store = new Map()
    clock = { value: new Date('2025-01-01T00:00:00Z') }
  })

  it('round-trip: cacheSet then cacheGet returns the original value', async () => {
    await fc.assert(
      fc.asyncProperty(keyArb, jsonValueArb, ttlArb, async (key, value, ttl) => {
        store.clear()
        const db = createMockDb(store, clock)

        await cacheSet(db, key, value, ttl)
        const result = await cacheGet(db, key)

        expect(result).toEqual(value)
      }),
      { numRuns: 100 },
    )
  })

  it('expired entries return null', async () => {
    await fc.assert(
      fc.asyncProperty(keyArb, jsonValueArb, ttlArb, async (key, value, ttl) => {
        store.clear()
        const db = createMockDb(store, clock)

        await cacheSet(db, key, value, ttl)

        // Advance time past expiry
        clock.value = new Date(clock.value.getTime() + (ttl + 1) * 1000)

        const result = await cacheGet(db, key)
        expect(result).toBeNull()

        // Reset clock for next iteration
        clock.value = new Date('2025-01-01T00:00:00Z')
      }),
      { numRuns: 100 },
    )
  })

  it('overwrite: setting the same key twice returns the latest value', async () => {
    await fc.assert(
      fc.asyncProperty(keyArb, jsonValueArb, jsonValueArb, ttlArb, async (key, value1, value2, ttl) => {
        store.clear()
        const db = createMockDb(store, clock)

        await cacheSet(db, key, value1, ttl)
        await cacheSet(db, key, value2, ttl)
        const result = await cacheGet(db, key)

        expect(result).toEqual(value2)
      }),
      { numRuns: 100 },
    )
  })

  it('non-existent keys return null', async () => {
    await fc.assert(
      fc.asyncProperty(keyArb, async (key) => {
        store.clear()
        const db = createMockDb(store, clock)

        const result = await cacheGet(db, key)
        expect(result).toBeNull()
      }),
      { numRuns: 100 },
    )
  })

  it('different keys do not interfere with each other', async () => {
    await fc.assert(
      fc.asyncProperty(
        keyArb,
        keyArb.filter((k) => k.length > 0),
        jsonValueArb,
        jsonValueArb,
        ttlArb,
        async (keyA, keySuffix, valueA, valueB, ttl) => {
          store.clear()
          const keyB = keyA + '_' + keySuffix
          const db = createMockDb(store, clock)

          await cacheSet(db, keyA, valueA, ttl)
          await cacheSet(db, keyB, valueB, ttl)

          const resultA = await cacheGet(db, keyA)
          const resultB = await cacheGet(db, keyB)

          expect(resultA).toEqual(valueA)
          expect(resultB).toEqual(valueB)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('cacheDelete removes the entry so cacheGet returns null', async () => {
    await fc.assert(
      fc.asyncProperty(keyArb, jsonValueArb, ttlArb, async (key, value, ttl) => {
        store.clear()
        const db = createMockDb(store, clock)

        await cacheSet(db, key, value, ttl)
        await cacheDelete(db, key)
        const result = await cacheGet(db, key)

        expect(result).toBeNull()
      }),
      { numRuns: 100 },
    )
  })
})
