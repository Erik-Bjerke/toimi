/**
 * @typedef {Object} CreateResourcePayload
 * @property {string} name
 * @property {string} ownerId
 * @property {string} companyId
 * @property {Object} [data]
 */

/**
 * @typedef {Object} UpdateResourcePayload
 * @property {string} [name]
 * @property {Object} [data]
 */

/**
 * @typedef {Object} ResourceRecordPayload
 * @property {string} recordType
 * @property {string} [status]
 * @property {string} [nextDueDate]
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * @param {CreateResourcePayload} data
 * @returns {string[]}
 */
export function validateCreateResource(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  if (!data.name || typeof data.name !== 'string') {
    errors.push('name is required')
  }

  if (!data.ownerId || typeof data.ownerId !== 'string') {
    errors.push('ownerId is required')
  } else if (!UUID_RE.test(data.ownerId)) {
    errors.push('ownerId must be a valid UUID')
  }

  if (!data.companyId || typeof data.companyId !== 'string') {
    errors.push('companyId is required')
  } else if (!UUID_RE.test(data.companyId)) {
    errors.push('companyId must be a valid UUID')
  }

  return errors
}

/**
 * @param {UpdateResourcePayload} data
 * @returns {string[]}
 */
export function validateUpdateResource(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  const hasAny = (data.name != null && data.name !== '') || data.data != null
  if (!hasAny) {
    errors.push('at least one field is required (name or data)')
  }

  return errors
}

/**
 * @param {ResourceRecordPayload} data
 * @returns {string[]}
 */
export function validateResourceRecord(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  if (!data.recordType || typeof data.recordType !== 'string') {
    errors.push('recordType is required')
  }

  return errors
}
