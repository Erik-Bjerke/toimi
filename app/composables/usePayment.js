/**
 * @typedef {Object} PaymentMethodInfo
 * @property {string} id
 * @property {string} brand
 * @property {string} last4
 * @property {number} expMonth
 * @property {number} expYear
 */

/**
 * Payment composable — card management, setup intents, payment intents via `useState`.
 * Uses `$fetch` for API calls to /api/profile/* and /api/booking/* endpoints.
 *
 * Validates: Requirements 14.6, 14.10, 25.5, 25.6
 */
export function usePayment() {
  const paymentMethod = useState('payment-method', () => null)
  const loading = useState('payment-loading', () => false)

  /**
   * Fetch the current user's saved payment method from profile.
   * @returns {Promise<void>}
   */
  async function fetchPaymentMethod() {
    loading.value = true
    try {
      const data = await $fetch('/api/profile')
      paymentMethod.value = data.user?.paymentMethod ?? null
    } catch {
      paymentMethod.value = null
    } finally {
      loading.value = false
    }
  }

  /**
   * Create a setup intent for saving a card via Stripe Elements.
   * Returns the client secret for frontend card confirmation.
   * @returns {Promise<string>} clientSecret
   */
  async function saveCard() {
    loading.value = true
    try {
      const data = await $fetch('/api/profile/setup-intent', {
        method: 'POST',
      })
      return data.clientSecret
    } finally {
      loading.value = false
    }
  }

  /**
   * Remove the saved payment method.
   * @returns {Promise<void>}
   */
  async function removeCard() {
    loading.value = true
    try {
      await $fetch('/api/profile/payment-method', {
        method: 'DELETE',
      })
      paymentMethod.value = null
    } finally {
      loading.value = false
    }
  }

  /**
   * Create a payment intent for checkout.
   * @param {number} amount - Amount in smallest currency unit
   * @param {string} currency - Currency code (e.g. 'eur')
   * @returns {Promise<{ clientSecret: string, paymentIntentId: string }>}
   */
  async function createPaymentIntent(amount, currency) {
    const data = await $fetch('/api/booking/payment-intent', {
      method: 'POST',
      body: { amount, currency },
    })
    return data
  }

  return {
    paymentMethod,
    loading,
    fetchPaymentMethod,
    saveCard,
    removeCard,
    createPaymentIntent,
  }
}
