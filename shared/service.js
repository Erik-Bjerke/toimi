/**
 * @typedef {Object} CreateServicePayload
 * @property {string} name
 * @property {string} type
 * @property {string} companyId
 * @property {'drop_off_first'|'pickup_first'|'check_in_out'|'bidirectional'} [bookingFlowType]
 * @property {number} [pricing]
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const BOOKING_FLOW_TYPES = ['drop_off_first', 'pickup_first', 'check_in_out', 'bidirectional']

/**
 * @param {CreateServicePayload} data
 * @returns {string[]}
 */
export function validateCreateService(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  if (!data.name || typeof data.name !== 'string') {
    errors.push('name is required')
  }

  if (!data.type || typeof data.type !== 'string') {
    errors.push('type is required')
  }

  if (!data.companyId || typeof data.companyId !== 'string') {
    errors.push('companyId is required')
  } else if (!UUID_RE.test(data.companyId)) {
    errors.push('companyId must be a valid UUID')
  }

  if (data.bookingFlowType != null && !BOOKING_FLOW_TYPES.includes(data.bookingFlowType)) {
    errors.push(`bookingFlowType must be one of: ${BOOKING_FLOW_TYPES.join(', ')}`)
  }

  if (data.pricing != null) {
    if (!Number.isInteger(data.pricing) || data.pricing < 0) {
      errors.push('pricing must be a non-negative integer')
    }
  }

  return errors
}

/**
 * @param {Object} data
 * @returns {string[]}
 */
export function validateUpdateService(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  const fields = ['name', 'type', 'companyId', 'bookingFlowType', 'pricing', 'enabled', 'color',
    'hour', 'endHour', 'cutOffTime', 'fetchTimesEnabled', 'fetchTimesDuration',
    'fetchTimesMandatory', 'fetchTimesFormat24h', 'fetchTimesPreventOverrun',
    'resourcesLimit', 'largeResourcesLimit', 'doLargeResourcesLimit',
    'dailyResourcesLimitEnabled', 'workdays', 'displayOrder', 'cancellation']
  const hasAny = fields.some((f) => data[f] != null)
  if (!hasAny) {
    errors.push('at least one field is required')
  }

  if (data.companyId != null && !UUID_RE.test(data.companyId)) {
    errors.push('companyId must be a valid UUID')
  }

  if (data.bookingFlowType != null && !BOOKING_FLOW_TYPES.includes(data.bookingFlowType)) {
    errors.push(`bookingFlowType must be one of: ${BOOKING_FLOW_TYPES.join(', ')}`)
  }

  if (data.pricing != null) {
    if (!Number.isInteger(data.pricing) || data.pricing < 0) {
      errors.push('pricing must be a non-negative integer')
    }
  }

  return errors
}
