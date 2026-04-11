/**
 * @typedef {Object} CreateMandatePayload
 * @property {string} serviceId
 * @property {string[]} resourceIds
 * @property {'weekly'|'monthly_by_day'|'monthly_by_weekday'|'end_of_month'} scheduleType
 * @property {Object} scheduleConfig
 * @property {string} startDate
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SCHEDULE_TYPES = ['weekly', 'monthly_by_day', 'monthly_by_weekday', 'end_of_month']

/**
 * @param {CreateMandatePayload} data
 * @returns {string[]}
 */
export function validateCreateMandate(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  if (!data.serviceId || typeof data.serviceId !== 'string') {
    errors.push('serviceId is required')
  } else if (!UUID_RE.test(data.serviceId)) {
    errors.push('serviceId must be a valid UUID')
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

  if (!data.scheduleType || typeof data.scheduleType !== 'string') {
    errors.push('scheduleType is required')
  } else if (!SCHEDULE_TYPES.includes(data.scheduleType)) {
    errors.push(`scheduleType must be one of: ${SCHEDULE_TYPES.join(', ')}`)
  }

  if (!data.scheduleConfig || typeof data.scheduleConfig !== 'object') {
    errors.push('scheduleConfig is required')
  }

  if (!data.startDate || typeof data.startDate !== 'string') {
    errors.push('startDate is required')
  }

  return errors
}
