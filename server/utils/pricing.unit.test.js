import { describe, it, expect } from 'vitest'
import {
  applyEarlyBookingDiscount,
  applyLateBookingDiscount,
  applyWeekdayDiscount,
  applyMultipleResourcesDiscount,
  applyMultipleBookingsDiscount,
  calculatePrice,
  calculateLateReturnFee,
} from './pricing.js'

// --- Individual discount functions ---

describe('applyEarlyBookingDiscount', () => {
  it('applies discount when daysBeforeSession >= minDaysBefore', () => {
    expect(applyEarlyBookingDiscount(1000, { minDaysBefore: 7, percentage: 10 }, 10)).toBe(900)
  })

  it('does not apply when daysBeforeSession < minDaysBefore', () => {
    expect(applyEarlyBookingDiscount(1000, { minDaysBefore: 7, percentage: 10 }, 3)).toBe(1000)
  })

  it('returns original price when discount is null', () => {
    expect(applyEarlyBookingDiscount(1000, null, 10)).toBe(1000)
  })

  it('applies 0% discount (no change)', () => {
    expect(applyEarlyBookingDiscount(1000, { minDaysBefore: 1, percentage: 0 }, 5)).toBe(1000)
  })

  it('applies 100% discount (free)', () => {
    expect(applyEarlyBookingDiscount(1000, { minDaysBefore: 1, percentage: 100 }, 5)).toBe(0)
  })
})

describe('applyLateBookingDiscount', () => {
  it('applies discount when hoursBeforeSession <= maxHoursBefore', () => {
    expect(applyLateBookingDiscount(1000, { maxHoursBefore: 24, percentage: 15 }, 12)).toBe(850)
  })

  it('does not apply when hoursBeforeSession > maxHoursBefore', () => {
    expect(applyLateBookingDiscount(1000, { maxHoursBefore: 24, percentage: 15 }, 48)).toBe(1000)
  })

  it('returns original price when discount is null', () => {
    expect(applyLateBookingDiscount(1000, null, 5)).toBe(1000)
  })
})

describe('applyWeekdayDiscount', () => {
  it('applies discount when weekday is in the list', () => {
    expect(applyWeekdayDiscount(1000, { weekdays: [1, 2, 3], percentage: 20 }, 2)).toBe(800)
  })

  it('does not apply when weekday is not in the list', () => {
    expect(applyWeekdayDiscount(1000, { weekdays: [1, 2, 3], percentage: 20 }, 5)).toBe(1000)
  })

  it('returns original price when discount is null', () => {
    expect(applyWeekdayDiscount(1000, null, 1)).toBe(1000)
  })
})

describe('applyMultipleResourcesDiscount', () => {
  it('applies discount when resourceCount >= minResources', () => {
    expect(applyMultipleResourcesDiscount(1000, { minResources: 3, percentage: 10 }, 5)).toBe(900)
  })

  it('does not apply when resourceCount < minResources', () => {
    expect(applyMultipleResourcesDiscount(1000, { minResources: 3, percentage: 10 }, 2)).toBe(1000)
  })

  it('returns original price when discount is null', () => {
    expect(applyMultipleResourcesDiscount(1000, null, 5)).toBe(1000)
  })
})

describe('applyMultipleBookingsDiscount', () => {
  it('applies discount when bookingCount >= minBookings', () => {
    expect(applyMultipleBookingsDiscount(1000, { minBookings: 5, percentage: 25 }, 10)).toBe(750)
  })

  it('does not apply when bookingCount < minBookings', () => {
    expect(applyMultipleBookingsDiscount(1000, { minBookings: 5, percentage: 25 }, 3)).toBe(1000)
  })

  it('returns original price when discount is null', () => {
    expect(applyMultipleBookingsDiscount(1000, null, 10)).toBe(1000)
  })
})

// --- calculatePrice ---

describe('calculatePrice', () => {
  it('returns basePrice when no discounts configured', () => {
    expect(calculatePrice({ basePrice: 5000 })).toBe(5000)
  })

  it('applies a single early booking discount', () => {
    const result = calculatePrice({
      basePrice: 1000,
      discounts: { earlyBooking: { minDaysBefore: 7, percentage: 10 } },
      dates: { daysBeforeSession: 14 },
    })
    expect(result).toBe(900)
  })

  it('applies a single late booking discount', () => {
    const result = calculatePrice({
      basePrice: 1000,
      discounts: { lateBooking: { maxHoursBefore: 24, percentage: 20 } },
      dates: { hoursBeforeSession: 12 },
    })
    expect(result).toBe(800)
  })

  it('early booking takes priority over late booking (mutual exclusivity)', () => {
    const result = calculatePrice({
      basePrice: 1000,
      discounts: {
        earlyBooking: { minDaysBefore: 7, percentage: 10 },
        lateBooking: { maxHoursBefore: 24, percentage: 20 },
      },
      dates: { daysBeforeSession: 14, hoursBeforeSession: 12 },
    })
    // Early discount applied: 1000 * 0.9 = 900 (late is skipped)
    expect(result).toBe(900)
  })

  it('applies all discounts in correct order', () => {
    const result = calculatePrice({
      basePrice: 10000,
      discounts: {
        earlyBooking: { minDaysBefore: 7, percentage: 10 },
        weekday: { weekdays: [1, 2, 3, 4, 5], percentage: 5 },
        multipleResources: { minResources: 2, percentage: 10 },
        multipleBookings: { minBookings: 3, percentage: 5 },
      },
      dates: { daysBeforeSession: 14, weekday: 3 },
      resourceCount: 3,
      bookingCount: 5,
    })
    // Step 1: early: 10000 * 0.9 = 9000
    // Step 2: weekday: 9000 * 0.95 = 8550
    // Step 3: multiRes: 8550 * 0.9 = 7695
    // Step 4: multiBook: 7695 * 0.95 = 7310.25
    expect(result).toBeCloseTo(7310.25, 2)
  })

  it('never returns negative', () => {
    expect(calculatePrice({ basePrice: 0 })).toBe(0)
  })

  it('handles zero base price with all discounts', () => {
    const result = calculatePrice({
      basePrice: 0,
      discounts: {
        earlyBooking: { minDaysBefore: 1, percentage: 50 },
        weekday: { weekdays: [1, 2, 3, 4, 5, 6, 7], percentage: 50 },
      },
      dates: { daysBeforeSession: 10, weekday: 1 },
    })
    expect(result).toBe(0)
  })

  it('handles 100% discount', () => {
    const result = calculatePrice({
      basePrice: 5000,
      discounts: { earlyBooking: { minDaysBefore: 1, percentage: 100 } },
      dates: { daysBeforeSession: 10 },
    })
    expect(result).toBe(0)
  })
})

// --- calculateLateReturnFee ---

describe('calculateLateReturnFee', () => {
  it('returns 0 when hoursOverdue <= graceHours', () => {
    expect(calculateLateReturnFee({ feeType: 'flat', feeAmount: 500, graceHours: 2, hoursOverdue: 1 })).toBe(0)
  })

  it('returns 0 when hoursOverdue equals graceHours', () => {
    expect(calculateLateReturnFee({ feeType: 'flat', feeAmount: 500, graceHours: 2, hoursOverdue: 2 })).toBe(0)
  })

  it('flat fee: returns feeAmount once past grace period', () => {
    expect(calculateLateReturnFee({ feeType: 'flat', feeAmount: 500, graceHours: 1, hoursOverdue: 5 })).toBe(500)
  })

  it('flat fee: same amount regardless of how much overdue', () => {
    const fee1 = calculateLateReturnFee({ feeType: 'flat', feeAmount: 500, graceHours: 0, hoursOverdue: 1 })
    const fee2 = calculateLateReturnFee({ feeType: 'flat', feeAmount: 500, graceHours: 0, hoursOverdue: 100 })
    expect(fee1).toBe(fee2)
  })

  it('per_hour fee: feeAmount * ceil(effectiveHours)', () => {
    // 5 overdue - 1 grace = 4 effective hours → 100 * 4 = 400
    expect(calculateLateReturnFee({ feeType: 'per_hour', feeAmount: 100, graceHours: 1, hoursOverdue: 5 })).toBe(400)
  })

  it('per_hour fee: ceils fractional hours', () => {
    // 3.5 overdue - 1 grace = 2.5 effective → ceil(2.5) = 3 → 100 * 3 = 300
    expect(calculateLateReturnFee({ feeType: 'per_hour', feeAmount: 100, graceHours: 1, hoursOverdue: 3.5 })).toBe(300)
  })

  it('per_day fee: feeAmount * ceil(effectiveHours / 24)', () => {
    // 49 overdue - 1 grace = 48 effective → ceil(48/24) = 2 → 200 * 2 = 400
    expect(calculateLateReturnFee({ feeType: 'per_day', feeAmount: 200, graceHours: 1, hoursOverdue: 49 })).toBe(400)
  })

  it('per_day fee: ceils partial days', () => {
    // 26 overdue - 1 grace = 25 effective → ceil(25/24) = 2 → 200 * 2 = 400
    expect(calculateLateReturnFee({ feeType: 'per_day', feeAmount: 200, graceHours: 1, hoursOverdue: 26 })).toBe(400)
  })

  it('returns 0 for unknown fee type', () => {
    expect(calculateLateReturnFee({ feeType: 'unknown', feeAmount: 500, graceHours: 0, hoursOverdue: 10 })).toBe(0)
  })

  it('defaults graceHours to 0 when not provided', () => {
    expect(calculateLateReturnFee({ feeType: 'flat', feeAmount: 500, hoursOverdue: 1 })).toBe(500)
  })
})
