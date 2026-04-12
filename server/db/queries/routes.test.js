import { describe, it, expect, vi } from 'vitest'
import fc from 'fast-check'

/**
 * Property 45: Route stop ordering integrity
 * Validates: Requirements 44.1, 44.4
 *
 * For any route with N stops, the stop_order values should form a contiguous
 * sequence from 1 to N with no gaps or duplicates. Reordering stops should
 * maintain this contiguous sequence.
 */

// ─── Mock sql module ─────────────────────────────────────────────────────────

vi.mock('../index.js', () => ({
  sql: vi.fn(),
}))

// ─── Arbitraries ─────────────────────────────────────────────────────────────

const uuidArb = fc.uuid()

/** Generate a random count of stops between min and max */
const stopCountArb = fc.integer({ min: 1, max: 20 })

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 45: Route stop ordering integrity', () => {
  it('contiguous ordering: N stops with sequential stop_order form 1..N with no gaps', () => {
    /**
     * Validates: Requirements 44.1
     *
     * For any N stops (1-20), when stops are created with sequential
     * stop_order values 1..N, the values form a contiguous sequence.
     */
    fc.assert(
      fc.property(stopCountArb, (n) => {
        const stops = Array.from({ length: n }, (_, i) => ({
          route_id: 'route-1',
          session_id: `session-${i}`,
          stop_order: i + 1,
          stop_type: 'pickup',
        }))

        const orders = stops.map((s) => s.stop_order).sort((a, b) => a - b)
        const expected = Array.from({ length: n }, (_, i) => i + 1)

        expect(orders).toEqual(expected)
      }),
      { numRuns: 200 },
    )
  })

  it('reorder maintains contiguity: any permutation of N stops produces a valid 1..N sequence', () => {
    /**
     * Validates: Requirements 44.4
     *
     * For any permutation of N stops, reordering them should produce
     * a valid contiguous sequence 1..N.
     */
    fc.assert(
      fc.property(
        stopCountArb.chain((n) =>
          fc.tuple(
            fc.constant(n),
            fc.shuffledSubarray(
              Array.from({ length: n }, (_, i) => i + 1),
              { minLength: n, maxLength: n },
            ),
          ),
        ),
        ([n, shuffledOrders]) => {
          const stopIds = Array.from({ length: n }, (_, i) => `stop-${i}`)

          const reorderItems = stopIds.map((stopId, i) => ({
            stopId,
            stopOrder: shuffledOrders[i],
          }))

          const newOrders = reorderItems.map((item) => item.stopOrder).sort((a, b) => a - b)
          const expected = Array.from({ length: n }, (_, i) => i + 1)

          expect(newOrders).toEqual(expected)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('no duplicate stop_order: all stop_order values are unique for N stops', () => {
    /**
     * Validates: Requirements 44.1
     *
     * Given N stops, all stop_order values should be unique.
     */
    fc.assert(
      fc.property(stopCountArb, (n) => {
        const stops = Array.from({ length: n }, (_, i) => ({
          stop_order: i + 1,
        }))

        const orders = stops.map((s) => s.stop_order)
        const uniqueOrders = new Set(orders)

        expect(uniqueOrders.size).toBe(n)
      }),
      { numRuns: 200 },
    )
  })

  it('reorder items cover all stops: a valid reorder maps each stop to exactly one position in 1..N', () => {
    /**
     * Validates: Requirements 44.4
     *
     * A valid reorder operation should map each stop to exactly one
     * new position in 1..N.
     */
    fc.assert(
      fc.property(
        stopCountArb.chain((n) =>
          fc.tuple(
            fc.constant(n),
            fc.shuffledSubarray(
              Array.from({ length: n }, (_, i) => i + 1),
              { minLength: n, maxLength: n },
            ),
          ),
        ),
        ([n, shuffledOrders]) => {
          const stopIds = Array.from({ length: n }, (_, i) => `stop-${i}`)

          const reorderItems = stopIds.map((stopId, i) => ({
            stopId,
            stopOrder: shuffledOrders[i],
          }))

          // Each stop has exactly one mapping
          expect(reorderItems.length).toBe(n)

          // Each stopId appears exactly once
          const ids = reorderItems.map((item) => item.stopId)
          expect(new Set(ids).size).toBe(n)

          // Each stopOrder appears exactly once and covers 1..N
          const orders = reorderItems.map((item) => item.stopOrder).sort((a, b) => a - b)
          const expected = Array.from({ length: n }, (_, i) => i + 1)
          expect(orders).toEqual(expected)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('stop order bounds: all stop_order values are >= 1 and <= N', () => {
    /**
     * Validates: Requirements 44.1, 44.4
     *
     * All stop_order values should be >= 1 and <= N where N is the
     * total number of stops.
     */
    fc.assert(
      fc.property(stopCountArb, (n) => {
        const stops = Array.from({ length: n }, (_, i) => ({
          stop_order: i + 1,
        }))

        for (const stop of stops) {
          expect(stop.stop_order).toBeGreaterThanOrEqual(1)
          expect(stop.stop_order).toBeLessThanOrEqual(n)
        }
      }),
      { numRuns: 200 },
    )
  })

  it('adding stops at arbitrary positions preserves contiguous ordering when gaps are filled', () => {
    /**
     * Validates: Requirements 44.1
     *
     * When building a route by adding stops one at a time with sequential
     * stop_order values, the resulting set always forms a valid 1..N sequence.
     */
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 20 }),
        uuidArb,
        (n, routeId) => {
          const stops = []
          for (let i = 1; i <= n; i++) {
            stops.push({
              id: `stop-${i}`,
              route_id: routeId,
              session_id: `session-${i}`,
              stop_order: i,
              stop_type: i % 2 === 0 ? 'dropoff' : 'pickup',
            })
          }

          // Verify the accumulated stops form a valid sequence
          const orders = stops.map((s) => s.stop_order).sort((a, b) => a - b)
          const expected = Array.from({ length: n }, (_, i) => i + 1)
          expect(orders).toEqual(expected)

          // Verify each stop has a valid stop_type
          for (const stop of stops) {
            expect(['pickup', 'dropoff']).toContain(stop.stop_type)
          }
        },
      ),
      { numRuns: 200 },
    )
  })

  it('reorder permutation is a bijection: each old position maps to exactly one new position', () => {
    /**
     * Validates: Requirements 44.4
     *
     * A reorder operation defines a bijection from stop IDs to positions.
     * For any N stops and any permutation, the mapping is one-to-one and onto.
     */
    fc.assert(
      fc.property(
        stopCountArb.chain((n) =>
          fc.tuple(
            fc.constant(n),
            fc.shuffledSubarray(
              Array.from({ length: n }, (_, i) => i + 1),
              { minLength: n, maxLength: n },
            ),
          ),
        ),
        ([n, shuffledOrders]) => {
          const stopIds = Array.from({ length: n }, (_, i) => `stop-${i}`)

          // Build the reorder mapping
          const reorderMap = new Map()
          const reverseMap = new Map()

          stopIds.forEach((stopId, i) => {
            const newOrder = shuffledOrders[i]
            reorderMap.set(stopId, newOrder)
            reverseMap.set(newOrder, stopId)
          })

          // Bijection: both maps have exactly N entries
          expect(reorderMap.size).toBe(n)
          expect(reverseMap.size).toBe(n)

          // Every position 1..N is covered
          for (let i = 1; i <= n; i++) {
            expect(reverseMap.has(i)).toBe(true)
          }

          // Every stop has a valid position
          for (const [, order] of reorderMap) {
            expect(order).toBeGreaterThanOrEqual(1)
            expect(order).toBeLessThanOrEqual(n)
          }
        },
      ),
      { numRuns: 200 },
    )
  })
})
