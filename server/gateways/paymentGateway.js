/**
 * @typedef {Object} PaymentCustomer
 * @property {string} id - Gateway-specific customer ID
 * @property {string} email
 * @property {string} name
 */

/**
 * @typedef {Object} PaymentIntent
 * @property {string} id - Gateway-specific intent ID
 * @property {number} amount - Amount in smallest currency unit (e.g., cents)
 * @property {string} currency
 * @property {string} status
 * @property {string} clientSecret - Client-side secret for confirming payment
 */

/**
 * @typedef {Object} SetupIntent
 * @property {string} id
 * @property {string} clientSecret
 */

/**
 * @typedef {Object} ConnectedAccount
 * @property {string} id - Gateway-specific account ID
 * @property {boolean} chargesEnabled
 * @property {boolean} payoutsEnabled
 * @property {Object} balance
 */

/**
 * @typedef {Object} PaymentMethod
 * @property {string} id
 * @property {string} brand
 * @property {string} last4
 * @property {number} expMonth
 * @property {number} expYear
 */

/**
 * @typedef {Object} RefundResult
 * @property {string} id
 * @property {number} amount
 * @property {string} status
 */

/**
 * @typedef {Object} PayoutResult
 * @property {string} id
 * @property {number} amount
 * @property {string} currency
 * @property {string} status
 * @property {Date} arrivalDate
 */

/**
 * Payment_Gateway interface — all payment modules must implement these methods.
 * No provider-specific types or concepts may leak through this interface.
 *
 * @interface PaymentGateway
 */
const PaymentGateway = {
  /**
   * Create a customer record in the payment provider.
   * @param {{ email: string, name: string, metadata?: Object }} params
   * @returns {Promise<PaymentCustomer>}
   */
  createCustomer: async (params) => {},

  /**
   * Create a payment intent for charging a customer.
   * @param {{ amount: number, currency: string, customerId: string, connectedAccountId: string, metadata?: Object }} params
   * @returns {Promise<PaymentIntent>}
   */
  createPaymentIntent: async (params) => {},

  /**
   * Create a setup intent for saving a payment method without charging.
   * @param {{ customerId: string }} params
   * @returns {Promise<SetupIntent>}
   */
  createSetupIntent: async (params) => {},

  /**
   * Process a refund for a previous payment.
   * @param {{ paymentIntentId: string, amount?: number, reason?: string }} params
   * @returns {Promise<RefundResult>}
   */
  processRefund: async (params) => {},

  /**
   * Execute a payout to a connected account.
   * @param {{ connectedAccountId: string, amount: number, currency: string }} params
   * @returns {Promise<PayoutResult>}
   */
  executePayout: async (params) => {},

  /**
   * Retrieve a connected account's details.
   * @param {{ connectedAccountId: string }} params
   * @returns {Promise<ConnectedAccount>}
   */
  getAccount: async (params) => {},

  /**
   * Retrieve the balance for a connected account.
   * @param {{ connectedAccountId: string }} params
   * @returns {Promise<Object>}
   */
  getAccountBalance: async (params) => {},

  /**
   * Check whether a connected account has charges enabled.
   * @param {{ connectedAccountId: string }} params
   * @returns {Promise<boolean>}
   */
  checkChargesEnabled: async (params) => {},

  /**
   * Create an onboarding link for a connected account.
   * @param {{ connectedAccountId: string, returnUrl: string, refreshUrl: string }} params
   * @returns {Promise<{ url: string }>}
   */
  createOnboardingLink: async (params) => {},

  /**
   * Attach a payment method to a customer.
   * @param {{ customerId: string, paymentMethodId: string }} params
   * @returns {Promise<PaymentMethod>}
   */
  attachPaymentMethod: async (params) => {},

  /**
   * Detach a payment method from a customer.
   * @param {{ customerId: string, paymentMethodId: string }} params
   * @returns {Promise<{ id: string }>}
   */
  detachPaymentMethod: async (params) => {},

  /**
   * Handle an incoming platform webhook from the payment provider.
   * Verifies the signature and returns a normalized event with generic types.
   * @param {Buffer|string} rawBody - The raw request body
   * @param {string} signature - The webhook signature header
   * @returns {Promise<{ type: string, data: Object }>}
   */
  handleWebhook: async (rawBody, signature) => {},

  /**
   * Handle an incoming connected-account webhook from the payment provider.
   * Verifies the signature and returns a normalized event with generic types.
   * Not all gateways support connected accounts — implementations may throw if unsupported.
   * @param {Buffer|string} rawBody - The raw request body
   * @param {string} signature - The webhook signature header
   * @returns {Promise<{ type: string, data: Object }>}
   */
  handleConnectWebhook: async (rawBody, signature) => {},

  /**
   * Create a subscription for a customer.
   * @param {{ customerId: string, priceId: string, metadata?: Object }} params
   * @returns {Promise<{ id: string, status: string }>}
   */
  createSubscription: async (params) => {},

  /**
   * Cancel an existing subscription.
   * @param {{ subscriptionId: string }} params
   * @returns {Promise<{ id: string, status: string }>}
   */
  cancelSubscription: async (params) => {},
}

export default PaymentGateway
