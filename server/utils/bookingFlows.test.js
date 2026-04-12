import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { BOOKING_FLOWS, isValidTransition } from './bookingFlows.js'

/**
 * Property 16: Status machine transition validity
 * Validates: Requirements 28.6
 *
 * For any booking flow type, any current status, and any attempted transition,
 * the transition should succeed if and only if the new status is in the allowed
 * transitions list for the current status. Invalid transitions should be rejected.
 */

const flowTypes = Object.keys(BOOKING_FLOWS)
const flowTypeArb = fc.constantFrom(...flowTypes)

describe('Property 16: Status machine transition validity', () => {
  it('valid transitions return true for any flow type and allowed next status', () => {
    // Build pairs of (flowType, currentStatus) that have defined transitions
    const validPairs = flowTypes.flatMap((ft) => {
      const flow = BOOKING_FLOWS[ft]
      return Object.keys(flow.transitions).map((status) => ({ ft, status }))
    })

    fc.assert(
      fc.property(
        fc.constantFrom(...validPairs),
        ({ ft, status }) => {
          const allowed = BOOKING_FLOWS[ft].transitions[status]
          for (const next of allowed) {
            expect(isValidTransition(ft, status, next)).toBe(true)
          }
        },
      ),
      { numRuns: 100 },
    )
  })

  it('invalid transitions return false for any flow type and disallowed next status', () => {
    const validPairs = flowTypes.flatMap((ft) => {
      const flow = BOOKING_FLOWS[ft]
      return Object.keys(flow.transitions).map((status) => ({ ft, status }))
    })

    fc.assert(
      fc.property(
        fc.constantFrom(...validPairs),
        fc.string({ minLength: 1, maxLength: 30 }),
        ({ ft, status }, randomStatus) => {
          const allowed = BOOKING_FLOWS[ft].transitions[status]
          if (!allowed.includes(randomStatus)) {
            expect(isValidTransition(ft, status, randomStatus)).toBe(false)
          }
        },
      ),
      { numRuns: 200 },
    )
  })

  it('unknown flow types always return false', () => {
    // Collect all statuses across all flows for realistic inputs
    const allStatuses = [...new Set(flowTypes.flatMap((ft) => BOOKING_FLOWS[ft].statuses))]

    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 30 }).filter((s) => !flowTypes.includes(s)),
        fc.constantFrom(...allStatuses),
        fc.constantFrom(...allStatuses),
        (unknownFlow, from, to) => {
          expect(isValidTransition(unknownFlow, from, to)).toBe(false)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('terminal statuses with no outgoing transitions reject all transitions', () => {
    const allStatuses = [...new Set(flowTypes.flatMap((ft) => BOOKING_FLOWS[ft].statuses))]
    // Add 'cancelled' since it appears in transitions values but not as a key
    allStatuses.push('cancelled')

    const terminalCases = flowTypes.flatMap((ft) => {
      const flow = BOOKING_FLOWS[ft]
      const terminalStatuses = flow.statuses.filter((s) => !flow.transitions[s])
      return terminalStatuses.map((s) => ({ ft, status: s }))
    })

    fc.assert(
      fc.property(
        fc.constantFrom(...terminalCases),
        fc.constantFrom(...allStatuses),
        ({ ft, status }, target) => {
          expect(isValidTransition(ft, status, target)).toBe(false)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('every status with defined transitions has at least one valid next status', () => {
    fc.assert(
      fc.property(flowTypeArb, (ft) => {
        const flow = BOOKING_FLOWS[ft]
        for (const [status, allowed] of Object.entries(flow.transitions)) {
          expect(allowed.length).toBeGreaterThan(0)
          // Verify at least one actually works
          expect(isValidTransition(ft, status, allowed[0])).toBe(true)
        }
      }),
      { numRuns: 100 },
    )
  })

  it('cancelled is always terminal — never appears as a transition source', () => {
    fc.assert(
      fc.property(flowTypeArb, (ft) => {
        const flow = BOOKING_FLOWS[ft]
        expect(flow.transitions).not.toHaveProperty('cancelled')
      }),
      { numRuns: 100 },
    )
  })

  it('all statuses reachable via transitions are listed in the flow statuses array', () => {
    fc.assert(
      fc.property(flowTypeArb, (ft) => {
        const flow = BOOKING_FLOWS[ft]
        const reachable = new Set()
        for (const targets of Object.values(flow.transitions)) {
          for (const t of targets) {
            // 'cancelled' is a special terminal status not listed in statuses arrays
            if (t !== 'cancelled') {
              reachable.add(t)
            }
          }
        }
        for (const status of reachable) {
          expect(flow.statuses).toContain(status)
        }
      }),
      { numRuns: 100 },
    )
  })
})
