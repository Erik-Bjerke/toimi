import * as mandateQueries from '../db/queries/recurringBookings.js'
import { findCompanyById } from '../db/queries/companies.js'
import { NotFoundError, ValidationError } from '../utils/errors.js'
import { enqueue } from './queueWorker.js'
import { sql } from '../db/index.js'

const RECURRING_QUEUE = 'recurring_booking_generation'

// ─── Schedule Generation ─────────────────────────────────────────────────────

/**
 * Generate dates for a weekly schedule.
 * @param {Object} config - { days: number[] } where 0=Sunday..6=Saturday
 * @param {Date} from
 * @param {Date} to
 * @returns {Date[]}
 */
export function generateWeeklyDates(config, from, to) {
  const dates = []
  const days = config.days || []
  const current = new Date(from)
  current.setHours(0, 0, 0, 0)
  const end = new Date(to)
  end.setHours(23, 59, 59, 999)

  while (current <= end) {
    if (days.includes(current.getDay())) {
      dates.push(new Date(current))
    }
    current.setDate(current.getDate() + 1)
  }
  return dates
}

/**
 * Generate dates for a monthly-by-day schedule.
 * @param {Object} config - { days: number[] } where 1-31
 * @param {Date} from
 * @param {Date} to
 * @returns {Date[]}
 */
export function generateMonthlyByDayDates(config, from, to) {
  const dates = []
  const days = config.days || []
  const end = new Date(to)
  end.setHours(23, 59, 59, 999)

  let year = from.getFullYear()
  let month = from.getMonth()

  while (true) {
    for (const day of days) {
      const date = new Date(year, month, day)
      // Skip if the day doesn't exist in this month (e.g., Feb 30)
      if (date.getMonth() !== month) continue
      if (date >= from && date <= end) {
        dates.push(date)
      }
    }
    month++
    if (month > 11) {
      month = 0
      year++
    }
    // Stop if we've passed the end date
    if (new Date(year, month, 1) > end) break
  }
  return dates
}

/**
 * Generate dates for a monthly-by-weekday schedule.
 * @param {Object} config - { weekday: number (0-6), occurrence: number (1-4 or -1 for last) }
 * @param {Date} from
 * @param {Date} to
 * @returns {Date[]}
 */
export function generateMonthlyByWeekdayDates(config, from, to) {
  const dates = []
  const { weekday, occurrence } = config
  const end = new Date(to)
  end.setHours(23, 59, 59, 999)

  let year = from.getFullYear()
  let month = from.getMonth()

  while (true) {
    const date = getNthWeekdayOfMonth(year, month, weekday, occurrence)
    if (date && date >= from && date <= end) {
      dates.push(date)
    }
    month++
    if (month > 11) {
      month = 0
      year++
    }
    if (new Date(year, month, 1) > end) break
  }
  return dates
}

/**
 * Get the Nth occurrence of a weekday in a given month.
 * @param {number} year
 * @param {number} month - 0-indexed
 * @param {number} weekday - 0=Sunday..6=Saturday
 * @param {number} occurrence - 1-4 or -1 for last
 * @returns {Date|null}
 */
function getNthWeekdayOfMonth(year, month, weekday, occurrence) {
  if (occurrence === -1) {
    // Last occurrence: start from end of month
    const lastDay = new Date(year, month + 1, 0)
    for (let d = lastDay.getDate(); d >= 1; d--) {
      const date = new Date(year, month, d)
      if (date.getDay() === weekday) return date
    }
    return null
  }

  let count = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d)
    if (date.getDay() === weekday) {
      count++
      if (count === occurrence) return date
    }
  }
  return null
}

/**
 * Generate dates for an end-of-month schedule.
 * @param {Object} _config - unused
 * @param {Date} from
 * @param {Date} to
 * @returns {Date[]}
 */
export function generateEndOfMonthDates(_config, from, to) {
  const dates = []
  const end = new Date(to)
  end.setHours(23, 59, 59, 999)

  let year = from.getFullYear()
  let month = from.getMonth()

  while (true) {
    const lastDay = new Date(year, month + 1, 0)
    if (lastDay >= from && lastDay <= end) {
      dates.push(lastDay)
    }
    month++
    if (month > 11) {
      month = 0
      year++
    }
    if (new Date(year, month, 1) > end) break
  }
  return dates
}


/**
 * Generate scheduled dates for a mandate based on its schedule type.
 * Respects skip_dates, start_date, end_date, and lead_time_months.
 * @param {Object} mandate
 * @returns {Date[]}
 */
export function generateScheduleDates(mandate) {
  const from = new Date(mandate.start_date)
  from.setHours(0, 0, 0, 0)

  const leadMonths = mandate.lead_time_months ?? 3
  const now = new Date()
  const leadEnd = new Date(now.getFullYear(), now.getMonth() + leadMonths, now.getDate())

  // Use the earlier of end_date or lead time end
  let to = leadEnd
  if (mandate.end_date) {
    const endDate = new Date(mandate.end_date)
    endDate.setHours(23, 59, 59, 999)
    if (endDate < to) to = endDate
  }

  if (from > to) return []

  const generators = {
    weekly: generateWeeklyDates,
    monthly_by_day: generateMonthlyByDayDates,
    monthly_by_weekday: generateMonthlyByWeekdayDates,
    end_of_month: generateEndOfMonthDates,
  }

  const generator = generators[mandate.schedule_type]
  if (!generator) return []

  const dates = generator(mandate.schedule_config, from, to)

  // Filter out skip dates
  const skipSet = new Set(
    (mandate.skip_dates || []).map((d) => {
      const sd = new Date(d)
      return `${sd.getFullYear()}-${String(sd.getMonth() + 1).padStart(2, '0')}-${String(sd.getDate()).padStart(2, '0')}`
    })
  )

  return dates.filter((d) => {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return !skipSet.has(key)
  })
}

// ─── Mandate CRUD ────────────────────────────────────────────────────────────

/**
 * Create a booking mandate.
 * @param {Object} params
 * @param {string} params.companyId
 * @param {string} params.userId
 * @param {string} params.serviceId
 * @param {string[]} params.resourceIds
 * @param {string} params.scheduleType
 * @param {Object} params.scheduleConfig
 * @param {string[]} [params.skipDates]
 * @param {string} params.startDate
 * @param {string} [params.endDate]
 * @param {string} [params.paymentMethod]
 * @param {string} [params.paymentTiming]
 * @param {string} [params.paymentInterval]
 * @param {number} [params.leadTimeMonths]
 * @returns {Promise<Object>}
 */
export async function createMandate({
  companyId, userId, serviceId, resourceIds, scheduleType, scheduleConfig,
  skipDates, startDate, endDate, paymentMethod, paymentTiming,
  paymentInterval, leadTimeMonths,
}) {
  // Check if recurring bookings are enabled for this company
  const company = await findCompanyById(companyId)
  if (!company) {
    throw new NotFoundError('Company not found')
  }
  if (!company.recurring_bookings_enabled) {
    throw new ValidationError('Recurring bookings are disabled for this company')
  }

  const mandate = await mandateQueries.createMandate({
    company_id: companyId,
    user_id: userId,
    service_id: serviceId,
    resource_ids: resourceIds,
    schedule_type: scheduleType,
    schedule_config: scheduleConfig,
    skip_dates: skipDates ?? [],
    start_date: startDate,
    end_date: endDate ?? null,
    payment_method: paymentMethod ?? null,
    payment_timing: paymentTiming ?? 'advance',
    payment_interval: paymentInterval ?? 'monthly',
    lead_time_months: leadTimeMonths ?? 3,
    enabled: true,
  })

  // Enqueue booking generation
  await enqueue(sql, RECURRING_QUEUE, {
    action: 'generate',
    mandateId: mandate.id,
  })

  return mandate
}

/**
 * Get a mandate by ID.
 * @param {string} mandateId
 * @returns {Promise<Object>}
 */
export async function getMandate(mandateId) {
  const mandate = await mandateQueries.findMandateById(mandateId)
  if (!mandate) {
    throw new NotFoundError('Booking mandate not found')
  }
  return mandate
}

/**
 * List mandates for a company.
 * @param {string} companyId
 * @param {Object} [filters]
 * @returns {Promise<Object[]>}
 */
export async function listMandates(companyId, filters = {}) {
  return mandateQueries.findMandatesByCompany(companyId, filters)
}

/**
 * Update a booking mandate.
 * @param {string} mandateId
 * @param {Object} data
 * @param {boolean} [reschedule=false] - whether to regenerate future bookings
 * @returns {Promise<Object>}
 */
export async function updateMandate(mandateId, data, reschedule = false) {
  const existing = await mandateQueries.findMandateById(mandateId)
  if (!existing) {
    throw new NotFoundError('Booking mandate not found')
  }

  const updateData = {}
  if (data.serviceId !== undefined) updateData.service_id = data.serviceId
  if (data.resourceIds !== undefined) updateData.resource_ids = data.resourceIds
  if (data.scheduleType !== undefined) updateData.schedule_type = data.scheduleType
  if (data.scheduleConfig !== undefined) updateData.schedule_config = data.scheduleConfig
  if (data.skipDates !== undefined) updateData.skip_dates = data.skipDates
  if (data.startDate !== undefined) updateData.start_date = data.startDate
  if (data.endDate !== undefined) updateData.end_date = data.endDate
  if (data.paymentMethod !== undefined) updateData.payment_method = data.paymentMethod
  if (data.paymentTiming !== undefined) updateData.payment_timing = data.paymentTiming
  if (data.paymentInterval !== undefined) updateData.payment_interval = data.paymentInterval
  if (data.leadTimeMonths !== undefined) updateData.lead_time_months = data.leadTimeMonths

  const updated = await mandateQueries.updateMandate(mandateId, updateData)

  // Optionally reschedule future bookings
  if (reschedule && updated) {
    await enqueue(sql, RECURRING_QUEUE, {
      action: 'regenerate',
      mandateId: updated.id,
    })
  }

  return updated
}

/**
 * Stop (disable) a booking mandate.
 * @param {string} mandateId
 * @returns {Promise<Object>}
 */
export async function stopMandate(mandateId) {
  const existing = await mandateQueries.findMandateById(mandateId)
  if (!existing) {
    throw new NotFoundError('Booking mandate not found')
  }

  const disabled = await mandateQueries.disableMandate(mandateId)
  return disabled
}
