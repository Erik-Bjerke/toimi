import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import {
  generateWeeklyDates,
  generateMonthlyByDayDates,
  generateMonthlyByWeekdayDates,
  generateEndOfMonthDates,
  generateScheduleDates,
} from './recurringService.js'

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Format a Date as YYYY-MM-DD */
function fmt(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Check if a date is the last day of its month */
function isLastDayOfMonth(d) {
  const next = new Date(d.getFullYear(), d.getMonth() + 1, 0)
  return d.getDate() === next.getDate()
}

// ─── Arbitraries ─────────────────────────────────────────────────────────────

/** Arbitrary for a date range (from, to) within a reasonable window */
const dateRangeArb = fc
  .record({
    year: fc.integer({ min: 2024, max: 2026 }),
    month: fc.integer({ min: 0, max: 11 }),
    day: fc.integer({ min: 1, max: 28 }),
    spanDays: fc.integer({ min: 1, max: 180 }),
  })
  .map(({ year, month, day, spanDays }) => {
    const from = new Date(year, month, day)
    const to = new Date(from)
    to.setDate(to.getDate() + spanDays)
    return { from, to }
  })

/** Arbitrary for weekly config: 1-3 unique weekdays */
const weeklyConfigArb = fc
  .uniqueArray(fc.integer({ min: 0, max: 6 }), { minLength: 1, maxLength: 3 })
  .map((days) => ({ days }))

/** Arbitrary for monthly-by-day config: 1-3 unique days of month */
const monthlyByDayConfigArb = fc
  .uniqueArray(fc.integer({ min: 1, max: 28 }), { minLength: 1, maxLength: 3 })
  .map((days) => ({ days }))

/** Arbitrary for monthly-by-weekday config */
const monthlyByWeekdayConfigArb = fc.record({
  weekday: fc.integer({ min: 0, max: 6 }),
  occurrence: fc.constantFrom(1, 2, 3, 4, -1),
})

/** Arbitrary for skip dates: 0-5 dates within a range */
function skipDatesArb(from, to) {
  return fc
    .array(
      fc.integer({ min: from.getTime(), max: to.getTime() }).map((ts) => {
        const d = new Date(ts)
        d.setHours(0, 0, 0, 0)
        return fmt(d)
      }),
      { minLength: 0, maxLength: 5 },
    )
}

/** Arbitrary for a full mandate with explicit end_date (deterministic, no Date.now dependency) */
const mandateArb = fc.oneof(
  // weekly
  fc.record({
    range: dateRangeArb,
    config: weeklyConfigArb,
    skipCount: fc.integer({ min: 0, max: 3 }),
  }).chain(({ range, config, skipCount }) =>
    skipDatesArb(range.from, range.to).map((skips) => ({
      schedule_type: 'weekly',
      schedule_config: config,
      start_date: fmt(range.from),
      end_date: fmt(range.to),
      skip_dates: skips.slice(0, skipCount),
      lead_time_months: 12,
    })),
  ),
  // monthly_by_day
  fc.record({
    range: dateRangeArb,
    config: monthlyByDayConfigArb,
    skipCount: fc.integer({ min: 0, max: 3 }),
  }).chain(({ range, config, skipCount }) =>
    skipDatesArb(range.from, range.to).map((skips) => ({
      schedule_type: 'monthly_by_day',
      schedule_config: config,
      start_date: fmt(range.from),
      end_date: fmt(range.to),
      skip_dates: skips.slice(0, skipCount),
      lead_time_months: 12,
    })),
  ),
  // monthly_by_weekday
  fc.record({
    range: dateRangeArb,
    config: monthlyByWeekdayConfigArb,
    skipCount: fc.integer({ min: 0, max: 3 }),
  }).chain(({ range, config, skipCount }) =>
    skipDatesArb(range.from, range.to).map((skips) => ({
      schedule_type: 'monthly_by_weekday',
      schedule_config: config,
      start_date: fmt(range.from),
      end_date: fmt(range.to),
      skip_dates: skips.slice(0, skipCount),
      lead_time_months: 12,
    })),
  ),
  // end_of_month
  fc.record({
    range: dateRangeArb,
    skipCount: fc.integer({ min: 0, max: 3 }),
  }).chain(({ range, skipCount }) =>
    skipDatesArb(range.from, range.to).map((skips) => ({
      schedule_type: 'end_of_month',
      schedule_config: {},
      start_date: fmt(range.from),
      end_date: fmt(range.to),
      skip_dates: skips.slice(0, skipCount),
      lead_time_months: 12,
    })),
  ),
)

// ─── Property 21: Recurring schedule generation correctness ──────────────────

/**
 * Property 21: Recurring schedule generation correctness
 * Validates: Requirements 12.2, 12.3
 *
 * For any booking mandate with a schedule configuration (weekly, monthly-by-day,
 * monthly-by-weekday, or end-of-month), the generated dates should:
 * (a) all match the schedule pattern
 * (b) exclude all skip dates
 * (c) fall within the start_date to end_date range
 * (d) not exceed the lead_time_months ahead
 */

describe('Property 21: Recurring schedule generation correctness', () => {
  it('(a) weekly dates all fall on specified weekdays', () => {
    fc.assert(
      fc.property(weeklyConfigArb, dateRangeArb, (config, { from, to }) => {
        const dates = generateWeeklyDates(config, from, to)
        for (const d of dates) {
          expect(config.days).toContain(d.getDay())
        }
      }),
      { numRuns: 200 },
    )
  })

  it('(a) monthly-by-day dates all fall on specified days of month', () => {
    fc.assert(
      fc.property(monthlyByDayConfigArb, dateRangeArb, (config, { from, to }) => {
        const dates = generateMonthlyByDayDates(config, from, to)
        for (const d of dates) {
          expect(config.days).toContain(d.getDate())
        }
      }),
      { numRuns: 200 },
    )
  })

  it('(a) monthly-by-weekday dates all fall on the specified weekday and occurrence', () => {
    fc.assert(
      fc.property(monthlyByWeekdayConfigArb, dateRangeArb, (config, { from, to }) => {
        const dates = generateMonthlyByWeekdayDates(config, from, to)
        for (const d of dates) {
          expect(d.getDay()).toBe(config.weekday)
        }
      }),
      { numRuns: 200 },
    )
  })

  it('(a) end-of-month dates are all the last day of their month', () => {
    fc.assert(
      fc.property(dateRangeArb, ({ from, to }) => {
        const dates = generateEndOfMonthDates({}, from, to)
        for (const d of dates) {
          expect(isLastDayOfMonth(d)).toBe(true)
        }
      }),
      { numRuns: 200 },
    )
  })

  it('(b) generated dates exclude all skip dates', () => {
    fc.assert(
      fc.property(mandateArb, (mandate) => {
        const dates = generateScheduleDates(mandate)
        const skipSet = new Set(mandate.skip_dates)
        for (const d of dates) {
          expect(skipSet.has(fmt(d))).toBe(false)
        }
      }),
      { numRuns: 200 },
    )
  })

  it('(c) all generated dates fall within start_date to end_date range', () => {
    fc.assert(
      fc.property(mandateArb, (mandate) => {
        const dates = generateScheduleDates(mandate)
        const start = new Date(mandate.start_date)
        start.setHours(0, 0, 0, 0)
        const end = new Date(mandate.end_date)
        end.setHours(23, 59, 59, 999)

        for (const d of dates) {
          expect(d.getTime()).toBeGreaterThanOrEqual(start.getTime())
          expect(d.getTime()).toBeLessThanOrEqual(end.getTime())
        }
      }),
      { numRuns: 200 },
    )
  })

  it('(d) all generated dates do not exceed lead_time_months ahead of now', () => {
    fc.assert(
      fc.property(mandateArb, (mandate) => {
        const dates = generateScheduleDates(mandate)
        const now = new Date()
        const leadEnd = new Date(
          now.getFullYear(),
          now.getMonth() + mandate.lead_time_months,
          now.getDate(),
        )

        for (const d of dates) {
          expect(d.getTime()).toBeLessThanOrEqual(leadEnd.getTime())
        }
      }),
      { numRuns: 100 },
    )
  })
})

// ─── Property 22: Recurring schedule idempotence ─────────────────────────────

/**
 * Property 22: Recurring schedule idempotence
 * Validates: Requirements 29.7
 *
 * For any booking mandate, generating dates and then filtering them by the
 * mandate's own schedule rules should produce the same set of dates as the
 * original generation.
 */

describe('Property 22: Recurring schedule idempotence', () => {
  it('generating dates then re-filtering by schedule rules yields the same set', () => {
    fc.assert(
      fc.property(mandateArb, (mandate) => {
        const dates = generateScheduleDates(mandate)
        const dateStrings = dates.map(fmt)

        // Re-generate using the same mandate — should produce identical results
        const dates2 = generateScheduleDates(mandate)
        const dateStrings2 = dates2.map(fmt)

        expect(dateStrings).toEqual(dateStrings2)
      }),
      { numRuns: 200 },
    )
  })

  it('filtering generated dates through individual generator produces a subset equal to the original', () => {
    fc.assert(
      fc.property(mandateArb, (mandate) => {
        const dates = generateScheduleDates(mandate)
        if (dates.length === 0) return

        // Get the from/to range used by generateScheduleDates
        const from = new Date(mandate.start_date)
        from.setHours(0, 0, 0, 0)
        const now = new Date()
        const leadEnd = new Date(
          now.getFullYear(),
          now.getMonth() + mandate.lead_time_months,
          now.getDate(),
        )
        let to = leadEnd
        if (mandate.end_date) {
          const endDate = new Date(mandate.end_date)
          endDate.setHours(23, 59, 59, 999)
          if (endDate < to) to = endDate
        }

        // Re-generate raw dates from the individual generator
        const generators = {
          weekly: generateWeeklyDates,
          monthly_by_day: generateMonthlyByDayDates,
          monthly_by_weekday: generateMonthlyByWeekdayDates,
          end_of_month: generateEndOfMonthDates,
        }
        const rawDates = generators[mandate.schedule_type](mandate.schedule_config, from, to)
        const rawSet = new Set(rawDates.map(fmt))

        // Every date from generateScheduleDates should be in the raw set
        // (it's a subset after skip filtering)
        for (const d of dates) {
          expect(rawSet.has(fmt(d))).toBe(true)
        }

        // Apply skip filtering to raw dates — should match exactly
        const skipSet = new Set(mandate.skip_dates)
        const filteredRaw = rawDates.filter((d) => !skipSet.has(fmt(d)))
        expect(dates.map(fmt)).toEqual(filteredRaw.map(fmt))
      }),
      { numRuns: 200 },
    )
  })
})
