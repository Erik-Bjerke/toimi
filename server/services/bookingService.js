import * as bookingQueries from '../db/queries/bookings.js'
import * as sessionQueries from '../db/queries/serviceSessions.js'
import * as serviceQueries from '../db/queries/services.js'
import * as membershipsQueries from '../db/queries/memberships.js'
import { calculateBookingPrice, calculateBookingTotal } from './pricingService.js'
import { BOOKING_FLOWS } from '../utils/bookingFlows.js'
import { getWeekday, isWeekday, formatDate } from '../utils/dates.js'

// ─── Availability Helpers ────────────────────────────────────────────────────

/**
 * Validate that a date is available for booking.
 * Checks company workdays, service workdays, disabled days, daily limits, and exclusions.
 * @param {Object} params
 * @param {Object} params.service
 * @param {number} params.dateTs - epoch ms
 * @param {string[]} params.resourceIds
 * @param {string} params.companyId
 * @returns {Promise<string[]>} - array of error strings (empty = valid)
 */
async function validateDateAvailability({ service, dateTs, resourceIds, companyId }) {
  const errors = []
  const date = new Date(dateTs)
  const weekday = getWeekday(date)
  const dateStr = formatDate(date)

  // Check service workdays
  if (service.workdays && !service.workdays.includes(weekday)) {
    errors.push(`${dateStr} is not a service workday`)
    return errors
  }

  // Check disabled days
  const disabledDays = await serviceQueries.findDisabledDays(service.id)
  const isDisabled = disabledDays.some((d) => {
    const dd = typeof d.disabled_date === 'string' ? d.disabled_date : formatDate(new Date(d.disabled_date))
    return dd === dateStr
  })
  if (isDisabled) {
    errors.push(`${dateStr} is disabled for this service`)
    return errors
  }

  // Check daily resource limits
  if (service.daily_resources_limit_enabled) {
    const dailyLimits = await serviceQueries.findDailyLimits(service.id)
    const dayLimit = dailyLimits.find((l) => l.weekday === weekday)
    if (dayLimit) {
      // Count existing sessions for this date
      const dayStart = new Date(date)
      dayStart.setHours(0, 0, 0, 0)
      const dayEnd = new Date(date)
      dayEnd.setHours(23, 59, 59, 999)
      const existing = await sessionQueries.findSessionsByCompany(companyId, {
        startDate: dayStart.getTime(),
        endDate: dayEnd.getTime(),
        serviceId: service.id,
      })
      const existingResourceCount = existing.reduce((sum, s) => sum + (s.resources?.length || 0), 0)
      if (existingResourceCount + resourceIds.length > dayLimit.max_resources) {
        errors.push(`Daily resource limit reached for ${dateStr}`)
      }
    }
  }

  // Check exclusions
  const exclusions = await serviceQueries.findExclusions(service.id)
  for (const excl of exclusions) {
    if (!excl.enabled) continue
    const targetMatch = resourceIds.some((rid) => excl.target_ids?.includes(rid))
    if (!targetMatch) continue

    let dateMatch = false
    if (excl.date_type === 'allDays') {
      dateMatch = true
    } else if (excl.date_type === 'specific_dates' && excl.specific_dates) {
      dateMatch = excl.specific_dates.includes(dateStr)
    } else if (excl.date_type === 'days_of_week' && excl.days_of_week) {
      dateMatch = excl.days_of_week.includes(weekday)
    }

    if (dateMatch) {
      errors.push(`Resource is excluded from this service on ${dateStr}`)
      break
    }
  }

  return errors
}

// ─── Client Address Lookup ────────────────────────────────────────────────────

/**
 * Look up the client's default address from their membership record.
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object|null>}
 */
async function getClientDefaultAddress(userId, companyId) {
  const membership = await membershipsQueries.findActiveMembership(userId, companyId)
  return membership?.address || null
}

// ─── Booking Creation ────────────────────────────────────────────────────────

/**
 * Create a booking with sessions and pricing.
 * @param {Object} params
 * @param {string} params.userId
 * @param {string} params.companyId
 * @param {string} params.serviceId
 * @param {number[]} params.dates - array of epoch ms timestamps
 * @param {string[]} params.resourceIds
 * @param {string} [params.startTime]
 * @param {string} [params.endTime]
 * @param {string} [params.comment]
 * @param {string} [params.paymentMethod]
 * @param {boolean} [params.addedManually]
 * @param {string} [params.bookedBy]
 * @param {Object} [params.pickupAddress]
 * @param {Object} [params.dropoffAddress]
 * @returns {Promise<Object>}
 */
export async function createBooking({
  userId, companyId, serviceId, dates, resourceIds,
  startTime, endTime, comment, paymentMethod, addedManually, bookedBy,
  pickupAddress, dropoffAddress,
}) {
  // Fetch service
  const service = await serviceQueries.findServiceById(serviceId)
  if (!service) {
    throw createError({ statusCode: 404, message: 'Service not found' })
  }
  if (service.company_id !== companyId) {
    throw createError({ statusCode: 403, message: 'Service does not belong to this company' })
  }

  // Validate each date
  for (const dateTs of dates) {
    const dateErrors = await validateDateAvailability({
      service, dateTs, resourceIds, companyId,
    })
    if (dateErrors.length) {
      throw createError({ statusCode: 400, message: dateErrors.join('; '), data: { errors: dateErrors } })
    }
  }

  // Fetch discounts for pricing
  const discounts = await serviceQueries.findDiscounts(serviceId)
  const discountMap = {}
  for (const d of discounts) {
    if (d.enabled) discountMap[d.discount_type] = d.config
  }

  // Calculate price per session
  const sessionPrices = []
  for (let i = 0; i < dates.length; i++) {
    const dateTs = dates[i]
    const sessionDate = new Date(dateTs)
    const now = new Date()
    const daysBeforeSession = Math.floor((sessionDate - now) / (1000 * 60 * 60 * 24))
    const hoursBeforeSession = Math.floor((sessionDate - now) / (1000 * 60 * 60))

    const result = await calculateBookingPrice({
      serviceId,
      basePrice: service.pricing,
      discounts: discountMap,
      dates: {
        daysBeforeSession,
        hoursBeforeSession,
        weekday: getWeekday(sessionDate),
      },
      resourceCount: resourceIds.length,
      bookingCount: dates.length,
      targets: { clientId: userId, resourceIds },
    })
    sessionPrices.push(result.total)
  }

  const totalPrice = calculateBookingTotal(sessionPrices)

  // Create booking
  const booking = await bookingQueries.createBooking({
    user_id: userId,
    company_id: companyId,
    service_id: serviceId,
    service_name: service.name,
    service_pricing: service.pricing,
    total_price: totalPrice,
    comment,
    status: 'confirmed',
    payment_method: paymentMethod ?? 'PAY_UPON_BOOKING',
    added_manually: addedManually ?? false,
    booked_by: bookedBy ?? null,
    start_time: startTime ?? service.hour,
    end_time: endTime ?? service.end_hour,
  })

  // Resolve per-session location fields based on flow type
  let sessionPickupAddress = null
  let sessionDropoffAddress = null

  if (service.booking_flow_type === 'pickup_first') {
    sessionPickupAddress = pickupAddress || await getClientDefaultAddress(userId, companyId)
    sessionDropoffAddress = dropoffAddress || null
  } else if (service.booking_flow_type === 'bidirectional') {
    sessionPickupAddress = pickupAddress || null
    sessionDropoffAddress = dropoffAddress || null
  }
  // For drop_off_first and check_in_out: leave both null

  // Create sessions
  const sessions = []
  for (let i = 0; i < dates.length; i++) {
    const session = await sessionQueries.createSession({
      booking_id: booking.id,
      user_id: userId,
      company_id: companyId,
      service_id: serviceId,
      service_name: service.name,
      service_pricing: service.pricing,
      service_color: service.color,
      booking_flow_type: service.booking_flow_type,
      timestamp: dates[i],
      price: sessionPrices[i],
      status: 'scheduled',
      start_time: startTime ?? service.hour,
      end_time: endTime ?? service.end_hour,
      payment_method: paymentMethod ?? 'PAY_UPON_BOOKING',
      comment,
      pickup_address: sessionPickupAddress,
      dropoff_address: sessionDropoffAddress,
    })

    // Link resources
    await sessionQueries.createSessionResources(session.id, resourceIds)
    sessions.push(session)
  }

  return { booking, sessions }
}


// ─── Price Calculation ───────────────────────────────────────────────────────

/**
 * Calculate price for a booking (API wrapper).
 * @param {Object} params
 * @param {string} params.serviceId
 * @param {number[]} params.dates
 * @param {string[]} params.resourceIds
 * @param {string} [params.clientId]
 * @returns {Promise<Object>}
 */
export async function calculatePrice({ serviceId, dates, resourceIds, clientId }) {
  const service = await serviceQueries.findServiceById(serviceId)
  if (!service) {
    throw createError({ statusCode: 404, message: 'Service not found' })
  }

  const discounts = await serviceQueries.findDiscounts(serviceId)
  const discountMap = {}
  for (const d of discounts) {
    if (d.enabled) discountMap[d.discount_type] = d.config
  }

  const sessionPrices = []
  for (const dateTs of dates) {
    const sessionDate = new Date(dateTs)
    const now = new Date()
    const daysBeforeSession = Math.floor((sessionDate - now) / (1000 * 60 * 60 * 24))
    const hoursBeforeSession = Math.floor((sessionDate - now) / (1000 * 60 * 60))

    const result = await calculateBookingPrice({
      serviceId,
      basePrice: service.pricing,
      discounts: discountMap,
      dates: {
        daysBeforeSession,
        hoursBeforeSession,
        weekday: getWeekday(sessionDate),
      },
      resourceCount: resourceIds.length,
      bookingCount: dates.length,
      targets: { clientId, resourceIds },
    })
    sessionPrices.push(result)
  }

  const total = calculateBookingTotal(sessionPrices.map((p) => p.total))

  return {
    sessionPrices,
    total,
    basePrice: service.pricing,
    serviceName: service.name,
  }
}

// ─── Available Times ─────────────────────────────────────────────────────────

/**
 * Fetch available time slots for a service on a given date.
 * @param {Object} params
 * @param {string} params.companyId
 * @param {string} params.serviceId
 * @param {string} params.date - ISO date string (YYYY-MM-DD)
 * @param {string} [params.flowType]
 * @returns {Promise<Object>}
 */
export async function fetchAvailableTimes({ companyId, serviceId, date, flowType }) {
  const service = await serviceQueries.findServiceById(serviceId)
  if (!service) {
    throw createError({ statusCode: 404, message: 'Service not found' })
  }
  if (service.company_id !== companyId) {
    throw createError({ statusCode: 403, message: 'Service does not belong to this company' })
  }

  const effectiveFlowType = flowType || service.booking_flow_type
  const flow = BOOKING_FLOWS[effectiveFlowType]
  if (!flow) {
    throw createError({ statusCode: 400, message: `Unknown flow type: ${effectiveFlowType}` })
  }

  // Parse service hours
  const [startH, startM] = (service.hour || '08:00').split(':').map(Number)
  const [endH, endM] = (service.end_hour || '16:00').split(':').map(Number)
  const duration = service.fetch_times_duration || 60

  // Generate time slots
  const slots = []
  let currentMinutes = startH * 60 + startM
  const endMinutes = endH * 60 + endM

  while (currentMinutes < endMinutes) {
    const h = String(Math.floor(currentMinutes / 60)).padStart(2, '0')
    const m = String(currentMinutes % 60).padStart(2, '0')
    slots.push(`${h}:${m}`)

    if (service.fetch_times_prevent_overrun && currentMinutes + duration > endMinutes) {
      break
    }
    currentMinutes += duration
  }

  return {
    date,
    serviceId,
    flowType: effectiveFlowType,
    timeEvents: flow.timeEvents,
    slots,
    duration,
    format24h: service.fetch_times_format_24h ?? false,
  }
}
