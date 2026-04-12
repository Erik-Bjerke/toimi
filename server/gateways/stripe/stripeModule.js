/**
 * Stripe_Module — Payment_Gateway implementation using Stripe API v2.
 *
 * All Stripe-specific types and SDK usage stay inside this module.
 * The module maps Stripe responses to the generic PaymentGateway types
 * defined in server/gateways/paymentGateway.js.
 */

import { registerGateway } from '../gatewayRegistry.js'
import {
  getStripeClient,
  formatAmount,
  mapStripeStatus,
  buildMetadata,
} from './helpers.js'

/**
 * @typedef {import('../paymentGateway.js').PaymentCustomer} PaymentCustomer
 * @typedef {import('../paymentGateway.js').PaymentIntent} PaymentIntent
 * @typedef {import('../paymentGateway.js').SetupIntent} SetupIntent
 * @typedef {import('../paymentGateway.js').ConnectedAccount} ConnectedAccount
 * @typedef {import('../paymentGateway.js').PaymentMethod} PaymentMethod
 * @typedef {import('../paymentGateway.js').RefundResult} RefundResult
 * @typedef {import('../paymentGateway.js').PayoutResult} PayoutResult
 */

/**
 * Normalize a Stripe webhook event into a generic shape.
 * Maps Stripe-specific event types to generic event types and normalizes
 * the data payload so downstream services never see Stripe-specific fields.
 * @param {Object} event - Raw Stripe event from constructEvent
 * @returns {{ type: string, data: Object }}
 */
function normalizeWebhookEvent(event) {
  const obj = event.data.object

  // Map Stripe event types to generic gateway event types
  const typeMap = {
    'customer.subscription.created': 'subscription.created',
    'customer.subscription.updated': 'subscription.updated',
    'customer.subscription.deleted': 'subscription.deleted',
    'invoice.payment_failed': 'subscription.payment_failed',
    'account.updated': 'connected_account.updated',
    'payment_intent.succeeded': 'payment.succeeded',
    'payment_intent.payment_failed': 'payment.failed',
    'payout.paid': 'payout.paid',
    'payout.failed': 'payout.failed',
  }

  const genericType = typeMap[event.type] || event.type

  // Normalize subscription events
  if (event.type.startsWith('customer.subscription.')) {
    const plan = obj.items?.data?.[0]?.plan || obj.plan || {}
    return {
      type: genericType,
      data: {
        gatewaySubscriptionId: obj.id,
        companyId: obj.metadata?.company_id || null,
        planName: plan.nickname || plan.product || null,
        planId: plan.id || null,
        planAmount: plan.amount || null,
        planCurrency: plan.currency || null,
        planInterval: plan.interval || null,
        status: mapStripeStatus(obj.status || 'active'),
        trialStart: obj.trial_start ? new Date(obj.trial_start * 1000) : null,
        trialEnd: obj.trial_end ? new Date(obj.trial_end * 1000) : null,
        currentPeriodStart: obj.current_period_start
          ? new Date(obj.current_period_start * 1000)
          : null,
        currentPeriodEnd: obj.current_period_end
          ? new Date(obj.current_period_end * 1000)
          : null,
      },
    }
  }

  // Normalize invoice.payment_failed
  if (event.type === 'invoice.payment_failed') {
    return {
      type: genericType,
      data: {
        gatewayInvoiceId: obj.id,
        gatewaySubscriptionId: obj.subscription || null,
      },
    }
  }

  // Normalize account.updated (connected account)
  if (event.type === 'account.updated') {
    return {
      type: genericType,
      data: {
        connectedAccountId: obj.id,
        chargesEnabled: obj.charges_enabled || false,
        payoutsEnabled: obj.payouts_enabled || false,
      },
    }
  }

  // Normalize payment_intent events
  if (event.type.startsWith('payment_intent.')) {
    return {
      type: genericType,
      data: {
        paymentIntentId: obj.id,
        amount: obj.amount,
        currency: obj.currency,
        status: mapStripeStatus(obj.status),
      },
    }
  }

  // Normalize payout events
  if (event.type.startsWith('payout.')) {
    return {
      type: genericType,
      data: {
        payoutId: obj.id,
        amount: obj.amount,
        currency: obj.currency,
        status: mapStripeStatus(obj.status || event.type.split('.')[1]),
      },
    }
  }

  // Fallback — pass through with generic type
  return { type: genericType, data: obj }
}

/** @type {import('../paymentGateway.js').default} */
const stripeModule = {
  /**
   * Create a customer record in Stripe.
   * @param {{ email: string, name: string, metadata?: Object }} params
   * @returns {Promise<PaymentCustomer>}
   */
  async createCustomer({ email, name, metadata }) {
    const stripe = await getStripeClient()
    const customer = await stripe.customers.create({
      email,
      name,
      metadata: buildMetadata(metadata),
    })
    return { id: customer.id, email: customer.email || email, name: customer.name || name }
  },

  /**
   * Create a payment intent for charging a customer.
   * Uses application_fee_amount and transfer_data for Connect.
   * @param {{ amount: number, currency: string, customerId: string, connectedAccountId: string, metadata?: Object }} params
   * @returns {Promise<PaymentIntent>}
   */
  async createPaymentIntent({ amount, currency, customerId, connectedAccountId, metadata }) {
    const stripe = await getStripeClient()
    const params = {
      amount: formatAmount(amount),
      currency: currency.toLowerCase(),
      customer: customerId,
      metadata: buildMetadata(metadata),
      automatic_payment_methods: { enabled: true },
    }

    if (connectedAccountId) {
      params.transfer_data = { destination: connectedAccountId }
    }

    const intent = await stripe.paymentIntents.create(params)
    return {
      id: intent.id,
      amount: intent.amount,
      currency: intent.currency,
      status: mapStripeStatus(intent.status),
      clientSecret: intent.client_secret || '',
    }
  },

  /**
   * Create a setup intent for saving a payment method without charging.
   * @param {{ customerId: string }} params
   * @returns {Promise<SetupIntent>}
   */
  async createSetupIntent({ customerId }) {
    const stripe = await getStripeClient()
    const intent = await stripe.setupIntents.create({
      customer: customerId,
      automatic_payment_methods: { enabled: true },
    })
    return {
      id: intent.id,
      clientSecret: intent.client_secret || '',
    }
  },

  /**
   * Process a refund for a previous payment.
   * @param {{ paymentIntentId: string, amount?: number, reason?: string }} params
   * @returns {Promise<RefundResult>}
   */
  async processRefund({ paymentIntentId, amount, reason }) {
    const stripe = await getStripeClient()
    const params = { payment_intent: paymentIntentId }
    if (amount != null) {
      params.amount = formatAmount(amount)
    }
    if (reason) {
      params.reason = reason
    }
    const refund = await stripe.refunds.create(params)
    return {
      id: refund.id,
      amount: refund.amount,
      status: mapStripeStatus(refund.status || 'pending'),
    }
  },

  /**
   * Execute a payout (transfer) to a connected account.
   * @param {{ connectedAccountId: string, amount: number, currency: string }} params
   * @returns {Promise<PayoutResult>}
   */
  async executePayout({ connectedAccountId, amount, currency }) {
    const stripe = await getStripeClient()
    const transfer = await stripe.transfers.create({
      amount: formatAmount(amount),
      currency: currency.toLowerCase(),
      destination: connectedAccountId,
    })
    return {
      id: transfer.id,
      amount: transfer.amount,
      currency: transfer.currency,
      status: mapStripeStatus('paid'),
      arrivalDate: new Date(transfer.created * 1000),
    }
  },

  /**
   * Retrieve a connected account's details.
   * @param {{ connectedAccountId: string }} params
   * @returns {Promise<ConnectedAccount>}
   */
  async getAccount({ connectedAccountId }) {
    const stripe = await getStripeClient()
    const account = await stripe.accounts.retrieve(connectedAccountId)
    return {
      id: account.id,
      chargesEnabled: account.charges_enabled || false,
      payoutsEnabled: account.payouts_enabled || false,
      balance: {},
    }
  },

  /**
   * Retrieve the balance for a connected account.
   * @param {{ connectedAccountId: string }} params
   * @returns {Promise<Object>}
   */
  async getAccountBalance({ connectedAccountId }) {
    const stripe = await getStripeClient()
    const balance = await stripe.balance.retrieve({
      stripeAccount: connectedAccountId,
    })
    return {
      available: (balance.available || []).map((b) => ({
        amount: b.amount,
        currency: b.currency,
      })),
      pending: (balance.pending || []).map((b) => ({
        amount: b.amount,
        currency: b.currency,
      })),
    }
  },

  /**
   * Check whether a connected account has charges enabled.
   * @param {{ connectedAccountId: string }} params
   * @returns {Promise<boolean>}
   */
  async checkChargesEnabled({ connectedAccountId }) {
    const stripe = await getStripeClient()
    const account = await stripe.accounts.retrieve(connectedAccountId)
    return account.charges_enabled || false
  },

  /**
   * Create an onboarding link for a connected account.
   * @param {{ connectedAccountId: string, returnUrl: string, refreshUrl: string }} params
   * @returns {Promise<{ url: string }>}
   */
  async createOnboardingLink({ connectedAccountId, returnUrl, refreshUrl }) {
    const stripe = await getStripeClient()
    const link = await stripe.accountLinks.create({
      account: connectedAccountId,
      return_url: returnUrl,
      refresh_url: refreshUrl,
      type: 'account_onboarding',
    })
    return { url: link.url }
  },

  /**
   * Attach a payment method to a customer and set it as default.
   * @param {{ customerId: string, paymentMethodId: string }} params
   * @returns {Promise<PaymentMethod>}
   */
  async attachPaymentMethod({ customerId, paymentMethodId }) {
    const stripe = await getStripeClient()
    const pm = await stripe.paymentMethods.attach(paymentMethodId, {
      customer: customerId,
    })

    // Set as default payment method
    await stripe.customers.update(customerId, {
      invoice_settings: { default_payment_method: paymentMethodId },
    })

    return {
      id: pm.id,
      brand: pm.card?.brand || 'unknown',
      last4: pm.card?.last4 || '0000',
      expMonth: pm.card?.exp_month || 0,
      expYear: pm.card?.exp_year || 0,
    }
  },

  /**
   * Detach a payment method from a customer.
   * @param {{ customerId: string, paymentMethodId: string }} params
   * @returns {Promise<{ id: string }>}
   */
  async detachPaymentMethod({ customerId, paymentMethodId }) {
    const stripe = await getStripeClient()
    const pm = await stripe.paymentMethods.detach(paymentMethodId)
    return { id: pm.id }
  },

  /**
   * Handle an incoming platform webhook from Stripe.
   * Verifies the signature and returns a normalized event with generic types.
   * Stripe-specific data shapes are mapped to generic structures here so that
   * downstream services never see Stripe-specific fields.
   * @param {Buffer|string} rawBody
   * @param {string} signature
   * @returns {Promise<{ type: string, data: Object }>}
   */
  async handleWebhook(rawBody, signature) {
    const stripe = await getStripeClient()
    const secret = process.env.STRIPE_WEBHOOK_SECRET
    if (!secret) {
      throw new Error('STRIPE_WEBHOOK_SECRET environment variable is not set')
    }
    const event = stripe.webhooks.constructEvent(rawBody, signature, secret)
    return normalizeWebhookEvent(event)
  },

  /**
   * Handle an incoming Connect webhook from Stripe.
   * Uses a separate webhook secret for Connect events.
   * @param {Buffer|string} rawBody
   * @param {string} signature
   * @returns {Promise<{ type: string, data: Object }>}
   */
  async handleConnectWebhook(rawBody, signature) {
    const stripe = await getStripeClient()
    const secret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET
    if (!secret) {
      throw new Error('STRIPE_CONNECT_WEBHOOK_SECRET environment variable is not set')
    }
    const event = stripe.webhooks.constructEvent(rawBody, signature, secret)
    return normalizeWebhookEvent(event)
  },

  /**
   * Create a subscription for a customer.
   * @param {{ customerId: string, priceId: string, metadata?: Object }} params
   * @returns {Promise<{ id: string, status: string }>}
   */
  async createSubscription({ customerId, priceId, metadata }) {
    const stripe = await getStripeClient()
    const subscription = await stripe.subscriptions.create({
      customer: customerId,
      items: [{ price: priceId }],
      metadata: buildMetadata(metadata),
      payment_behavior: 'default_incomplete',
      expand: ['latest_invoice.payment_intent'],
    })
    return {
      id: subscription.id,
      status: mapStripeStatus(subscription.status),
    }
  },

  /**
   * Cancel an existing subscription.
   * @param {{ subscriptionId: string }} params
   * @returns {Promise<{ id: string, status: string }>}
   */
  async cancelSubscription({ subscriptionId }) {
    const stripe = await getStripeClient()
    const subscription = await stripe.subscriptions.cancel(subscriptionId)
    return {
      id: subscription.id,
      status: mapStripeStatus(subscription.status),
    }
  },
}

// Register with the gateway registry on import
registerGateway('stripe', stripeModule)

export default stripeModule
