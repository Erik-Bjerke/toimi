import { describe, it, expect, vi, beforeEach } from 'vitest'
import fc from 'fast-check'

/**
 * Property 40: Rate limit counter accuracy
 * Validates: Requirements 34.1
 *
 * For any rate limit key and time window, if N requests are made within that
 * window, the counter should reflect exactly N. Requests beyond the configured
 * maximum should be rejected, and the counter should not drift or lose
 * increments under concurrent access.
 */

// ─── Mock Nuxt globals ──────────────────────────────────────────────────────

globalThis.createError = (opts) => {
  const err = new Error(opts.message)
  err.statusCode = opts.statusCode
  return err
}

globalThis.defineEventHandler = (handler) => handler

globalThis.getRequestHeader = (_event, header) => {
  return _event?._headers?.[header] ?? 'unknown'
}

// ─── Mock the database import ────────────────────────────────────────────────

/**
 * Creates a mock db (tagged-template function) backed by an in-memory Map.
 * Simulates the atomic INSERT ON CONFLICT DO UPDATE on app.rate_limits.
 *
 * Store shape: Map<string, { count: number }>
 * where key = `${rateLimitKey}|${windowStart.toISOString()}`
 *
 * @param {Map<string, { count: number }>} store
 */
function createMockSql(store) {
  const mockSql = vi.fn((strings, ...values) => {
    const query = strings.join('?').replace(/\s+/g, ' ').trim()

    // INSERT INTO app.rate_limits ... ON CONFLICT ... DO UPDATE SET count = ... RETURNING count
    if (query.includes('INSERT INTO app.rate_limits')) {
      const key = values[0]
      const windowStart = values[1]
      const compositeKey = `${key}|${windowStart instanceof Date ? windowStart.toISOString() : windowStart}`
      const entry = store.get(compositeKey)
      if (entry) {
        entry.count += 1
        return [{ count: entry.count }]
      }
      store.set(compositeKey, { count: 1 })
      return [{ count: 1 }]
    }

    return []
  })
  return mockSql
}

let mockStore
let mockSql

vi.mock('../db/index.js', () => ({
  get sql() {
    return mockSql
  },
}))

// ─── Generators ──────────────────────────────────────────────────────────────

const keyArb = fc.string({ minLength: 1, maxLength: 50 })
const maxRequestsArb = fc.integer({ min: 1, max: 100 })
const windowSecondsArb = fc.integer({ min: 1, max: 3600 })
const requestCountArb = fc.integer({ min: 1, max: 50 })

/**
 * Creates a fake H3 event with the given IP in x-forwarded-for header.
 */
function makeEvent(ip) {
  return { _headers: { 'x-forwarded-for': ip } }
}

describe('Property 40: Rate limit counter accuracy', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    mockStore = new Map()
    mockSql = createMockSql(mockStore)
  })

  it('counter equals exactly N after N requests with the same key in the same window', async () => {
    const { rateLimit } = await import('./rateLimit.js')

    await fc.assert(
      fc.asyncProperty(keyArb, requestCountArb, windowSecondsArb, async (ip, n, windowSec) => {
        mockStore.clear()
        mockSql = createMockSql(mockStore)

        const handler = rateLimit({
          maxRequests: n + 10, // high limit so nothing is rejected
          windowSeconds: windowSec,
        })

        for (let i = 0; i < n; i++) {
          await handler(makeEvent(ip))
        }

        // The store should have exactly one entry for this key/window with count === n
        const entries = [...mockStore.values()]
        const total = entries.reduce((sum, e) => sum + e.count, 0)
        expect(total).toBe(n)
      }),
      { numRuns: 100 },
    )
  })

  it('requests beyond maxRequests are rejected with 429', async () => {
    const { rateLimit } = await import('./rateLimit.js')

    await fc.assert(
      fc.asyncProperty(keyArb, maxRequestsArb, windowSecondsArb, async (ip, maxReq, windowSec) => {
        mockStore.clear()
        mockSql = createMockSql(mockStore)

        const handler = rateLimit({
          maxRequests: maxReq,
          windowSeconds: windowSec,
        })

        // Make exactly maxRequests — all should succeed
        for (let i = 0; i < maxReq; i++) {
          await handler(makeEvent(ip))
        }

        // The next request should throw 429
        try {
          await handler(makeEvent(ip))
          // If we get here, the request was not rejected — fail
          expect.unreachable('Expected 429 error')
        } catch (err) {
          expect(err.statusCode).toBe(429)
        }
      }),
      { numRuns: 100 },
    )
  })

  it('requests at or below maxRequests are allowed (no error thrown)', async () => {
    const { rateLimit } = await import('./rateLimit.js')

    await fc.assert(
      fc.asyncProperty(keyArb, maxRequestsArb, windowSecondsArb, async (ip, maxReq, windowSec) => {
        mockStore.clear()
        mockSql = createMockSql(mockStore)

        const handler = rateLimit({
          maxRequests: maxReq,
          windowSeconds: windowSec,
        })

        // All maxRequests requests should succeed without throwing
        for (let i = 0; i < maxReq; i++) {
          await expect(handler(makeEvent(ip))).resolves.not.toThrow()
        }
      }),
      { numRuns: 100 },
    )
  })

  it('different keys have independent counters', async () => {
    const { rateLimit } = await import('./rateLimit.js')

    await fc.assert(
      fc.asyncProperty(
        keyArb,
        keyArb.filter((k) => k.length > 0),
        maxRequestsArb,
        windowSecondsArb,
        async (ipA, suffix, maxReq, windowSec) => {
          mockStore.clear()
          mockSql = createMockSql(mockStore)
          const ipB = ipA + '_' + suffix

          const handler = rateLimit({
            maxRequests: maxReq,
            windowSeconds: windowSec,
          })

          // Exhaust limit for ipA
          for (let i = 0; i < maxReq; i++) {
            await handler(makeEvent(ipA))
          }

          // ipB should still be allowed (independent counter)
          await expect(handler(makeEvent(ipB))).resolves.not.toThrow()
        },
      ),
      { numRuns: 100 },
    )
  })

  it('window boundary computation floors to correct window start', async () => {
    const { rateLimit } = await import('./rateLimit.js')

    await fc.assert(
      fc.asyncProperty(
        windowSecondsArb,
        fc.integer({ min: 1_000_000_000_000, max: 2_000_000_000_000 }), // realistic timestamps
        async (windowSec, timestamp) => {
          mockStore.clear()
          mockSql = createMockSql(mockStore)

          // Stub Date.now to return a fixed timestamp
          const originalNow = Date.now
          Date.now = () => timestamp

          try {
            const handler = rateLimit({
              maxRequests: 100,
              windowSeconds: windowSec,
            })

            await handler(makeEvent('test-ip'))

            // Tagged template: sql`...${key}, ${windowStart}, 1...`
            // mockSql is called as mockSql(strings, key, windowStart, 1)
            const call = mockSql.mock.calls[0]
            const windowStart = call[2] // third argument = second interpolated value
            const expectedMs = Math.floor(timestamp / (windowSec * 1000)) * windowSec * 1000
            expect(windowStart.getTime()).toBe(expectedMs)
          } finally {
            Date.now = originalNow
          }
        },
      ),
      { numRuns: 100 },
    )
  })
})
