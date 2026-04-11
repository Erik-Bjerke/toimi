/**
 * @typedef {Object} StatusTransitionPayload
 * @property {string} sessionId
 * @property {string} newStatus
 */

/**
 * @typedef {Object} SessionReportPayload
 * @property {number} [checkInTime]
 * @property {number} [checkOutTime]
 * @property {string} [notes]
 */

/**
 * @typedef {Object} CancelSessionPayload
 * @property {string} sessionId
 * @property {string} [reason]
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * @param {StatusTransitionPayload} data
 * @returns {string[]}
 */
export function validateStatusTransition(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  if (!data.sessionId || typeof data.sessionId !== 'string') {
    errors.push('sessionId is required')
  } else if (!UUID_RE.test(data.sessionId)) {
    errors.push('sessionId must be a valid UUID')
  }

  if (!data.newStatus || typeof data.newStatus !== 'string') {
    errors.push('newStatus is required')
  }

  return errors
}

/**
 * @param {SessionReportPayload} data
 * @returns {string[]}
 */
export function validateSessionReport(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  const hasAny = data.checkInTime != null || data.checkOutTime != null || (data.notes != null && data.notes !== '')
  if (!hasAny) {
    errors.push('at least one field is required (checkInTime, checkOutTime, or notes)')
  }

  return errors
}

/**
 * @param {CancelSessionPayload} data
 * @returns {string[]}
 */
export function validateCancelSession(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  if (!data.sessionId || typeof data.sessionId !== 'string') {
    errors.push('sessionId is required')
  } else if (!UUID_RE.test(data.sessionId)) {
    errors.push('sessionId must be a valid UUID')
  }

  return errors
}
