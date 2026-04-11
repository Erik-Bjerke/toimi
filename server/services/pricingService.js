import { calculatePrice, calculateLateReturnFee } from '../utils/pricing.js'
import * as serviceQueries from '../db/queries/services.js'

// ─── Custom Price Lookup ─────────────────────────────────────────────────────

/**
 * Look up a custom price for a given service and target (client or resource).
 * Checks client-level first, then resource-level. Returns the first match.
 *
 * @param {string} serviceId
 * @param {{ clientId?: string, resourceIds?: string[] }} targets
 * @returns {Promise<{ price: number, overrideDiscounts: boolean } | null>}
 */
async function findApplicableCustomPrice(serviceId, targets) {
  // Client-level custom price takes priority
  if (targets.clientId) {
    const clientPrice = await serviceQueries.findCustomPriceForTarget(serviceId, 'client', targets.clientId)
    if (clientPrice) {
      return { price: clientPrice.price, overrideDiscounts: clientPrice.override_discounts }
    }
  }

  // Then check resource-level (first matching resource wins)
  if (targets.resourceIds?.length) {
    for (const resourceId of targets.resourceIds) {
      const resourcePrice = await serviceQueries.findCustomPriceForTarget(serviceId, 'resource', resourceId)
      if (resourcePrice) {
        return { price: resourcePrice.price, overrideDiscounts: resourcePrice.override_discounts }
      }
    }
  }

  return null
}

// ─── Booking Price Calculation ───────────────────────────────────────────────

/**
 * Calculate the price for a single booking session.
 *
 * Logic:
 * 1. Check for a custom price (client or resource level)
 * 2. If custom price exists and `override_discounts` is true → return custom price directly
 * 3. If custom price exists and `override_discounts` is false → use custom price as base, apply discounts
 * 4. Otherwise → use service base price with ordered discount application
 *
 * Discounts are always applied in order:
 *   early/late booking → weekday → multiple resources → multiple bookings
 *
 * Result is never negative.
 *
 * @param {Object} params
 * @param {string} params.serviceId
 * @param {number} params.basePrice — service base price (cents)
 * @param {Object} [params.discounts] — discount configs from service_discounts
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
 * @param {{ clientId?: string, resourceIds?: string[] }} [params.targets] — for custom price lookup
 * @returns {Promise<{ total: number, baseUsed: number, customPrice: boolean, overrideDiscounts: boolean }>}
 */
export async function calculateBookingPrice({
  serviceId,
  basePrice,
  discounts = {},
  dates = {},
  resourceCount = 1,
  bookingCount = 1,
  targets = {},
}) {
  const customPrice = await findApplicableCustomPrice(serviceId, targets)

  // Custom price with override_discounts → skip all discount logic
  if (customPrice && customPrice.overrideDiscounts) {
    return {
      total: Math.max(0, customPrice.price),
      baseUsed: customPrice.price,
      customPrice: true,
      overrideDiscounts: true,
    }
  }

  // Determine the base price to use
  const effectiveBase = customPrice ? customPrice.price : basePrice

  // Apply discounts in order via the pure utility
  const total = calculatePrice({
    basePrice: effectiveBase,
    discounts,
    dates,
    resourceCount,
    bookingCount,
  })

  return {
    total,
    baseUsed: effectiveBase,
    customPrice: !!customPrice,
    overrideDiscounts: false,
  }
}

// ─── Late Return Fee ─────────────────────────────────────────────────────────

/**
 * Calculate the late return fee for a bidirectional service session.
 * Wraps the pure utility with service-level config.
 *
 * @param {Object} params
 * @param {'flat'|'per_hour'|'per_day'} params.feeType
 * @param {number} params.feeAmount — fee amount (cents)
 * @param {number} [params.graceHours=0] — grace period in hours
 * @param {number} params.hoursOverdue — total hours past the return_due time
 * @returns {number}
 */
export function calculateSessionLateReturnFee({ feeType, feeAmount, graceHours = 0, hoursOverdue }) {
  return calculateLateReturnFee({ feeType, feeAmount, graceHours, hoursOverdue })
}

// ─── Booking Total ───────────────────────────────────────────────────────────

/**
 * Calculate the total price for a multi-session booking by summing individual session prices.
 * Result is never negative.
 *
 * @param {number[]} sessionPrices — array of individual session prices (cents)
 * @returns {number}
 */
export function calculateBookingTotal(sessionPrices) {
  const sum = sessionPrices.reduce((acc, price) => acc + price, 0)
  return Math.max(0, sum)
}
