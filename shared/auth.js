/**
 * @typedef {Object} OtpRequest
 * @property {string} phone
 */

/**
 * @typedef {Object} LoginPayload
 * @property {string} identifier - email or phone
 * @property {string} password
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
  if (!data.identifier || typeof data.identifier !== 'string' || !data.identifier.trim()) {
    errors.push('identifier is required (email or phone)')
  }
  if (!data.password || typeof data.password !== 'string') {
    errors.push('password is required')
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

// ─── Signup validators ───────────────────────────────────────────────────────

/**
 * @typedef {Object} SignupStartPayload
 * @property {string} phone
 * @property {string} name
 * @property {string} [email]
 * @property {string} [password]
 */

/**
 * @typedef {Object} SignupCompanyPayload
 * @property {string} phone
 * @property {string} code - OTP verification code
 * @property {string} name - User's name
 * @property {string} [email]
 * @property {string} [password]
 * @property {string} companyName
 * @property {string} [address]
 * @property {string} [city]
 * @property {string} [postcode]
 * @property {string} [businessType]
 */

/**
 * @typedef {Object} SignupJoinPayload
 * @property {string} phone
 * @property {string} code - OTP verification code
 * @property {string} name - User's name
 * @property {string} [email]
 * @property {string} [password]
 * @property {string} invitationId - Company membership invitation ID
 */

/**
 * @typedef {Object} SignupPaymentPayload
 * @property {string} companyId
 */

/**
 * @param {SignupStartPayload} data
 * @returns {string[]}
 */
export function validateSignupStartPayload(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']
  if (!data.phone || typeof data.phone !== 'string') {
    errors.push('phone is required')
  } else if (!isValidPhone(data.phone)) {
    errors.push('phone format is invalid')
  }
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    errors.push('name is required')
  }
  if (data.email != null && typeof data.email === 'string' && data.email.trim()) {
    if (!isValidEmail(data.email)) {
      errors.push('email format is invalid')
    }
  }
  if (data.password != null) {
    if (typeof data.password !== 'string') {
      errors.push('password must be a string')
    } else if (data.password.length < 8) {
      errors.push('password must be at least 8 characters')
    }
  }
  return errors
}

/**
 * @param {SignupCompanyPayload} data
 * @returns {string[]}
 */
export function validateSignupCompanyPayload(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']
  if (!data.phone || typeof data.phone !== 'string') {
    errors.push('phone is required')
  } else if (!isValidPhone(data.phone)) {
    errors.push('phone format is invalid')
  }
  if (!data.code || typeof data.code !== 'string') {
    errors.push('code is required')
  }
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    errors.push('name is required')
  }
  if (data.email != null && typeof data.email === 'string' && data.email.trim()) {
    if (!isValidEmail(data.email)) {
      errors.push('email format is invalid')
    }
  }
  if (data.password != null) {
    if (typeof data.password !== 'string') {
      errors.push('password must be a string')
    } else if (data.password.length < 8) {
      errors.push('password must be at least 8 characters')
    }
  }
  if (!data.companyName || typeof data.companyName !== 'string' || !data.companyName.trim()) {
    errors.push('companyName is required')
  }
  return errors
}

/**
 * @param {SignupJoinPayload} data
 * @returns {string[]}
 */
export function validateSignupJoinPayload(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']
  if (!data.phone || typeof data.phone !== 'string') {
    errors.push('phone is required')
  } else if (!isValidPhone(data.phone)) {
    errors.push('phone format is invalid')
  }
  if (!data.code || typeof data.code !== 'string') {
    errors.push('code is required')
  }
  if (!data.name || typeof data.name !== 'string' || !data.name.trim()) {
    errors.push('name is required')
  }
  if (data.email != null && typeof data.email === 'string' && data.email.trim()) {
    if (!isValidEmail(data.email)) {
      errors.push('email format is invalid')
    }
  }
  if (data.password != null) {
    if (typeof data.password !== 'string') {
      errors.push('password must be a string')
    } else if (data.password.length < 8) {
      errors.push('password must be at least 8 characters')
    }
  }
  if (!data.invitationId || typeof data.invitationId !== 'string') {
    errors.push('invitationId is required')
  } else if (!UUID_RE.test(data.invitationId)) {
    errors.push('invitationId must be a valid UUID')
  }
  return errors
}

/**
 * @param {SignupPaymentPayload} data
 * @returns {string[]}
 */
export function validateSignupPaymentPayload(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']
  if (!data.companyId || typeof data.companyId !== 'string') {
    errors.push('companyId is required')
  } else if (!UUID_RE.test(data.companyId)) {
    errors.push('companyId must be a valid UUID')
  }
  return errors
}

/**
 * @param {string} email
 * @returns {boolean}
 */
function isValidEmail(email) {
  if (typeof email !== 'string') return false
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
}
