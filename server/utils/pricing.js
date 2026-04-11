/**
 * Apply early booking discount if the booking is made enough days before the session.
 * @param {number} price
 * @param {{ minDaysBefore: number, percentage: number }} discount
 * @param {number} daysBeforeSession
 * @returns {number}
 */
export function applyEarlyBookingDiscount(price, discount, daysBeforeSession) {
  if (!discount || daysBeforeSession < discount.minDaysBefore) return price
  return price * (1 - discount.percentage / 100)
}

/**
 * Apply late booking discount if the booking is made within the specified hours.
 * @param {number} price
 * @param {{ maxHoursBefore: number, percentage: number }} discount
 * @param {number} hoursBeforeSession
 * @returns {number}
 */
export function applyLateBookingDiscount(price, discount, hoursBeforeSession) {
  if (!discount || hoursBeforeSession > discount.maxHoursBefore) return price
  return price * (1 - discount.percentage / 100)
}

/**
 * Apply weekday-specific discount.
 * @param {number} price
 * @param {{ weekdays: number[], percentage: number }} discount
 * @param {number} weekday — ISO weekday (1=Mon..7=Sun)
 * @returns {number}
 */
export function applyWeekdayDiscount(price, discount, weekday) {
  if (!discount || !discount.weekdays.includes(weekday)) return price
  return price * (1 - discount.percentage / 100)
}

/**
 * Apply multiple resources discount.
 * @param {number} price
 * @param {{ minResources: number, percentage: number }} discount
 * @param {number} resourceCount
 * @returns {number}
 */
export function applyMultipleResourcesDiscount(price, discount, resourceCount) {
  if (!discount || resourceCount < discount.minResources) return price
  return price * (1 - discount.percentage / 100)
}

/**
 * Apply multiple bookings discount.
 * @param {number} price
 * @param {{ minBookings: number, percentage: number }} discount
 * @param {number} bookingCount
 * @returns {number}
 */
export function applyMultipleBookingsDiscount(price, discount, bookingCount) {
  if (!discount || bookingCount < discount.minBookings) return price
  return price * (1 - discount.percentage / 100)
}

/**
 * Calculate the final price applying discounts in order:
 * early/late booking → weekday → multiple resources → multiple bookings.
 * Result is never negative.
 *
 * @param {Object} params
 * @param {number} params.basePrice
 * @param {Object} [params.discounts]
 * @param {Object} [params.discounts.earlyBooking]
 * @param {Object} [params.discounts.lateBooking]
 * @param {Object} [params.discounts.weekday]
 * @param {Object} [params.discounts.multipleResources]
 * @param {Object} [params.discounts.multipleBookings]
 * @param {Object} [params.dates]
 * @param {number} [params.dates.daysBeforeSession]
 * @param {number} [params.dates.hoursBeforeSession]
 * @param {number} [params.dates.weekday] — ISO weekday (1=Mon..7=Sun)
 * @param {number} [params.resourceCount]
 * @param {number} [params.bookingCount]
 * @returns {number}
 */
export function calculatePrice({ basePrice, discounts = {}, dates = {}, resourceCount = 1, bookingCount = 1 }) {
  let price = basePrice

  // 1. Early or late booking discount (mutually exclusive — early takes priority)
  if (discounts.earlyBooking && dates.daysBeforeSession != null) {
    price = applyEarlyBookingDiscount(price, discounts.earlyBooking, dates.daysBeforeSession)
  } else if (discounts.lateBooking && dates.hoursBeforeSession != null) {
    price = applyLateBookingDiscount(price, discounts.lateBooking, dates.hoursBeforeSession)
  }

  // 2. Weekday discount
  if (discounts.weekday && dates.weekday != null) {
    price = applyWeekdayDiscount(price, discounts.weekday, dates.weekday)
  }

  // 3. Multiple resources discount
  if (discounts.multipleResources) {
    price = applyMultipleResourcesDiscount(price, discounts.multipleResources, resourceCount)
  }

  // 4. Multiple bookings discount
  if (discounts.multipleBookings) {
    price = applyMultipleBookingsDiscount(price, discounts.multipleBookings, bookingCount)
  }

  return Math.max(0, price)
}

/**
 * Calculate late return fee for bidirectional services.
 * @param {Object} params
 * @param {'flat'|'per_hour'|'per_day'} params.feeType
 * @param {number} params.feeAmount
 * @param {number} [params.graceHours=0]
 * @param {number} params.hoursOverdue
 * @returns {number}
 */
export function calculateLateReturnFee({ feeType, feeAmount, graceHours = 0, hoursOverdue }) {
  const effectiveHours = hoursOverdue - graceHours
  if (effectiveHours <= 0) return 0

  switch (feeType) {
    case 'flat':
      return Math.max(0, feeAmount)
    case 'per_hour':
      return Math.max(0, feeAmount * Math.ceil(effectiveHours))
    case 'per_day':
      return Math.max(0, feeAmount * Math.ceil(effectiveHours / 24))
    default:
      return 0
  }
}
