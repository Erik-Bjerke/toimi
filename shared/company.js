/**
 * @typedef {Object} UpdateCompanyPayload
 * @property {string} [name]
 * @property {string} [address]
 * @property {string} [city]
 * @property {string} [postcode]
 */

/**
 * @typedef {Object} CompanySettingsPayload
 * @property {string} key
 * @property {*} value
 */

/**
 * @typedef {Object} WorkdaysPayload
 * @property {boolean} [monday]
 * @property {boolean} [tuesday]
 * @property {boolean} [wednesday]
 * @property {boolean} [thursday]
 * @property {boolean} [friday]
 * @property {boolean} [saturday]
 * @property {boolean} [sunday]
 */

const DAY_KEYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

/**
 * @param {UpdateCompanyPayload} data
 * @returns {string[]}
 */
export function validateUpdateCompany(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  const fields = ['name', 'address', 'city', 'postcode', 'chat_enabled']
  const hasAny = fields.some((f) => data[f] != null && data[f] !== '')
  if (!hasAny) {
    errors.push('at least one field is required')
  }

  if (data.chat_enabled !== undefined && typeof data.chat_enabled !== 'boolean') {
    errors.push('chat_enabled must be a boolean')
  }

  return errors
}

/**
 * @param {CompanySettingsPayload} data
 * @returns {string[]}
 */
export function validateCompanySettings(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  if (!data.key || typeof data.key !== 'string') {
    errors.push('key is required and must be a string')
  }

  if (data.value === undefined || data.value === null) {
    errors.push('value is required')
  }

  return errors
}

/**
 * @param {WorkdaysPayload} workdays
 * @returns {string[]}
 */
export function validateWorkdays(workdays) {
  const errors = []
  if (!workdays || typeof workdays !== 'object') return ['workdays payload is required']

  for (const key of Object.keys(workdays)) {
    if (!DAY_KEYS.includes(key)) {
      errors.push(`unknown day key: ${key}`)
    } else if (typeof workdays[key] !== 'boolean') {
      errors.push(`${key} must be a boolean`)
    }
  }

  return errors
}
