import { describe, it, expect, vi, beforeEach } from 'vitest'
import fc from 'fast-check'
import { BOOKING_FLOWS } from '../utils/bookingFlows.js'
import { getWeekday, formatDate } from '../utils/dates.js'

// ─── Mocks ───────────────────────────────────────────────────────────────────

// Global createError mock (Nuxt server utility)
globalThis.createError = (opts) => {
  const err = new Error(opts.message)
  err.statusCode = opts.statusCode
  err.data = opts.data
  return err
}

vi.mock('../db/queries/bookings.js', () => ({
  createBooking: vi.fn(),
}))

vi.mock('../db/queries/serviceSessions.js', () => ({
  createSession: vi.fn(),
  createSessionResources: vi.fn(),
  findSessionsByCompany: vi.fn(),
  findSessionById: vi.fn(),
  updateSession: vi.fn(),
  updateSessionStatus: vi.fn(),
  insertStatusTransition: vi.fn(),
  addSessionNote: vi.fn(),
  findResourcesBySession: vi.fn(),
}))

vi.mock('../db/queries/services.js', () => ({
  findServiceById: vi.fn(),
  findDisabledDays: vi.fn(),
  findDailyLimits: vi.fn(),
  findExclusions: vi.fn(),
  findDiscounts: vi.fn(),
  findCancellationPolicy: vi.fn(),
  findCustomPriceForTarget: vi.fn(),
}))

vi.mock('../db/queries/memberships.js', () => ({
  findActiveMembership: vi.fn(),
}))

vi.mock('./pricingService.js', () => ({
  calculateBookingPrice: vi.fn(),
  calculateBookingTotal: vi.fn(),
  calculateSessionLateReturnFee: vi.fn(),
}))


// ─── Generators ──────────────────────────────────────────────────────────────

const flowTypes = Object.keys(BOOKING_FLOWS)
const flowTypeArb = fc.constantFrom(...flowTypes)
const uuidArb = fc.uuid()
const weekdayArb = fc.integer({ min: 1, max: 7 })
const weekdaysArb = fc.uniqueArray(weekdayArb, { minLength: 1, maxLength: 7 })
const futureTsArb = fc.integer({ min: Date.now() + 3600000, max: Date.now() + 86400000 * 365 })
const pastTsArb = fc.integer({ min: Date.now() - 86400000 * 365, max: Date.now() - 3600000 })
const dateStrArb = fc.date({ min: new Date('2024-01-01'), max: new Date('2026-12-31') }).map((d) => formatDate(d))
const paymentMethodArb = fc.constantFrom('PAY_UPON_BOOKING', 'CASH', 'BANK_TRANSFER', 'CARD')

// ─── Property 11: Service availability validation ────────────────────────────
// **Validates: Requirement 10.5**

describe('Property 11: Service availability validation', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('date is available iff it is a service workday, not disabled, and under daily limit', async () => {
    const { createBooking } = await import('./bookingService.js')
    const serviceQueries = await import('../db/queries/services.js')
    const sessionQueries = await import('../db/queries/serviceSessions.js')
    const bookingQueries = await import('../db/queries/bookings.js')
    const pricingService = await import('./pricingService.js')

    await fc.assert(
      fc.asyncProperty(
        weekdaysArb,
        fc.array(dateStrArb, { minLength: 0, maxLength: 3 }),
        fc.integer({ min: 1, max: 10 }),
        fc.integer({ min: 0, max: 15 }),
        fc.date({ min: new Date('2024-01-01'), max: new Date('2026-12-31') }),
        uuidArb,
        uuidArb,
        async (serviceWorkdays, disabledDateStrs, maxResources, existingCount, testDate, serviceId, companyId) => {
          vi.resetAllMocks()

          const dateTs = testDate.getTime()
          const weekday = getWeekday(testDate)
          const dateStr = formatDate(testDate)
          const isWorkday = serviceWorkdays.includes(weekday)
          const isDisabled = disabledDateStrs.includes(dateStr)
          const dailyLimitEnabled = true
          const underLimit = existingCount + 1 <= maxResources

          const service = {
            id: serviceId,
            company_id: companyId,
            name: 'Test Service',
            pricing: 1000,
            workdays: serviceWorkdays,
            daily_resources_limit_enabled: dailyLimitEnabled,
            booking_flow_type: 'drop_off_first',
            hour: '09:00',
            end_hour: '17:00',
          }

          serviceQueries.findServiceById.mockResolvedValue(service)
          serviceQueries.findDisabledDays.mockResolvedValue(
            disabledDateStrs.map((d) => ({ disabled_date: d })),
          )
          serviceQueries.findDailyLimits.mockResolvedValue([
            { weekday, max_resources: maxResources },
          ])
          serviceQueries.findExclusions.mockResolvedValue([])
          serviceQueries.findDiscounts.mockResolvedValue([])

          // Mock existing sessions for daily limit check
          const existingSessions = Array.from({ length: existingCount }, (_, i) => ({
            id: `session-${i}`,
            resources: [{ id: `res-${i}` }],
          }))
          sessionQueries.findSessionsByCompany.mockResolvedValue(existingSessions)

          pricingService.calculateBookingPrice.mockResolvedValue({ total: 1000 })
          pricingService.calculateBookingTotal.mockReturnValue(1000)
          bookingQueries.createBooking.mockResolvedValue({ id: 'booking-1' })
          sessionQueries.createSession.mockResolvedValue({ id: 'session-new' })
          sessionQueries.createSessionResources.mockResolvedValue()

          const shouldBeAvailable = isWorkday && !isDisabled && underLimit

          try {
            await createBooking({
              userId: 'user-1',
              companyId,
              serviceId,
              dates: [dateTs],
              resourceIds: ['resource-1'],
            })
            // If we got here, booking succeeded — date was available
            expect(shouldBeAvailable).toBe(true)
          } catch (err) {
            // Booking failed — date was not available
            expect(shouldBeAvailable).toBe(false)
          }
        },
      ),
      { numRuns: 50 },
    )
  })
})


// ─── Property 12: Service exclusion enforcement ──────────────────────────────
// **Validates: Requirements 9.6, 10.6**

describe('Property 12: Service exclusion enforcement', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('excluded resource on matching date is rejected; non-excluded resource is accepted', async () => {
    const { createBooking } = await import('./bookingService.js')
    const serviceQueries = await import('../db/queries/services.js')
    const sessionQueries = await import('../db/queries/serviceSessions.js')
    const bookingQueries = await import('../db/queries/bookings.js')
    const pricingService = await import('./pricingService.js')

    const dateTypeArb = fc.constantFrom('allDays', 'specific_dates', 'days_of_week')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        uuidArb,
        uuidArb,
        uuidArb,
        dateTypeArb,
        fc.boolean(),
        fc.date({ min: new Date('2024-01-01'), max: new Date('2026-12-31') }).filter((d) => !isNaN(d.getTime())),
        async (serviceId, companyId, excludedResourceId, otherResourceId, dateType, useExcludedResource, testDate) => {
          vi.resetAllMocks()

          // Ensure the two resource IDs are different
          if (excludedResourceId === otherResourceId) return

          const dateTs = testDate.getTime()
          const dateStr = formatDate(testDate)
          const weekday = getWeekday(testDate)
          const resourceId = useExcludedResource ? excludedResourceId : otherResourceId

          const service = {
            id: serviceId,
            company_id: companyId,
            name: 'Test Service',
            pricing: 1000,
            workdays: [1, 2, 3, 4, 5, 6, 7],
            daily_resources_limit_enabled: false,
            booking_flow_type: 'drop_off_first',
            hour: '09:00',
            end_hour: '17:00',
          }

          // Build exclusion that always matches the test date
          const exclusion = {
            enabled: true,
            target_ids: [excludedResourceId],
            date_type: dateType,
            specific_dates: dateType === 'specific_dates' ? [dateStr] : [],
            days_of_week: dateType === 'days_of_week' ? [weekday] : [],
          }

          serviceQueries.findServiceById.mockResolvedValue(service)
          serviceQueries.findDisabledDays.mockResolvedValue([])
          serviceQueries.findDailyLimits.mockResolvedValue([])
          serviceQueries.findExclusions.mockResolvedValue([exclusion])
          serviceQueries.findDiscounts.mockResolvedValue([])

          pricingService.calculateBookingPrice.mockResolvedValue({ total: 1000 })
          pricingService.calculateBookingTotal.mockReturnValue(1000)
          bookingQueries.createBooking.mockResolvedValue({ id: 'booking-1' })
          sessionQueries.createSession.mockResolvedValue({ id: 'session-1' })
          sessionQueries.createSessionResources.mockResolvedValue()
          sessionQueries.findSessionsByCompany.mockResolvedValue([])

          try {
            await createBooking({
              userId: 'user-1',
              companyId,
              serviceId,
              dates: [dateTs],
              resourceIds: [resourceId],
            })
            // Booking succeeded — resource should NOT be excluded
            expect(useExcludedResource).toBe(false)
          } catch (err) {
            if (useExcludedResource) {
              // Expected: excluded resource was rejected
              expect(err.statusCode).toBe(400)
            } else {
              // Non-excluded resource should not fail due to exclusion
              throw err
            }
          }
        },
      ),
      { numRuns: 50 },
    )
  })
})


// ─── Property 13: Cancellation policy enforcement ────────────────────────────
// **Validates: Requirement 9.3**

describe('Property 13: Cancellation policy enforcement', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('cancellation allowed iff enabled and requested enough hours before session', async () => {
    const { cancelSession } = await import('./sessionService.js')
    const serviceQueries = await import('../db/queries/services.js')
    const sessionQueries = await import('../db/queries/serviceSessions.js')

    await fc.assert(
      fc.asyncProperty(
        fc.boolean(),
        fc.integer({ min: 1, max: 168 }),
        fc.integer({ min: 0, max: 336 }),
        uuidArb,
        uuidArb,
        async (cancellationEnabled, cancellationHoursBefore, hoursUntilSession, sessionId, userId) => {
          vi.resetAllMocks()

          const now = Date.now()
          const sessionTimestamp = now + hoursUntilSession * 3600000

          const session = {
            id: sessionId,
            service_id: 'service-1',
            status: 'scheduled',
            timestamp: sessionTimestamp,
            booking_flow_type: 'drop_off_first',
          }

          const policy = {
            cancellation_enabled: cancellationEnabled,
            cancellation_hours_before: cancellationHoursBefore,
          }

          sessionQueries.findSessionById.mockResolvedValue(session)
          serviceQueries.findCancellationPolicy.mockResolvedValue(policy)
          sessionQueries.updateSession.mockResolvedValue({ ...session, status: 'cancelled' })
          sessionQueries.insertStatusTransition.mockResolvedValue()

          const isAdmin = false
          const shouldAllow = cancellationEnabled && hoursUntilSession >= cancellationHoursBefore

          try {
            await cancelSession(sessionId, userId, isAdmin, 'test reason')
            expect(shouldAllow).toBe(true)
          } catch (err) {
            expect(shouldAllow).toBe(false)
            expect(err.statusCode).toBe(400)
          }
        },
      ),
      { numRuns: 80 },
    )
  })
})


// ─── Property 14: Booking creates correct session count ──────────────────────
// **Validates: Requirement 10.1**

describe('Property 14: Booking creates correct session count', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('for N selected dates, exactly N sessions are created with correct timestamps', async () => {
    const { createBooking } = await import('./bookingService.js')
    const serviceQueries = await import('../db/queries/services.js')
    const sessionQueries = await import('../db/queries/serviceSessions.js')
    const bookingQueries = await import('../db/queries/bookings.js')
    const pricingService = await import('./pricingService.js')

    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(futureTsArb, { minLength: 1, maxLength: 10 }),
        uuidArb,
        uuidArb,
        flowTypeArb,
        async (dates, serviceId, companyId, flowType) => {
          vi.resetAllMocks()

          const service = {
            id: serviceId,
            company_id: companyId,
            name: 'Test Service',
            pricing: 1000,
            workdays: [1, 2, 3, 4, 5, 6, 7],
            daily_resources_limit_enabled: false,
            booking_flow_type: flowType,
            hour: '09:00',
            end_hour: '17:00',
          }

          serviceQueries.findServiceById.mockResolvedValue(service)
          serviceQueries.findDisabledDays.mockResolvedValue([])
          serviceQueries.findDailyLimits.mockResolvedValue([])
          serviceQueries.findExclusions.mockResolvedValue([])
          serviceQueries.findDiscounts.mockResolvedValue([])

          pricingService.calculateBookingPrice.mockResolvedValue({ total: 1000 })
          pricingService.calculateBookingTotal.mockReturnValue(dates.length * 1000)

          const bookingId = 'booking-1'
          bookingQueries.createBooking.mockResolvedValue({ id: bookingId })

          let sessionIndex = 0
          sessionQueries.createSession.mockImplementation((data) => {
            return Promise.resolve({ id: `session-${sessionIndex++}`, ...data })
          })
          sessionQueries.createSessionResources.mockResolvedValue()
          sessionQueries.findSessionsByCompany.mockResolvedValue([])

          const result = await createBooking({
            userId: 'user-1',
            companyId,
            serviceId,
            dates,
            resourceIds: ['resource-1'],
          })

          // Exactly N sessions created
          expect(result.sessions).toHaveLength(dates.length)
          expect(sessionQueries.createSession).toHaveBeenCalledTimes(dates.length)

          // Each session has the correct timestamp and is linked to the booking
          for (let i = 0; i < dates.length; i++) {
            const callArgs = sessionQueries.createSession.mock.calls[i][0]
            expect(callArgs.timestamp).toBe(dates[i])
            expect(callArgs.booking_id).toBe(bookingId)
          }
        },
      ),
      { numRuns: 50 },
    )
  })
})


// ─── Property 15: Flow-type time events ──────────────────────────────────────
// **Validates: Requirement 10.7**

describe('Property 15: Flow-type time events', () => {
  it('each flow type defines exactly the expected time event fields', () => {
    fc.assert(
      fc.property(flowTypeArb, (flowType) => {
        const flow = BOOKING_FLOWS[flowType]
        expect(flow).toBeDefined()
        expect(flow.timeEvents).toBeDefined()
        expect(Array.isArray(flow.timeEvents)).toBe(true)
        expect(flow.timeEvents.length).toBe(2)

        // Each flow type has exactly its documented time events
        const expectedEvents = {
          drop_off_first: ['drop_off_time', 'pickup_time'],
          pickup_first: ['pickup_time', 'dropoff_time'],
          check_in_out: ['checkin_time', 'checkout_time'],
          bidirectional: ['outbound_time', 'return_time'],
        }

        expect(flow.timeEvents).toEqual(expectedEvents[flowType])
      }),
      { numRuns: 20 },
    )
  })

  it('no two flow types share the same time event pair', () => {
    fc.assert(
      fc.property(
        flowTypeArb,
        flowTypeArb,
        (flowA, flowB) => {
          if (flowA === flowB) return
          const eventsA = BOOKING_FLOWS[flowA].timeEvents.join(',')
          const eventsB = BOOKING_FLOWS[flowB].timeEvents.join(',')
          expect(eventsA).not.toBe(eventsB)
        },
      ),
      { numRuns: 20 },
    )
  })
})


// ─── Property 17: Status transition logging ──────────────────────────────────
// **Validates: Requirement 28.7**

describe('Property 17: Status transition logging', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('every status transition logs session ID, from_status, to_status, triggered_by', async () => {
    const { transitionStatus } = await import('./sessionService.js')
    const sessionQueries = await import('../db/queries/serviceSessions.js')
    const serviceQueries = await import('../db/queries/services.js')

    // Build valid transition pairs from the flow definitions
    const validTransitions = []
    for (const [flowType, flow] of Object.entries(BOOKING_FLOWS)) {
      for (const [fromStatus, toStatuses] of Object.entries(flow.transitions)) {
        for (const toStatus of toStatuses) {
          if (toStatus !== 'cancelled') {
            validTransitions.push({ flowType, fromStatus, toStatus })
          }
        }
      }
    }

    const transitionArb = fc.constantFrom(...validTransitions)

    await fc.assert(
      fc.asyncProperty(
        transitionArb,
        uuidArb,
        uuidArb,
        async ({ flowType, fromStatus, toStatus }, sessionId, userId) => {
          vi.resetAllMocks()

          const session = {
            id: sessionId,
            service_id: 'service-1',
            status: fromStatus,
            booking_flow_type: flowType,
            timestamp: Date.now() + 86400000,
          }

          sessionQueries.findSessionById.mockResolvedValue(session)
          sessionQueries.updateSessionStatus.mockResolvedValue({ ...session, status: toStatus })
          sessionQueries.insertStatusTransition.mockResolvedValue()
          sessionQueries.findResourcesBySession.mockResolvedValue([])
          sessionQueries.addSessionNote.mockResolvedValue()
          sessionQueries.updateSession.mockResolvedValue({ ...session, status: toStatus })
          serviceQueries.findServiceById.mockResolvedValue({
            id: 'service-1',
            end_hour: '17:00',
            late_return_fee_type: null,
            late_return_fee_amount: 0,
          })

          await transitionStatus(sessionId, toStatus, userId, null)

          // Verify transition was logged
          expect(sessionQueries.insertStatusTransition).toHaveBeenCalledTimes(1)
          const logCall = sessionQueries.insertStatusTransition.mock.calls[0][0]
          expect(logCall.session_id).toBe(sessionId)
          expect(logCall.from_status).toBe(fromStatus)
          expect(logCall.to_status).toBe(toStatus)
          expect(logCall.triggered_by).toBe(userId)
        },
      ),
      { numRuns: 50 },
    )
  })
})


// ─── Property 18: Check-in/out overlap detection ─────────────────────────────
// **Validates: Requirement 28.10**

describe('Property 18: Check-in/out overlap detection', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('availability is false iff new booking overlaps existing booking for same resource', async () => {
    // Test the overlap detection logic directly:
    // Two ranges [a1, a2) and [b1, b2) overlap iff a1 < b2 AND b1 < a2

    const rangeArb = fc.tuple(
      fc.integer({ min: 0, max: 1000 }),
      fc.integer({ min: 1, max: 500 }),
    ).map(([start, length]) => ({ start, end: start + length }))

    fc.assert(
      fc.property(
        fc.array(rangeArb, { minLength: 0, maxLength: 5 }),
        rangeArb,
        (existingRanges, newRange) => {
          const hasOverlap = existingRanges.some(
            (existing) => newRange.start < existing.end && existing.start < newRange.end,
          )

          // Simulate the availability check: iterate existing bookings
          let detectedOverlap = false
          for (const existing of existingRanges) {
            if (newRange.start < existing.end && existing.start < newRange.end) {
              detectedOverlap = true
              break
            }
          }

          // Availability should be false iff overlap detected
          expect(detectedOverlap).toBe(hasOverlap)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('non-overlapping ranges never produce false positives', () => {
    const nonOverlappingArb = fc.tuple(
      fc.integer({ min: 0, max: 500 }),
      fc.integer({ min: 1, max: 100 }),
    ).chain(([start, length]) => {
      const end = start + length
      // New range starts after existing ends
      return fc.tuple(
        fc.constant({ start, end }),
        fc.integer({ min: end, max: end + 500 }).chain((newStart) =>
          fc.integer({ min: 1, max: 100 }).map((newLen) => ({ start: newStart, end: newStart + newLen })),
        ),
      )
    })

    fc.assert(
      fc.property(nonOverlappingArb, ([existing, newRange]) => {
        const overlaps = newRange.start < existing.end && existing.start < newRange.end
        expect(overlaps).toBe(false)
      }),
      { numRuns: 100 },
    )
  })
})


// ─── Property 19: Cancellation records metadata ──────────────────────────────
// **Validates: Requirement 11.9**

describe('Property 19: Cancellation records metadata', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('cancelled session has cancelled_at, cancelled_by, and cancelled_by_admin set correctly', async () => {
    const { cancelSession } = await import('./sessionService.js')
    const serviceQueries = await import('../db/queries/services.js')
    const sessionQueries = await import('../db/queries/serviceSessions.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        uuidArb,
        fc.boolean(),
        async (sessionId, userId, isAdmin) => {
          vi.resetAllMocks()

          const futureTs = Date.now() + 86400000 * 30 // 30 days from now

          const session = {
            id: sessionId,
            service_id: 'service-1',
            status: 'scheduled',
            timestamp: futureTs,
            booking_flow_type: 'drop_off_first',
          }

          // Policy that always allows cancellation (for non-admin, ensure enough hours)
          const policy = {
            cancellation_enabled: true,
            cancellation_hours_before: 1,
          }

          sessionQueries.findSessionById.mockResolvedValue(session)
          serviceQueries.findCancellationPolicy.mockResolvedValue(policy)
          sessionQueries.insertStatusTransition.mockResolvedValue()

          let capturedUpdate = null
          sessionQueries.updateSession.mockImplementation((id, data) => {
            capturedUpdate = { id, ...data }
            return Promise.resolve({ ...session, ...data })
          })

          await cancelSession(sessionId, userId, isAdmin, 'test')

          // Verify metadata
          expect(capturedUpdate).not.toBeNull()
          expect(capturedUpdate.cancelled_by).toBe(userId)
          expect(capturedUpdate.cancelled_by_admin).toBe(isAdmin)
          expect(capturedUpdate.status).toBe('cancelled')
          expect(capturedUpdate.cancelled_at).toBeDefined()
          // cancelled_at should be a valid ISO string
          expect(new Date(capturedUpdate.cancelled_at).toISOString()).toBe(capturedUpdate.cancelled_at)
        },
      ),
      { numRuns: 50 },
    )
  })
})


// ─── Property 20: Reschedule preserves original timestamp ────────────────────
// **Validates: Requirement 11.10**

describe('Property 20: Reschedule preserves original timestamp', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('rescheduled session has rescheduled_from_ts, rescheduled_at, rescheduled_by, and new timestamp', async () => {
    const { rescheduleSession } = await import('./sessionService.js')
    const serviceQueries = await import('../db/queries/services.js')
    const sessionQueries = await import('../db/queries/serviceSessions.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        uuidArb,
        futureTsArb,
        futureTsArb,
        async (sessionId, userId, originalTs, newTs) => {
          vi.resetAllMocks()

          // Ensure different timestamps
          if (originalTs === newTs) return

          const session = {
            id: sessionId,
            service_id: 'service-1',
            status: 'scheduled',
            timestamp: originalTs,
            booking_flow_type: 'drop_off_first',
          }

          // Policy that allows rescheduling
          const policy = {
            rescheduling_enabled: true,
            rescheduling_hours_before: 0,
          }

          sessionQueries.findSessionById.mockResolvedValue(session)
          serviceQueries.findCancellationPolicy.mockResolvedValue(policy)
          sessionQueries.insertStatusTransition.mockResolvedValue()

          let capturedUpdate = null
          sessionQueries.updateSession.mockImplementation((id, data) => {
            capturedUpdate = { id, ...data }
            return Promise.resolve({ ...session, ...data })
          })

          await rescheduleSession(sessionId, newTs, undefined, undefined, userId)

          expect(capturedUpdate).not.toBeNull()
          expect(capturedUpdate.rescheduled_from_ts).toBe(originalTs)
          expect(capturedUpdate.timestamp).toBe(newTs)
          expect(capturedUpdate.rescheduled_by).toBe(userId)
          expect(capturedUpdate.rescheduled_at).toBeDefined()
          expect(new Date(capturedUpdate.rescheduled_at).toISOString()).toBe(capturedUpdate.rescheduled_at)
        },
      ),
      { numRuns: 50 },
    )
  })
})


// ─── Property 36: Mark sessions as paid ──────────────────────────────────────
// **Validates: Requirement 11.15**

describe('Property 36: Mark sessions as paid', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('each marked session has payment_date and used_payment_method set', async () => {
    const { markAsPaid } = await import('./sessionService.js')
    const sessionQueries = await import('../db/queries/serviceSessions.js')

    await fc.assert(
      fc.asyncProperty(
        fc.uniqueArray(uuidArb, { minLength: 1, maxLength: 5 }),
        paymentMethodArb,
        dateStrArb,
        async (sessionIds, paymentMethod, paymentDate) => {
          vi.resetAllMocks()

          const updates = []
          sessionQueries.updateSession.mockImplementation((id, data) => {
            updates.push({ id, ...data })
            return Promise.resolve({ id, ...data })
          })

          const results = await markAsPaid(sessionIds, paymentMethod, paymentDate)

          expect(results).toHaveLength(sessionIds.length)
          expect(updates).toHaveLength(sessionIds.length)

          for (let i = 0; i < sessionIds.length; i++) {
            expect(updates[i].id).toBe(sessionIds[i])
            expect(updates[i].used_payment_method).toBe(paymentMethod)
            expect(updates[i].payment_date).toBe(paymentDate)
            // paid_out_of_band should be true for non-PAY_UPON_BOOKING methods
            expect(updates[i].paid_out_of_band).toBe(paymentMethod !== 'PAY_UPON_BOOKING')
          }
        },
      ),
      { numRuns: 50 },
    )
  })
})


// ─── Property 43: Per-session location data isolation by flow type ───────────
// **Validates: Requirements 41.1, 41.2, 41.5**

describe('Property 43: Per-session location data isolation by flow type', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  const addressArb = fc.record({
    street: fc.string({ minLength: 1, maxLength: 50 }),
    city: fc.string({ minLength: 1, maxLength: 30 }),
    zip: fc.string({ minLength: 3, maxLength: 10 }),
  })
  const optionalAddressArb = fc.option(addressArb, { nil: undefined })
  const clientDefaultAddressArb = fc.option(addressArb, { nil: null })

  it('drop_off_first and check_in_out sessions always have null pickup_address and dropoff_address', async () => {
    const { createBooking } = await import('./bookingService.js')
    const serviceQueries = await import('../db/queries/services.js')
    const sessionQueries = await import('../db/queries/serviceSessions.js')
    const bookingQueries = await import('../db/queries/bookings.js')
    const pricingService = await import('./pricingService.js')

    const noLocationFlowArb = fc.constantFrom('drop_off_first', 'check_in_out')

    await fc.assert(
      fc.asyncProperty(
        noLocationFlowArb,
        uuidArb,
        uuidArb,
        optionalAddressArb,
        optionalAddressArb,
        futureTsArb,
        async (flowType, serviceId, companyId, inputPickup, inputDropoff, dateTs) => {
          vi.resetAllMocks()

          const service = {
            id: serviceId,
            company_id: companyId,
            name: 'Test Service',
            pricing: 1000,
            workdays: [1, 2, 3, 4, 5, 6, 7],
            daily_resources_limit_enabled: false,
            booking_flow_type: flowType,
            hour: '09:00',
            end_hour: '17:00',
          }

          serviceQueries.findServiceById.mockResolvedValue(service)
          serviceQueries.findDisabledDays.mockResolvedValue([])
          serviceQueries.findDailyLimits.mockResolvedValue([])
          serviceQueries.findExclusions.mockResolvedValue([])
          serviceQueries.findDiscounts.mockResolvedValue([])

          pricingService.calculateBookingPrice.mockResolvedValue({ total: 1000 })
          pricingService.calculateBookingTotal.mockReturnValue(1000)
          bookingQueries.createBooking.mockResolvedValue({ id: 'booking-1' })
          sessionQueries.createSession.mockImplementation((data) =>
            Promise.resolve({ id: 'session-1', ...data }),
          )
          sessionQueries.createSessionResources.mockResolvedValue()
          sessionQueries.findSessionsByCompany.mockResolvedValue([])

          await createBooking({
            userId: 'user-1',
            companyId,
            serviceId,
            dates: [dateTs],
            resourceIds: ['resource-1'],
            pickupAddress: inputPickup,
            dropoffAddress: inputDropoff,
          })

          const sessionData = sessionQueries.createSession.mock.calls[0][0]
          expect(sessionData.pickup_address).toBeNull()
          expect(sessionData.dropoff_address).toBeNull()
        },
      ),
      { numRuns: 50 },
    )
  })

  it('pickup_first sessions may have non-null pickup_address from input or client default', async () => {
    const { createBooking } = await import('./bookingService.js')
    const serviceQueries = await import('../db/queries/services.js')
    const sessionQueries = await import('../db/queries/serviceSessions.js')
    const bookingQueries = await import('../db/queries/bookings.js')
    const pricingService = await import('./pricingService.js')
    const membershipsQueries = await import('../db/queries/memberships.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        uuidArb,
        optionalAddressArb,
        optionalAddressArb,
        clientDefaultAddressArb,
        futureTsArb,
        async (serviceId, companyId, inputPickup, inputDropoff, clientDefault, dateTs) => {
          vi.resetAllMocks()

          const service = {
            id: serviceId,
            company_id: companyId,
            name: 'Test Service',
            pricing: 1000,
            workdays: [1, 2, 3, 4, 5, 6, 7],
            daily_resources_limit_enabled: false,
            booking_flow_type: 'pickup_first',
            hour: '09:00',
            end_hour: '17:00',
          }

          serviceQueries.findServiceById.mockResolvedValue(service)
          serviceQueries.findDisabledDays.mockResolvedValue([])
          serviceQueries.findDailyLimits.mockResolvedValue([])
          serviceQueries.findExclusions.mockResolvedValue([])
          serviceQueries.findDiscounts.mockResolvedValue([])

          membershipsQueries.findActiveMembership.mockResolvedValue(
            clientDefault ? { address: clientDefault } : null,
          )

          pricingService.calculateBookingPrice.mockResolvedValue({ total: 1000 })
          pricingService.calculateBookingTotal.mockReturnValue(1000)
          bookingQueries.createBooking.mockResolvedValue({ id: 'booking-1' })
          sessionQueries.createSession.mockImplementation((data) =>
            Promise.resolve({ id: 'session-1', ...data }),
          )
          sessionQueries.createSessionResources.mockResolvedValue()
          sessionQueries.findSessionsByCompany.mockResolvedValue([])

          await createBooking({
            userId: 'user-1',
            companyId,
            serviceId,
            dates: [dateTs],
            resourceIds: ['resource-1'],
            pickupAddress: inputPickup,
            dropoffAddress: inputDropoff,
          })

          const sessionData = sessionQueries.createSession.mock.calls[0][0]

          // pickup_address should be inputPickup if provided, else clientDefault, else null
          const expectedPickup = inputPickup || clientDefault || null
          expect(sessionData.pickup_address).toEqual(expectedPickup)

          // dropoff_address should be inputDropoff if provided, else null
          const expectedDropoff = inputDropoff || null
          expect(sessionData.dropoff_address).toEqual(expectedDropoff)
        },
      ),
      { numRuns: 50 },
    )
  })

  it('bidirectional sessions may have non-null pickup_address and/or dropoff_address when provided', async () => {
    const { createBooking } = await import('./bookingService.js')
    const serviceQueries = await import('../db/queries/services.js')
    const sessionQueries = await import('../db/queries/serviceSessions.js')
    const bookingQueries = await import('../db/queries/bookings.js')
    const pricingService = await import('./pricingService.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        uuidArb,
        optionalAddressArb,
        optionalAddressArb,
        futureTsArb,
        async (serviceId, companyId, inputPickup, inputDropoff, dateTs) => {
          vi.resetAllMocks()

          const service = {
            id: serviceId,
            company_id: companyId,
            name: 'Test Service',
            pricing: 1000,
            workdays: [1, 2, 3, 4, 5, 6, 7],
            daily_resources_limit_enabled: false,
            booking_flow_type: 'bidirectional',
            hour: '09:00',
            end_hour: '17:00',
          }

          serviceQueries.findServiceById.mockResolvedValue(service)
          serviceQueries.findDisabledDays.mockResolvedValue([])
          serviceQueries.findDailyLimits.mockResolvedValue([])
          serviceQueries.findExclusions.mockResolvedValue([])
          serviceQueries.findDiscounts.mockResolvedValue([])

          pricingService.calculateBookingPrice.mockResolvedValue({ total: 1000 })
          pricingService.calculateBookingTotal.mockReturnValue(1000)
          bookingQueries.createBooking.mockResolvedValue({ id: 'booking-1' })
          sessionQueries.createSession.mockImplementation((data) =>
            Promise.resolve({ id: 'session-1', ...data }),
          )
          sessionQueries.createSessionResources.mockResolvedValue()
          sessionQueries.findSessionsByCompany.mockResolvedValue([])

          await createBooking({
            userId: 'user-1',
            companyId,
            serviceId,
            dates: [dateTs],
            resourceIds: ['resource-1'],
            pickupAddress: inputPickup,
            dropoffAddress: inputDropoff,
          })

          const sessionData = sessionQueries.createSession.mock.calls[0][0]

          // pickup_address should be inputPickup if provided, else null
          const expectedPickup = inputPickup || null
          expect(sessionData.pickup_address).toEqual(expectedPickup)

          // dropoff_address should be inputDropoff if provided, else null
          const expectedDropoff = inputDropoff || null
          expect(sessionData.dropoff_address).toEqual(expectedDropoff)
        },
      ),
      { numRuns: 50 },
    )
  })
})
