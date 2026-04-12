/**
 * Property-based tests for pricing utility functions.
 *
 * Property 10: Pricing calculation with ordered discounts
 * For any service configuration (with any combination of the 5 discount types enabled),
 * any set of booking dates, and any set of resources, the calculated total price should
 * equal the base price with discounts applied in the correct order
 * (early/late booking → weekday → multiple resources → multiple bookings),
 * and the result should never be negative.
 *
 * Property 44: Late return fee calculation correctness
 * For any bidirectional service session that transitions to overdue status,
 * the calculated late fee should equal: for flat fee type, the configured flat amount;
 * for per_hour fee type, the configured hourly rate multiplied by the number of hours
 * past the grace period (ceiling); for per_day fee type, the configured daily rate
 * multiplied by the number of days past the grace period (ceiling of hours/24).
 * The late fee should never be negative.
 */

import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import {
  applyEarlyBookingDiscount,
  applyLateBookingDiscount,
  applyWeekdayDiscount,
  applyMultipleResourcesDiscount,
  applyMultipleBookingsDiscount,
  calculatePrice,
  calculateLateReturnFee,
} from './pricing.js'

// --- Arbitraries ---

const percentageArb = fc.integer({ min: 0, max: 100 })

const earlyBookingArb = fc.record({
  minDaysBefore: fc.integer({ min: 1, max: 60 }),
  percentage: percentageArb,
})

const lateBookingArb = fc.record({
  maxHoursBefore: fc.integer({ min: 1, max: 72 }),
  percentage: percentageArb,
})

const weekdayArb = fc.record({
  weekdays: fc.subarray([1, 2, 3, 4, 5, 6, 7], { minLength: 1 }),
  percentage: percentageArb,
})

const multipleResourcesArb = fc.record({
  minResources: fc.integer({ min: 2, max: 10 }),
  percentage: percentageArb,
})

const multipleBookingsArb = fc.record({
  minBookings: fc.integer({ min: 2, max: 20 }),
  percentage: percentageArb,
})

// Feature: toimi-nuxt-rebuild, Property 10: Pricing calculation with ordered discounts
describe('Property 10: Pricing calculation with ordered discounts', () => {
  /**
   * Validates: Requirements 9.2, 10.2, 29.6
   */

  it('result is always >= 0 for any combination of discounts and inputs', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),
        fc.option(earlyBookingArb, { nil: undefined }),
        fc.option(lateBookingArb, { nil: undefined }),
        fc.option(weekdayArb, { nil: undefined }),
        fc.option(multipleResourcesArb, { nil: undefined }),
        fc.option(multipleBookingsArb, { nil: undefined }),
        fc.integer({ min: 0, max: 90 }),
        fc.integer({ min: 0, max: 168 }),
        fc.integer({ min: 1, max: 7 }),
        fc.integer({ min: 1, max: 15 }),
        fc.integer({ min: 1, max: 30 }),
        (basePrice, early, late, weekday, multiRes, multiBook, daysBefore, hoursBefore, wd, resCnt, bookCnt) => {
          const result = calculatePrice({
            basePrice,
            discounts: {
              earlyBooking: early,
              lateBooking: late,
              weekday,
              multipleResources: multiRes,
              multipleBookings: multiBook,
            },
            dates: { daysBeforeSession: daysBefore, hoursBeforeSession: hoursBefore, weekday: wd },
            resourceCount: resCnt,
            bookingCount: bookCnt,
          })
          expect(result).toBeGreaterThanOrEqual(0)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('discounts are applied in the correct order (manual step-by-step verification)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 100, max: 50000 }),
        fc.option(earlyBookingArb, { nil: undefined }),
        fc.option(lateBookingArb, { nil: undefined }),
        fc.option(weekdayArb, { nil: undefined }),
        fc.option(multipleResourcesArb, { nil: undefined }),
        fc.option(multipleBookingsArb, { nil: undefined }),
        fc.integer({ min: 0, max: 90 }),
        fc.integer({ min: 0, max: 168 }),
        fc.integer({ min: 1, max: 7 }),
        fc.integer({ min: 1, max: 15 }),
        fc.integer({ min: 1, max: 30 }),
        (basePrice, early, late, weekday, multiRes, multiBook, daysBefore, hoursBefore, wd, resCnt, bookCnt) => {
          let expected = basePrice

          // Step 1: Early or late booking (early config takes priority when both present)
          // The code checks: if earlyBooking config exists AND daysBeforeSession != null → enter early branch
          // The else-if for late only runs if the early branch was NOT entered
          if (early) {
            expected = applyEarlyBookingDiscount(expected, early, daysBefore)
          } else if (late) {
            expected = applyLateBookingDiscount(expected, late, hoursBefore)
          }

          // Step 2: Weekday discount
          if (weekday) {
            expected = applyWeekdayDiscount(expected, weekday, wd)
          }

          // Step 3: Multiple resources discount
          if (multiRes) {
            expected = applyMultipleResourcesDiscount(expected, multiRes, resCnt)
          }

          // Step 4: Multiple bookings discount
          if (multiBook) {
            expected = applyMultipleBookingsDiscount(expected, multiBook, bookCnt)
          }

          expected = Math.max(0, expected)

          const result = calculatePrice({
            basePrice,
            discounts: {
              earlyBooking: early,
              lateBooking: late,
              weekday,
              multipleResources: multiRes,
              multipleBookings: multiBook,
            },
            dates: { daysBeforeSession: daysBefore, hoursBeforeSession: hoursBefore, weekday: wd },
            resourceCount: resCnt,
            bookingCount: bookCnt,
          })

          expect(result).toBeCloseTo(expected, 10)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('early and late booking discounts are mutually exclusive (early takes priority)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1000, max: 50000 }),
        earlyBookingArb.filter((e) => e.percentage > 0),
        lateBookingArb.filter((l) => l.percentage > 0),
        (basePrice, early, late) => {
          // Set daysBefore high enough to trigger early, hoursBefore low enough to trigger late
          const daysBefore = early.minDaysBefore + 5
          const hoursBefore = Math.max(0, late.maxHoursBefore - 1)

          const result = calculatePrice({
            basePrice,
            discounts: { earlyBooking: early, lateBooking: late },
            dates: { daysBeforeSession: daysBefore, hoursBeforeSession: hoursBefore },
          })

          // Should match early booking discount only
          const expectedWithEarly = Math.max(0, basePrice * (1 - early.percentage / 100))
          expect(result).toBeCloseTo(expectedWithEarly, 10)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('when no discounts are configured, result equals basePrice', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),
        (basePrice) => {
          const result = calculatePrice({ basePrice })
          expect(result).toBe(Math.max(0, basePrice))
        },
      ),
      { numRuns: 100 },
    )
  })

  it('each discount reduces or maintains the price (never increases) when percentage is 0-100', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),
        percentageArb,
        fc.integer({ min: 0, max: 90 }),
        (price, pct, daysBefore) => {
          const discount = { minDaysBefore: 1, percentage: pct }
          const after = applyEarlyBookingDiscount(price, discount, daysBefore)
          expect(after).toBeLessThanOrEqual(price)
        },
      ),
      { numRuns: 100 },
    )

    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),
        percentageArb,
        fc.integer({ min: 0, max: 168 }),
        (price, pct, hoursBefore) => {
          const discount = { maxHoursBefore: 200, percentage: pct }
          const after = applyLateBookingDiscount(price, discount, hoursBefore)
          expect(after).toBeLessThanOrEqual(price)
        },
      ),
      { numRuns: 100 },
    )

    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),
        percentageArb,
        fc.integer({ min: 1, max: 7 }),
        (price, pct, wd) => {
          const discount = { weekdays: [1, 2, 3, 4, 5, 6, 7], percentage: pct }
          const after = applyWeekdayDiscount(price, discount, wd)
          expect(after).toBeLessThanOrEqual(price)
        },
      ),
      { numRuns: 100 },
    )

    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),
        percentageArb,
        fc.integer({ min: 1, max: 15 }),
        (price, pct, count) => {
          const discount = { minResources: 1, percentage: pct }
          const after = applyMultipleResourcesDiscount(price, discount, count)
          expect(after).toBeLessThanOrEqual(price)
        },
      ),
      { numRuns: 100 },
    )

    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 100000 }),
        percentageArb,
        fc.integer({ min: 1, max: 30 }),
        (price, pct, count) => {
          const discount = { minBookings: 1, percentage: pct }
          const after = applyMultipleBookingsDiscount(price, discount, count)
          expect(after).toBeLessThanOrEqual(price)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('round-trip: computing price then verifying each discount was applied correctly produces consistent results', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 100, max: 50000 }),
        earlyBookingArb,
        weekdayArb,
        multipleResourcesArb,
        multipleBookingsArb,
        fc.integer({ min: 1, max: 7 }),
        fc.integer({ min: 1, max: 15 }),
        fc.integer({ min: 1, max: 30 }),
        (basePrice, early, weekday, multiRes, multiBook, wd, resCnt, bookCnt) => {
          const daysBefore = early.minDaysBefore + 10 // ensure early triggers

          const result = calculatePrice({
            basePrice,
            discounts: {
              earlyBooking: early,
              weekday,
              multipleResources: multiRes,
              multipleBookings: multiBook,
            },
            dates: { daysBeforeSession: daysBefore, weekday: wd },
            resourceCount: resCnt,
            bookingCount: bookCnt,
          })

          // Recompute step by step
          let price = basePrice
          price = applyEarlyBookingDiscount(price, early, daysBefore)
          price = applyWeekdayDiscount(price, weekday, wd)
          price = applyMultipleResourcesDiscount(price, multiRes, resCnt)
          price = applyMultipleBookingsDiscount(price, multiBook, bookCnt)
          price = Math.max(0, price)

          expect(result).toBeCloseTo(price, 10)
        },
      ),
      { numRuns: 100 },
    )
  })
})

// Feature: toimi-nuxt-rebuild, Property 44: Late return fee calculation correctness
describe('Property 44: Late return fee calculation correctness', () => {
  /**
   * Validates: Requirements 43.1, 43.2
   */

  const feeTypeArb = fc.constantFrom('flat', 'per_hour', 'per_day')
  const feeAmountArb = fc.integer({ min: 0, max: 10000 })
  const graceHoursArb = fc.integer({ min: 0, max: 48 })
  const hoursOverdueArb = fc.integer({ min: 0, max: 720 }) // up to 30 days

  it('fee is always >= 0', () => {
    fc.assert(
      fc.property(
        feeTypeArb,
        feeAmountArb,
        graceHoursArb,
        hoursOverdueArb,
        (feeType, feeAmount, graceHours, hoursOverdue) => {
          const fee = calculateLateReturnFee({ feeType, feeAmount, graceHours, hoursOverdue })
          expect(fee).toBeGreaterThanOrEqual(0)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('when hoursOverdue <= graceHours, fee is 0', () => {
    fc.assert(
      fc.property(
        feeTypeArb,
        feeAmountArb,
        fc.integer({ min: 1, max: 100 }),
        (feeType, feeAmount, graceHours) => {
          // hoursOverdue <= graceHours
          const hoursOverdue = fc.sample(fc.integer({ min: 0, max: graceHours }), 1)[0]
          const fee = calculateLateReturnFee({ feeType, feeAmount, graceHours, hoursOverdue })
          expect(fee).toBe(0)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('flat fee: always equals feeAmount regardless of time overdue (once past grace)', () => {
    fc.assert(
      fc.property(
        feeAmountArb,
        graceHoursArb,
        fc.integer({ min: 1, max: 720 }),
        (feeAmount, graceHours, extraHours) => {
          const hoursOverdue = graceHours + extraHours
          const fee = calculateLateReturnFee({ feeType: 'flat', feeAmount, graceHours, hoursOverdue })
          expect(fee).toBe(Math.max(0, feeAmount))
        },
      ),
      { numRuns: 100 },
    )
  })

  it('per_hour fee: equals feeAmount * ceil(effectiveHours)', () => {
    fc.assert(
      fc.property(
        feeAmountArb,
        graceHoursArb,
        fc.double({ min: 0.01, max: 720, noNaN: true, noDefaultInfinity: true }),
        (feeAmount, graceHours, extraHours) => {
          const hoursOverdue = graceHours + extraHours
          const effectiveHours = hoursOverdue - graceHours
          const expected = Math.max(0, feeAmount * Math.ceil(effectiveHours))
          const fee = calculateLateReturnFee({ feeType: 'per_hour', feeAmount, graceHours, hoursOverdue })
          expect(fee).toBe(expected)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('per_day fee: equals feeAmount * ceil(effectiveHours / 24)', () => {
    fc.assert(
      fc.property(
        feeAmountArb,
        graceHoursArb,
        fc.double({ min: 0.01, max: 720, noNaN: true, noDefaultInfinity: true }),
        (feeAmount, graceHours, extraHours) => {
          const hoursOverdue = graceHours + extraHours
          const effectiveHours = hoursOverdue - graceHours
          const expected = Math.max(0, feeAmount * Math.ceil(effectiveHours / 24))
          const fee = calculateLateReturnFee({ feeType: 'per_day', feeAmount, graceHours, hoursOverdue })
          expect(fee).toBe(expected)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('unknown fee types return 0', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 20 }).filter((s) => !['flat', 'per_hour', 'per_day'].includes(s)),
        feeAmountArb,
        graceHoursArb,
        fc.integer({ min: 1, max: 720 }),
        (feeType, feeAmount, graceHours, extraHours) => {
          const hoursOverdue = graceHours + extraHours
          const fee = calculateLateReturnFee({ feeType, feeAmount, graceHours, hoursOverdue })
          expect(fee).toBe(0)
        },
      ),
      { numRuns: 100 },
    )
  })
})
