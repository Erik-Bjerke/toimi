/**
 * @typedef {Object} AddressPayload
 * @property {string} [line1]
 * @property {string} [line2]
 * @property {string} [city]
 * @property {string} [postcode]
 * @property {string} [country]
 */

/**
 * @typedef {Object} CreateBookingPayload
 * @property {string} serviceId
 * @property {number[]} dates
 * @property {string[]} resourceIds
 * @property {string} [startTime]
 * @property {string} [endTime]
 * @property {string} [comment]
 * @property {string} [paymentMethod]
 * @property {AddressPayload} [pickupAddress]
 * @property {AddressPayload} [dropoffAddress]
 */

/**
 * @typedef {Object} RescheduleBookingPayload
 * @property {string} sessionId
 * @property {number} newDate
 * @property {string} [newStartTime]
 * @property {string} [newEndTime]
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * @param {CreateBookingPayload} data
 * @returns {string[]}
 */
export function validateCreateBooking(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  if (!data.serviceId || typeof data.serviceId !== 'string') {
    errors.push('serviceId is required')
  } else if (!UUID_RE.test(data.serviceId)) {
    errors.push('serviceId must be a valid UUID')
  }

  if (!Array.isArray(data.dates) || data.dates.length === 0) {
    errors.push('dates must be a non-empty array')
  }

  if (!Array.isArray(data.resourceIds) || data.resourceIds.length === 0) {
    errors.push('resourceIds must be a non-empty array')
  } else {
    data.resourceIds.forEach((id, i) => {
      if (!UUID_RE.test(id)) {
        errors.push(`resourceIds[${i}] must be a valid UUID`)
      }
    })
  }

  return errors
}

/**
 * @param {RescheduleBookingPayload} data
 * @returns {string[]}
 */
export function validateRescheduleBooking(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  if (!data.sessionId || typeof data.sessionId !== 'string') {
    errors.push('sessionId is required')
  } else if (!UUID_RE.test(data.sessionId)) {
    errors.push('sessionId must be a valid UUID')
  }

  if (data.newDate == null) {
    errors.push('newDate is required')
  }

  return errors
}
