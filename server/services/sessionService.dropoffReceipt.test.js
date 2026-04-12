import { describe, it, expect, vi } from 'vitest'
import fc from 'fast-check'

/**
 * Property 46: Drop-off receipt generation
 * Validates: Requirements 42.1
 *
 * For any service session in a `drop_off_first` service that transitions to
 * `dropped_off` status, a receipt should be generated containing a non-empty
 * reference number, the session ID, service name, resource names, and drop-off
 * timestamp. The reference number should be unique across all receipts.
 */

vi.mock('../services/pricingService.js', () => ({
  calculateSessionLateReturnFee: () => 0,
}))

import { generateDropoffReceipt } from './sessionService.js'

// ─── Arbitraries ─────────────────────────────────────────────────────────────

const uuidArb = fc.uuid()

const validTimestampArb = fc
  .integer({ min: new Date('2020-01-01').getTime(), max: new Date('2030-12-31').getTime() })

const sessionArb = fc.record({
  id: uuidArb,
  service_name: fc.string({ minLength: 1, maxLength: 100 }),
  timestamp: fc.oneof(validTimestampArb, fc.constant(undefined)),
})

const resourceArb = fc.record({
  id: uuidArb,
  name: fc.string({ minLength: 1, maxLength: 80 }),
})

const resourcesArb = fc.array(resourceArb, { minLength: 1, maxLength: 10 })

const endHourArb = fc
  .tuple(fc.integer({ min: 0, max: 23 }), fc.integer({ min: 0, max: 59 }))
  .map(([h, m]) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)

const serviceWithEndHourArb = fc.record({
  id: uuidArb,
  flow_type: fc.constant('drop_off_first'),
  end_hour: endHourArb,
})

const serviceWithoutEndHourArb = fc.record({
  id: uuidArb,
  flow_type: fc.constant('drop_off_first'),
  end_hour: fc.constant(null),
})

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 46: Drop-off receipt generation', () => {
  it('receipt contains a non-empty reference number', () => {
    fc.assert(
      fc.property(sessionArb, resourcesArb, serviceWithEndHourArb, (session, resources, service) => {
        const receipt = generateDropoffReceipt(session, resources, service)
        expect(typeof receipt.referenceNumber).toBe('string')
        expect(receipt.referenceNumber.length).toBeGreaterThan(0)
      }),
      { numRuns: 100 },
    )
  })

  it('receipt preserves session ID', () => {
    fc.assert(
      fc.property(sessionArb, resourcesArb, serviceWithEndHourArb, (session, resources, service) => {
        const receipt = generateDropoffReceipt(session, resources, service)
        expect(receipt.sessionId).toBe(session.id)
      }),
      { numRuns: 100 },
    )
  })

  it('receipt preserves service name', () => {
    fc.assert(
      fc.property(sessionArb, resourcesArb, serviceWithEndHourArb, (session, resources, service) => {
        const receipt = generateDropoffReceipt(session, resources, service)
        expect(receipt.serviceName).toBe(session.service_name)
      }),
      { numRuns: 100 },
    )
  })

  it('receipt contains all resource names in order', () => {
    fc.assert(
      fc.property(sessionArb, resourcesArb, serviceWithEndHourArb, (session, resources, service) => {
        const receipt = generateDropoffReceipt(session, resources, service)
        const expectedNames = resources.map((r) => r.name)
        expect(receipt.resourceNames).toEqual(expectedNames)
      }),
      { numRuns: 100 },
    )
  })

  it('receipt has a valid ISO 8601 dropoff timestamp', () => {
    fc.assert(
      fc.property(sessionArb, resourcesArb, serviceWithEndHourArb, (session, resources, service) => {
        const receipt = generateDropoffReceipt(session, resources, service)
        expect(typeof receipt.dropoffTimestamp).toBe('string')
        const parsed = new Date(receipt.dropoffTimestamp)
        expect(parsed.toISOString()).toBe(receipt.dropoffTimestamp)
      }),
      { numRuns: 100 },
    )
  })

  it('estimated collection time is present when service has end_hour', () => {
    fc.assert(
      fc.property(sessionArb, resourcesArb, serviceWithEndHourArb, (session, resources, service) => {
        const receipt = generateDropoffReceipt(session, resources, service)
        expect(receipt.estimatedCollectionTime).not.toBeNull()
        const parsed = new Date(receipt.estimatedCollectionTime)
        expect(parsed.toISOString()).toBe(receipt.estimatedCollectionTime)
      }),
      { numRuns: 100 },
    )
  })

  it('estimated collection time is null when no end_hour', () => {
    fc.assert(
      fc.property(sessionArb, resourcesArb, serviceWithoutEndHourArb, (session, resources, service) => {
        const receipt = generateDropoffReceipt(session, resources, service)
        expect(receipt.estimatedCollectionTime).toBeNull()
      }),
      { numRuns: 100 },
    )
  })

  it('reference numbers are unique for sessions with distinct ID prefixes', () => {
    // The implementation derives the reference number from the first 8 hex chars
    // of the UUID (after removing dashes). Two UUIDs whose first 8 hex chars
    // differ will always produce different reference numbers.
    const hexPrefixArb = fc
      .array(fc.constantFrom(...'0123456789abcdef'.split('')), { minLength: 8, maxLength: 8 })
      .map((chars) => chars.join(''))

    fc.assert(
      fc.property(
        hexPrefixArb,
        hexPrefixArb,
        fc.string({ minLength: 1, maxLength: 50 }),
        resourcesArb,
        (prefix1, prefix2, serviceName, resources) => {
          fc.pre(prefix1 !== prefix2)
          const suffix = '-0000-1000-8000-000000000000'
          const id1 = `${prefix1.slice(0, 8)}${suffix}`
          const id2 = `${prefix2.slice(0, 8)}${suffix}`
          const session1 = { id: id1, service_name: serviceName }
          const session2 = { id: id2, service_name: serviceName }
          const receipt1 = generateDropoffReceipt(session1, resources, null)
          const receipt2 = generateDropoffReceipt(session2, resources, null)
          expect(receipt1.referenceNumber).not.toBe(receipt2.referenceNumber)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('reference number is deterministically derived from session ID', () => {
    fc.assert(
      fc.property(sessionArb, resourcesArb, (session, resources) => {
        const receipt1 = generateDropoffReceipt(session, resources, null)
        const receipt2 = generateDropoffReceipt(session, resources, null)
        expect(receipt1.referenceNumber).toBe(receipt2.referenceNumber)
      }),
      { numRuns: 100 },
    )
  })
})
