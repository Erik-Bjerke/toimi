/**
 * @typedef {Object} CreateUserPayload
 * @property {string} name
 * @property {string} phone
 * @property {string} [email]
 * @property {'admin'|'staff'|'client'|'guest'} role
 */

/**
 * @typedef {Object} UpdateUserPayload
 * @property {string} [name]
 * @property {string} [phone]
 * @property {string} [email]
 * @property {string} [address]
 * @property {string} [city]
 * @property {string} [postcode]
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const VALID_ROLES = ['admin', 'staff', 'client', 'guest']

/**
 * @param {string} phone
 * @returns {boolean}
 */
export function isValidPhone(phone) {
  if (typeof phone !== 'string') return false
  const cleaned = phone.replace(/ /g, '')
  const isGBLocal = /^0\d{10}$/.test(cleaned)
  const isGBIntl = /^\+44\d{10}$/.test(cleaned)
  const isPLIntl = /^\+48\d{9}$/.test(cleaned)
  const isUSIntl = /^\+1\d{10,11}$/.test(cleaned)
  return isGBLocal || isGBIntl || isPLIntl || isUSIntl
}

/**
 * @param {string} email
 * @returns {boolean}
 */
export function isValidEmail(email) {
  if (typeof email !== 'string') return false
  return EMAIL_RE.test(email)
}

/**
 * @param {string} id
 * @returns {boolean}
 */
export function isValidUUID(id) {
  if (typeof id !== 'string') return false
  return UUID_RE.test(id)
}

/**
 * @param {CreateUserPayload} data
 * @returns {string[]}
 */
export function validateCreateUser(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']
  if (!data.name || typeof data.name !== 'string') {
    errors.push('name is required')
  }
  if (!data.phone || typeof data.phone !== 'string') {
    errors.push('phone is required')
  } else if (!isValidPhone(data.phone)) {
    errors.push('phone format is invalid')
  }
  if (data.email != null && data.email !== '' && !isValidEmail(data.email)) {
    errors.push('email format is invalid')
  }
  if (!data.role || typeof data.role !== 'string') {
    errors.push('role is required')
  } else if (!VALID_ROLES.includes(data.role)) {
    errors.push(`role must be one of: ${VALID_ROLES.join(', ')}`)
  }
  return errors
}

/**
 * @param {UpdateUserPayload} data
 * @returns {string[]}
 */
export function validateUpdateUser(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']
  const fields = ['name', 'phone', 'email', 'address', 'city', 'postcode']
  const hasAny = fields.some((f) => data[f] != null && data[f] !== '')
  if (!hasAny) {
    errors.push('at least one field is required')
  }
  if (data.phone != null && data.phone !== '' && !isValidPhone(data.phone)) {
    errors.push('phone format is invalid')
  }
  if (data.email != null && data.email !== '' && !isValidEmail(data.email)) {
    errors.push('email format is invalid')
  }
  return errors
}

/**
 * @param {CreateUserPayload[]} users
 * @returns {string[]}
 */
export function validateBulkCreateUsers(users) {
  const errors = []
  if (!Array.isArray(users)) return ['users must be an array']
  if (users.length === 0) return ['users array is empty']
  users.forEach((user, i) => {
    const userErrors = validateCreateUser(user)
    userErrors.forEach((e) => errors.push(`users[${i}]: ${e}`))
  })
  return errors
}
