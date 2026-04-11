/**
 * @typedef {Object} OtpRequest
 * @property {string} phone
 */

/**
 * @typedef {Object} LoginPayload
 * @property {string} phone
 * @property {string} [code]
 * @property {string} [password]
 */

/**
 * @typedef {Object} PasswordPayload
 * @property {string} [currentPassword]
 * @property {string} newPassword
 */

/**
 * @typedef {Object} ShadowLoginPayload
 * @property {string} userId
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Validates a phone number format.
 * Accepts GB local (0xxxxxxxxxx), international GB (+44xxxxxxxxxx),
 * international PL (+48xxxxxxxxx), international USA (+1xxxxxxxxxxxx).
 * @param {string} phone
 * @returns {boolean}
 */
function isValidPhone(phone) {
  if (typeof phone !== 'string') return false
  const cleaned = phone.replace(/ /g, '')
  const isGBLocal = /^0\d{10}$/.test(cleaned)
  const isGBIntl = /^\+44\d{10}$/.test(cleaned)
  const isPLIntl = /^\+48\d{9}$/.test(cleaned)
  const isUSIntl = /^\+1\d{10,11}$/.test(cleaned)
  return isGBLocal || isGBIntl || isPLIntl || isUSIntl
}

/**
 * @param {OtpRequest} data
 * @returns {string[]}
 */
export function validateOtpRequest(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']
  if (!data.phone || typeof data.phone !== 'string') {
    errors.push('phone is required')
  } else if (!isValidPhone(data.phone)) {
    errors.push('phone format is invalid')
  }
  return errors
}

/**
 * @param {LoginPayload} data
 * @returns {string[]}
 */
export function validateLoginPayload(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']
  if (!data.phone || typeof data.phone !== 'string') {
    errors.push('phone is required')
  } else if (!isValidPhone(data.phone)) {
    errors.push('phone format is invalid')
  }
  if (!data.code && !data.password) {
    errors.push('either code or password is required')
  }
  return errors
}

/**
 * @param {PasswordPayload} data
 * @returns {string[]}
 */
export function validatePasswordPayload(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']
  if (!data.newPassword || typeof data.newPassword !== 'string') {
    errors.push('newPassword is required')
  } else if (data.newPassword.length < 8) {
    errors.push('newPassword must be at least 8 characters')
  }
  return errors
}

/**
 * @param {ShadowLoginPayload} data
 * @returns {string[]}
 */
export function validateShadowLoginPayload(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']
  if (!data.userId || typeof data.userId !== 'string') {
    errors.push('userId is required')
  } else if (!UUID_RE.test(data.userId)) {
    errors.push('userId must be a valid UUID')
  }
  return errors
}
