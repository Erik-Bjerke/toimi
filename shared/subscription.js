/**
 * @typedef {Object} CheckoutPayload
 * @property {string} planId
 */

/**
 * @param {CheckoutPayload} data
 * @returns {string[]}
 */
export function validateCheckout(data) {
  const errors = []
  if (!data || typeof data !== 'object') return ['payload is required']

  if (!data.planId || typeof data.planId !== 'string') {
    errors.push('planId is required')
  }

  return errors
}
