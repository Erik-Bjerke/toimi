/**
 * Mollie_Module — Payment_Gateway implementation using Mollie API v2.
 *
 * All Mollie-specific types and SDK usage stay inside this module.
 * The module maps Mollie responses to the generic PaymentGateway types
 * defined in server/gateways/paymentGateway.js.
 *
 * Key differences from Stripe:
 * - Amounts use { value: "10.50", currency: "EUR" } (decimal string, not integer cents)
 * - Card payments use Mollie Components (client-side tokenization) → cardToken
 *   passed to the API, no redirect to hosted payment pages
 * - After payment creation, the customer must be redirected to the 3DS
 *   authentication URL (_links.checkout) — returned as clientSecret
 * - Connected accounts use Mollie Connect (OAuth) with organization IDs
 * - Webhooks POST only the resource ID — you must fetch the resource to get status
 * - Subscriptions require a valid mandate (saved payment method) on the customer
 */

import { registerGateway } from '../gatewayRegistry.js'
import {
  getMollieClient,
  formatMollieAmount,
  parseMollieAmount,
  mapMollieStatus,
  buildMetadata,
} from './helpers.js'
import { getConfigValue } from '../configStore.js'
import { mollieOnboardingSchema, getMollieOnboardingSchema } from './onboardingSchema.js'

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
 * Normalize a Mollie webhook event into a generic shape.
 *
 * Mollie webhooks only POST the resource ID — the module must fetch the
 * resource to determine its type and status. This function handles that
 * fetch-and-normalize cycle.
 *
 * @param {string} resourceId - The ID posted by Mollie (e.g., "tr_xxx", "sub_xxx", "re_xxx")
 * @returns {Promise<{ type: string, data: Object }>}
 */
async function normalizeWebhookEvent(resourceId) {
  const mollie = await getMollieClient()

  // Mollie IDs have prefixes that indicate the resource type
  if (resourceId.startsWith('tr_')) {
    const payment = await mollie.payments.get(resourceId)
    return {
      type: payment.status === 'paid' ? 'payment.succeeded' : `payment.${payment.status}`,
      data: {
        paymentIntentId: payment.id,
        amount: parseMollieAmount(payment.amount.value),
        currency: payment.amount.currency,
        status: mapMollieStatus(payment.status),
      },
    }
  }

  if (resourceId.startsWith('sub_')) {
    // Subscription webhooks include the customer ID in the URL params,
    // but we can also extract it from the subscription resource.
    // For now, we fetch via a search or the caller provides context.
    // Mollie subscription webhooks are typically handled via payment webhooks.
    return {
      type: 'subscription.updated',
      data: {
        gatewaySubscriptionId: resourceId,
        status: 'active',
      },
    }
  }

  if (resourceId.startsWith('re_')) {
    const refund = await mollie.paymentRefunds.get(resourceId)
    return {
      type: `refund.${refund.status}`,
      data: {
        refundId: refund.id,
        amount: parseMollieAmount(refund.amount.value),
        status: mapMollieStatus(refund.status),
      },
    }
  }

  // Fallback
  return { type: 'unknown', data: { id: resourceId } }
}

/** @type {import('../paymentGateway.js').default} */
const mollieModule = {
  /** @type {import('../paymentGateway.js').GatewayConfigSchema} */
  configSchema: {
    fields: [
      // ─── Test credentials ──────────────────────────────────────────
      {
        key: 'apiKey',
        label: 'gateway.mollie.apiKey',
        type: 'secret',
        required: true,
        group: 'test',
        placeholder: 'test_...',
        helpText: 'gateway.mollie.help.apiKey',
        validation: { pattern: '^test_', message: 'gateway.mollie.validation.testApiKey' },
      },
      {
        key: 'clientId',
        label: 'gateway.mollie.clientId',
        type: 'secret',
        required: false,
        group: 'test',
        placeholder: 'app_...',
        helpText: 'gateway.mollie.help.clientId',
      },
      {
        key: 'appUrl',
        label: 'gateway.mollie.appUrl',
        type: 'url',
        required: false,
        group: 'test',
        placeholder: 'https://localhost:3000',
        helpText: 'gateway.mollie.help.appUrl',
        defaultValue: 'https://localhost:3000',
      },
      // ─── Live credentials ──────────────────────────────────────────
      {
        key: 'apiKey',
        label: 'gateway.mollie.apiKey',
        type: 'secret',
        required: true,
        group: 'live',
        placeholder: 'live_...',
        helpText: 'gateway.mollie.help.apiKey',
        validation: { pattern: '^live_', message: 'gateway.mollie.validation.liveApiKey' },
      },
      {
        key: 'clientId',
        label: 'gateway.mollie.clientId',
        type: 'secret',
        required: false,
        group: 'live',
        placeholder: 'app_...',
        helpText: 'gateway.mollie.help.clientId',
      },
      {
        key: 'appUrl',
        label: 'gateway.mollie.appUrl',
        type: 'url',
        required: true,
        group: 'live',
        placeholder: 'https://your-domain.com',
        helpText: 'gateway.mollie.help.appUrl',
      },
    ],
    groups: ['test', 'live'],
  },

  webhookSignatureHeader: null,

  onboardingSchema: mollieOnboardingSchema,

  getOnboardingSchema: getMollieOnboardingSchema,
  /**
   * Create a customer record in Mollie.
   * @param {{ email: string, name: string, metadata?: Object }} params
   * @returns {Promise<PaymentCustomer>}
   */
  async createCustomer({ email, name, metadata }) {
    const mollie = await getMollieClient()
    const customer = await mollie.customers.create({
      name,
      email,
      metadata: buildMetadata(metadata),
    })
    return { id: customer.id, email: customer.email || email, name: customer.name || name }
  },

  /**
   * Create a payment using a card token from Mollie Components.
   *
   * The frontend collects card details via Mollie Components (Mollie.js),
   * which tokenizes them into a `cardToken`. That token is passed here via
   * the `cardToken` param. The payment is created with `method: 'creditcard'`
   * and the token — no redirect to Mollie's hosted payment page.
   *
   * The returned `clientSecret` is the 3DS authentication URL from
   * `_links.checkout`. The frontend must redirect the customer there for
   * 3DS verification, after which they return to the configured `redirectUrl`.
   *
   * If no `cardToken` is provided, the payment falls back to Mollie's
   * standard redirect flow (useful for non-card methods like iDEAL, Bancontact).
   *
   * @param {{ amount: number, currency: string, customerId: string, connectedAccountId?: string, cardToken?: string, metadata?: Object }} params
   * @returns {Promise<PaymentIntent>}
   */
  async createPaymentIntent({ amount, currency, customerId, connectedAccountId, cardToken, metadata }) {
    const mollie = await getMollieClient()
    const baseUrl = getConfigValue('mollie', 'appUrl') || 'https://localhost:3000'

    const params = {
      amount: { value: formatMollieAmount(amount), currency: currency.toUpperCase() },
      description: metadata?.description || 'Payment',
      customerId,
      redirectUrl: `${baseUrl}/money/payments/callback`,
      webhookUrl: `${baseUrl}/api/mollie/webhook`,
      metadata: buildMetadata(metadata),
    }

    // Card token from Mollie Components — direct card payment, no hosted page
    if (cardToken) {
      params.method = 'creditcard'
      params.cardToken = cardToken
    }

    // Mollie Connect: route payment to connected organization
    if (connectedAccountId) {
      params.profileId = connectedAccountId
    }

    const payment = await mollie.payments.create(params)
    return {
      id: payment.id,
      amount: parseMollieAmount(payment.amount.value),
      currency: payment.amount.currency,
      status: mapMollieStatus(payment.status),
      // 3DS authentication URL — frontend redirects customer here
      clientSecret: payment._links?.checkout?.href || '',
    }
  },

  /**
   * Save a card via a first-sequence payment with a card token.
   *
   * Mollie doesn't have "setup intents" — instead you create a first payment
   * with `sequenceType: 'first'` which creates a mandate on success. When a
   * `cardToken` from Mollie Components is provided, the payment uses the
   * tokenized card directly (no redirect to hosted page for card entry).
   *
   * The customer still needs to complete 3DS authentication via the returned
   * `clientSecret` URL. On success, Mollie creates a mandate for the customer
   * that enables future recurring/subscription payments.
   *
   * @param {{ customerId: string, cardToken?: string }} params
   * @returns {Promise<SetupIntent>}
   */
  async createSetupIntent({ customerId, cardToken }) {
    const mollie = await getMollieClient()
    const baseUrl = getConfigValue('mollie', 'appUrl') || 'https://localhost:3000'

    const params = {
      amount: { value: '0.01', currency: 'EUR' },
      description: 'Card verification',
      customerId,
      sequenceType: 'first',
      redirectUrl: `${baseUrl}/profile?card=saved`,
      webhookUrl: `${baseUrl}/api/mollie/webhook`,
    }

    // Card token from Mollie Components — direct card save, no hosted page
    if (cardToken) {
      params.method = 'creditcard'
      params.cardToken = cardToken
    }

    const payment = await mollie.payments.create(params)

    return {
      id: payment.id,
      // 3DS authentication URL — frontend redirects customer here
      clientSecret: payment._links?.checkout?.href || '',
    }
  },

  /**
   * Process a refund for a previous payment.
   * @param {{ paymentIntentId: string, amount?: number, reason?: string }} params
   * @returns {Promise<RefundResult>}
   */
  async processRefund({ paymentIntentId, amount, reason }) {
    const mollie = await getMollieClient()
    const params = { paymentId: paymentIntentId }

    if (amount != null) {
      // Fetch original payment to get currency
      const payment = await mollie.payments.get(paymentIntentId)
      params.amount = {
        value: formatMollieAmount(amount),
        currency: payment.amount.currency,
      }
    }

    if (reason) {
      params.description = reason
    }

    const refund = await mollie.paymentRefunds.create(params)
    return {
      id: refund.id,
      amount: parseMollieAmount(refund.amount.value),
      status: mapMollieStatus(refund.status),
    }
  },

  /**
   * Execute a payout (settlement transfer) to a connected organization.
   *
   * Mollie handles payouts/settlements automatically — funds are settled to
   * connected organizations on a configured schedule. This method is a no-op
   * that returns a synthetic result, since Mollie doesn't support on-demand
   * transfers like Stripe does. The actual payout happens via Mollie's
   * settlement cycle.
   *
   * @param {{ connectedAccountId: string, amount: number, currency: string }} params
   * @returns {Promise<PayoutResult>}
   */
  async executePayout({ connectedAccountId, amount, currency }) {
    // Mollie settles automatically — we record the intent but can't trigger it
    return {
      id: `mollie_payout_${Date.now()}`,
      amount,
      currency,
      status: 'pending',
      arrivalDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000), // ~2 business days
    }
  },

  /**
   * Retrieve a connected organization's full details via Mollie Connect.
   * @param {{ connectedAccountId: string }} params
   * @returns {Promise<import('../paymentGateway.js').AccountDetails>}
   */
  async getAccount({ connectedAccountId }) {
    const mollie = await getMollieClient()
    const org = await mollie.organizations.get(connectedAccountId)

    // Fetch onboarding status
    let onboardingStatus = 'not_started'
    let requirements = { currentlyDue: [], eventuallyDue: [], pastDue: [], currentDeadline: null, disabledReason: null, errors: [] }
    try {
      const onboarding = await mollie.onboarding.get()
      const statusMap = { 'needs-data': 'in_progress', 'in-review': 'in_progress', completed: 'complete' }
      onboardingStatus = statusMap[onboarding.status] || 'not_started'
      if (onboarding.status === 'needs-data') {
        requirements.currentlyDue = ['business_details']
      }
    } catch {
      // Onboarding API may not be available for all account types
    }

    return {
      id: org.id,
      chargesEnabled: true,
      payoutsEnabled: true,
      businessType: 'company',
      businessProfile: {
        name: org.name || null,
        url: null,
        supportEmail: org.email || null,
        supportPhone: null,
        mcc: null,
      },
      individual: null,
      company: {
        name: org.name || null,
        taxId: org.registrationNumber || null,
        registrationNumber: org.registrationNumber || null,
        address: org.address || null,
        phone: null,
      },
      bankAccount: null,
      requirements,
      onboardingStatus,
    }
  },

  /**
   * Retrieve the balance for a connected organization.
   */
  async getAccountBalance({ connectedAccountId }) {
    const mollie = await getMollieClient()
    try {
      const balances = await mollie.balances.list()
      const available = []
      const pending = []
      for (const balance of balances) {
        available.push({
          amount: parseMollieAmount(balance.availableAmount?.value || '0'),
          currency: balance.availableAmount?.currency || 'EUR',
        })
        pending.push({
          amount: parseMollieAmount(balance.pendingAmount?.value || '0'),
          currency: balance.pendingAmount?.currency || 'EUR',
        })
      }
      return { available, pending }
    } catch {
      return { available: [], pending: [] }
    }
  },

  /**
   * Check whether a connected organization can accept payments.
   */
  async checkChargesEnabled({ connectedAccountId }) {
    try {
      const mollie = await getMollieClient()
      await mollie.organizations.get(connectedAccountId)
      return true
    } catch {
      return false
    }
  },

  /**
   * Create a new connected organization via Mollie Connect Client Links API.
   * This creates a pre-authorized organization that can be onboarded via API.
   */
  async createAccount({ email, country, businessType, metadata }) {
    const mollie = await getMollieClient()
    // Mollie uses Client Links API to create pre-authorized organizations
    const clientLink = await mollie.clientLinks.create({
      owner: { email, givenName: metadata?.name || 'Admin', familyName: '' },
      address: { country: country || 'NL' },
    })
    return {
      id: clientLink.id,
      chargesEnabled: false,
      payoutsEnabled: false,
      businessType: businessType || 'company',
      businessProfile: { name: null, url: null, supportEmail: email, supportPhone: null, mcc: null },
      individual: null,
      company: null,
      bankAccount: null,
      requirements: { currentlyDue: ['business_details'], eventuallyDue: [], pastDue: [], currentDeadline: null, disabledReason: null, errors: [] },
      onboardingStatus: 'not_started',
    }
  },

  /**
   * Submit onboarding data for a connected organization via Mollie API.
   * Mollie's Submit onboarding data endpoint accepts business details.
   */
  async updateAccount({ connectedAccountId, data }) {
    const mollie = await getMollieClient()
    const params = {}

    if (data.businessProfile?.name) params.organization = { ...params.organization, name: data.businessProfile.name }
    if (data.company?.name) params.organization = { ...params.organization, name: data.company.name }
    if (data.company?.registrationNumber) params.organization = { ...params.organization, registrationNumber: data.company.registrationNumber }
    if (data.company?.taxId) params.organization = { ...params.organization, vatNumber: data.company.taxId }
    if (data.company?.address) {
      params.organization = {
        ...params.organization,
        address: {
          streetAndNumber: `${data.company.address.line1 || ''}${data.company.address.line2 ? ' ' + data.company.address.line2 : ''}`.trim(),
          postalCode: data.company.address.postalCode,
          city: data.company.address.city,
          country: data.company.address.country,
        },
      }
    }

    if (data.businessProfile?.url) params.profile = { ...params.profile, url: data.businessProfile.url }
    if (data.businessProfile?.supportEmail) params.profile = { ...params.profile, email: data.businessProfile.supportEmail }
    if (data.businessProfile?.supportPhone) params.profile = { ...params.profile, phone: data.businessProfile.supportPhone }

    await mollie.onboarding.submit(params)

    // Return updated account details
    return this.getAccount({ connectedAccountId })
  },

  /**
   * Upload a document for Mollie onboarding.
   * Mollie doesn't have a separate file upload API — documents are submitted
   * as part of the onboarding data. Returns a placeholder ID.
   */
  async uploadAccountDocument({ file, filename, purpose }) {
    // Mollie handles document uploads through their onboarding flow
    // For API-only, documents would need to be submitted via the dashboard
    // or through a support request. Return a placeholder.
    return { id: `mollie_doc_${Date.now()}` }
  },

  /**
   * Submit a document reference for Mollie onboarding.
   */
  async submitAccountDocument({ connectedAccountId, personId, documentId, purpose }) {
    // Mollie doesn't support document submission via API in the same way as Stripe
    return { id: documentId, status: 'pending' }
  },

  /**
   * Get onboarding requirements for a connected organization.
   */
  async getAccountRequirements({ connectedAccountId }) {
    const mollie = await getMollieClient()
    try {
      const onboarding = await mollie.onboarding.get()
      const currentlyDue = onboarding.status === 'needs-data' ? ['business_details'] : []
      return {
        currentlyDue,
        eventuallyDue: [],
        pastDue: [],
        currentDeadline: null,
        disabledReason: onboarding.status === 'needs-data' ? 'Onboarding incomplete' : null,
        errors: [],
      }
    } catch {
      return { currentlyDue: [], eventuallyDue: [], pastDue: [], currentDeadline: null, disabledReason: null, errors: [] }
    }
  },

  /**
   * Mollie doesn't have a Persons API — organizations are managed as a whole.
   * This is a no-op that stores person data locally (handled by the service layer).
   */
  async upsertAccountPerson({ connectedAccountId, personData }) {
    return {
      id: personData.id || `mollie_person_${Date.now()}`,
      requirements: { currentlyDue: [], eventuallyDue: [], pastDue: [], errors: [] },
    }
  },

  /**
   * Mollie doesn't have a Persons API — returns empty list.
   */
  async listAccountPersons({ connectedAccountId }) {
    return []
  },

  /**
   * Mollie doesn't have a Persons API — no-op.
   */
  async deleteAccountPerson({ connectedAccountId, personId }) {
    return { id: personId, deleted: true }
  },

  /**
   * Create an OAuth onboarding link — FALLBACK for initial Mollie Connect authorization.
   */
  async createOnboardingLink({ connectedAccountId, returnUrl }) {
    const clientId = getConfigValue('mollie', 'clientId')
    if (!clientId) {
      throw new Error('Mollie Client ID is not configured. Set it in Super Admin → Payment Gateways.')
    }

    const scopes = [
      'payments.read',
      'payments.write',
      'refunds.read',
      'refunds.write',
      'customers.read',
      'customers.write',
      'mandates.read',
      'mandates.write',
      'subscriptions.read',
      'subscriptions.write',
      'organizations.read',
    ]

    const url = `https://my.mollie.com/oauth2/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(returnUrl)}&state=${connectedAccountId}&scope=${scopes.join('+')}&response_type=code`

    return { url }
  },

  /**
   * Attach a payment method to a customer.
   *
   * In Mollie, payment methods are saved via mandates created during a
   * "first" sequenceType payment. This method retrieves the mandate details
   * for the given mandate ID.
   *
   * @param {{ customerId: string, paymentMethodId: string }} params
   * @returns {Promise<PaymentMethod>}
   */
  async attachPaymentMethod({ customerId, paymentMethodId }) {
    const mollie = await getMollieClient()
    const mandate = await mollie.customerMandates.get(paymentMethodId, {
      customerId,
    })
    return {
      id: mandate.id,
      brand: mandate.method || 'unknown',
      last4: mandate.details?.consumerAccount?.slice(-4) || '0000',
      expMonth: 0,
      expYear: 0,
    }
  },

  /**
   * Revoke a mandate (detach payment method) from a customer.
   * @param {{ customerId: string, paymentMethodId: string }} params
   * @returns {Promise<{ id: string }>}
   */
  async detachPaymentMethod({ customerId, paymentMethodId }) {
    const mollie = await getMollieClient()
    await mollie.customerMandates.revoke(paymentMethodId, { customerId })
    return { id: paymentMethodId }
  },

  /**
   * Handle an incoming Mollie webhook.
   *
   * Mollie webhooks POST a form body with just an `id` field. The module
   * fetches the resource by ID to determine type and status, then normalizes
   * into the generic event shape.
   *
   * @param {Buffer|string} rawBody - The raw request body
   * @param {string} _signature - Unused (Mollie doesn't use signature verification)
   * @returns {Promise<{ type: string, data: Object }>}
   */
  async handleWebhook(rawBody, _signature) {
    // Mollie POSTs application/x-www-form-urlencoded with id=tr_xxx
    const body = typeof rawBody === 'string' ? rawBody : rawBody.toString()
    const params = new URLSearchParams(body)
    const id = params.get('id')

    if (!id) {
      throw new Error('Mollie webhook missing resource ID')
    }

    return normalizeWebhookEvent(id)
  },

  /**
   * Mollie doesn't have separate connect webhooks — all webhooks go through
   * the same endpoint. This delegates to handleWebhook.
   *
   * @param {Buffer|string} rawBody
   * @param {string} signature
   * @returns {Promise<{ type: string, data: Object }>}
   */
  async handleConnectWebhook(rawBody, signature) {
    return this.handleWebhook(rawBody, signature)
  },

  /**
   * Create a subscription for a customer.
   *
   * Requires the customer to have a valid mandate (saved payment method).
   * Mollie subscriptions use interval strings like "1 month", "1 year".
   *
   * @param {{ customerId: string, priceId: string, metadata?: Object }} params
   * @returns {Promise<{ id: string, status: string }>}
   */
  async createSubscription({ customerId, priceId, metadata }) {
    const mollie = await getMollieClient()

    // priceId encodes "amount|currency|interval" (e.g., "2900|EUR|1 month")
    const [amountStr, currency, interval] = priceId.split('|')
    const amount = { value: formatMollieAmount(Number(amountStr)), currency: currency || 'EUR' }

    const subscription = await mollie.customerSubscriptions.create({
      customerId,
      amount,
      interval: interval || '1 month',
      description: metadata?.description || 'Subscription',
      webhookUrl: `${getConfigValue('mollie', 'appUrl') || 'https://localhost:3000'}/api/mollie/webhook`,
      metadata: buildMetadata(metadata),
    })

    return {
      id: subscription.id,
      status: mapMollieStatus(subscription.status),
    }
  },

  /**
   * Cancel an existing subscription.
   * @param {{ subscriptionId: string, customerId?: string }} params
   * @returns {Promise<{ id: string, status: string }>}
   */
  async cancelSubscription({ subscriptionId, customerId }) {
    const mollie = await getMollieClient()

    if (!customerId) {
      throw new Error('Mollie requires customerId to cancel a subscription')
    }

    const subscription = await mollie.customerSubscriptions.cancel(subscriptionId, {
      customerId,
    })

    return {
      id: subscription.id,
      status: mapMollieStatus(subscription.status || 'cancelled'),
    }
  },
}

// Register with the gateway registry on import
registerGateway('mollie', mollieModule)

export default mollieModule
