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
 * All card data is tokenized client-side by the gateway's JS library (e.g.,
 * Stripe.js `createPaymentMethod()`, Mollie.js `createToken()`). The resulting
 * `cardToken` is sent to the server — no provider widgets or hosted pages are used.
 *
 * Validates: Requirements 14.4, 14.6, 14.10, 25.5, 25.6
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
   * Create a setup intent for saving a card.
   * The `cardToken` is obtained client-side from the gateway's tokenization
   * library and passed to the server, which creates the setup intent with
   * the token attached.
   * @param {string} cardToken - Token from client-side tokenization
   * @returns {Promise<{ id: string, clientSecret: string }>}
   */
  async function saveCard(cardToken) {
    loading.value = true
    try {
      const data = await $fetch('/api/profile/setup-intent', {
        method: 'POST',
        body: { cardToken },
      })
      return data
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
   * The `cardToken` is obtained client-side from the gateway's tokenization
   * library and passed to the server, which creates the payment with the
   * token attached — no hosted payment pages.
   * @param {{ amount: number, currency: string, cardToken: string }} params
   * @returns {Promise<{ id: string, clientSecret: string, status: string }>}
   */
  async function createPaymentIntent({ amount, currency, cardToken }) {
    const data = await $fetch('/api/booking/payment-intent', {
      method: 'POST',
      body: { amount, currency, cardToken },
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
