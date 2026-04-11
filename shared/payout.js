/**
 * @typedef {Object} CreatePayoutPayload
 * @property {string} companyId
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * @param {CreatePayoutPayload} data
 * @returns {string[]}
 */
export function validateCreatePayout(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  if (!data.companyId || typeof data.companyId !== 'string') {
    errors.push('companyId is required')
  } else if (!UUID_RE.test(data.companyId)) {
    errors.push('companyId must be a valid UUID')
  }

  return errors
}
