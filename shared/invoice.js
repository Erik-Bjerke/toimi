/**
 * @typedef {Object} CreateInvoicePayload
 * @property {string} companyId
 * @property {string} userId
 * @property {InvoiceItemPayload[]} [items]
 */

/**
 * @typedef {Object} InvoiceItemPayload
 * @property {string} description
 * @property {number} amount
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * @param {CreateInvoicePayload} data
 * @returns {string[]}
 */
export function validateCreateInvoice(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  if (!data.companyId || typeof data.companyId !== 'string') {
    errors.push('companyId is required')
  } else if (!UUID_RE.test(data.companyId)) {
    errors.push('companyId must be a valid UUID')
  }

  if (!data.userId || typeof data.userId !== 'string') {
    errors.push('userId is required')
  } else if (!UUID_RE.test(data.userId)) {
    errors.push('userId must be a valid UUID')
  }

  if (data.items != null) {
    if (!Array.isArray(data.items)) {
      errors.push('items must be an array')
    } else {
      data.items.forEach((item, i) => {
        const itemErrors = validateInvoiceItem(item)
        itemErrors.forEach((e) => errors.push(`items[${i}]: ${e}`))
      })
    }
  }

  return errors
}

/**
 * @param {InvoiceItemPayload} data
 * @returns {string[]}
 */
export function validateInvoiceItem(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['item is required']

  if (!data.description || typeof data.description !== 'string') {
    errors.push('description is required')
  }

  if (data.amount == null) {
    errors.push('amount is required')
  } else if (!Number.isInteger(data.amount)) {
    errors.push('amount must be an integer')
  }

  return errors
}
