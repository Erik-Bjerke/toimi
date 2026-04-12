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
  normalizeAccount,
  normalizePerson,
} from './helpers.js'
import { getConfigValue } from '../configStore.js'
import { stripeOnboardingSchema, getStripeOnboardingSchema } from './onboardingSchema.js'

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
  /** @type {import('../paymentGateway.js').GatewayConfigSchema} */
  configSchema: {
    fields: [
      // ─── Test credentials ──────────────────────────────────────────
      {
        key: 'secretKey',
        label: 'gateway.stripe.secretKey',
        type: 'secret',
        required: true,
        group: 'test',
        placeholder: 'sk_test_...',
        helpText: 'gateway.stripe.help.secretKey',
        validation: { pattern: '^sk_test_', message: 'gateway.stripe.validation.testSecretKey' },
      },
      {
        key: 'webhookSecret',
        label: 'gateway.stripe.webhookSecret',
        type: 'secret',
        required: false,
        group: 'test',
        placeholder: 'whsec_...',
        helpText: 'gateway.stripe.help.webhookSecret',
      },
      {
        key: 'connectWebhookSecret',
        label: 'gateway.stripe.connectWebhookSecret',
        type: 'secret',
        required: false,
        group: 'test',
        placeholder: 'whsec_...',
        helpText: 'gateway.stripe.help.connectWebhookSecret',
      },
      // ─── Live credentials ──────────────────────────────────────────
      {
        key: 'secretKey',
        label: 'gateway.stripe.secretKey',
        type: 'secret',
        required: true,
        group: 'live',
        placeholder: 'sk_live_...',
        helpText: 'gateway.stripe.help.secretKey',
        validation: { pattern: '^sk_live_', message: 'gateway.stripe.validation.liveSecretKey' },
      },
      {
        key: 'webhookSecret',
        label: 'gateway.stripe.webhookSecret',
        type: 'secret',
        required: true,
        group: 'live',
        placeholder: 'whsec_...',
        helpText: 'gateway.stripe.help.webhookSecret',
      },
      {
        key: 'connectWebhookSecret',
        label: 'gateway.stripe.connectWebhookSecret',
        type: 'secret',
        required: false,
        group: 'live',
        placeholder: 'whsec_...',
        helpText: 'gateway.stripe.help.connectWebhookSecret',
      },
    ],
    groups: ['test', 'live'],
  },

  webhookSignatureHeader: 'stripe-signature',

  onboardingSchema: stripeOnboardingSchema,

  getOnboardingSchema: getStripeOnboardingSchema,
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
   *
   * When `cardToken` is provided (a paymentMethodId from Stripe.js
   * `stripe.createPaymentMethod()`), it is attached directly to the intent
   * and confirmation is attempted server-side. The returned `clientSecret`
   * is only needed if 3DS authentication is required (status: requires_action).
   *
   * Uses transfer_data for Connect destination charges.
   *
   * @param {{ amount: number, currency: string, customerId: string, connectedAccountId?: string, cardToken?: string, metadata?: Object }} params
   * @returns {Promise<PaymentIntent>}
   */
  async createPaymentIntent({ amount, currency, customerId, connectedAccountId, cardToken, metadata }) {
    const stripe = await getStripeClient()
    const params = {
      amount: formatAmount(amount),
      currency: currency.toLowerCase(),
      customer: customerId,
      metadata: buildMetadata(metadata),
    }

    if (cardToken) {
      // Attach the payment method and attempt confirmation server-side
      params.payment_method = cardToken
      params.confirm = true
      params.return_url = `${getConfigValue('stripe', 'appUrl') || process.env.APP_URL || 'https://localhost:3000'}/money/payments/callback`
    } else {
      params.automatic_payment_methods = { enabled: true }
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
   *
   * When `cardToken` is provided (a paymentMethodId from Stripe.js
   * `stripe.createPaymentMethod()`), it is attached to the setup intent
   * and confirmation is attempted server-side. The returned `clientSecret`
   * is only needed if 3DS authentication is required.
   *
   * @param {{ customerId: string, cardToken?: string }} params
   * @returns {Promise<SetupIntent>}
   */
  async createSetupIntent({ customerId, cardToken }) {
    const stripe = await getStripeClient()
    const params = {
      customer: customerId,
    }

    if (cardToken) {
      params.payment_method = cardToken
      params.confirm = true
      params.return_url = `${getConfigValue('stripe', 'appUrl') || process.env.APP_URL || 'https://localhost:3000'}/profile?card=saved`
    } else {
      params.automatic_payment_methods = { enabled: true }
    }

    const intent = await stripe.setupIntents.create(params)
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
   * Retrieve a connected account's full details.
   * Uses Stripe Custom accounts — all data managed via API.
   * @param {{ connectedAccountId: string }} params
   * @returns {Promise<import('../paymentGateway.js').AccountDetails>}
   */
  async getAccount({ connectedAccountId }) {
    const stripe = await getStripeClient()
    const account = await stripe.accounts.retrieve(connectedAccountId)
    const details = normalizeAccount(account)

    // Fetch external bank account if any
    const extAccounts = account.external_accounts?.data || []
    const bank = extAccounts.find((a) => a.object === 'bank_account')
    if (bank) {
      details.bankAccount = {
        id: bank.id,
        accountHolderName: bank.account_holder_name || null,
        last4: bank.last4 || null,
        currency: bank.currency || null,
        country: bank.country || null,
        bankName: bank.bank_name || null,
        status: bank.status || null,
      }
    }

    return details
  },

  /**
   * Retrieve the balance for a connected account.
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
   */
  async checkChargesEnabled({ connectedAccountId }) {
    const stripe = await getStripeClient()
    const account = await stripe.accounts.retrieve(connectedAccountId)
    return account.charges_enabled || false
  },

  /**
   * Create a new Stripe Custom connected account.
   * Custom accounts are fully API-managed — no Stripe dashboard access.
   */
  async createAccount({ email, country, businessType, metadata }) {
    const stripe = await getStripeClient()
    const account = await stripe.accounts.create({
      type: 'custom',
      country: country || 'GB',
      email,
      business_type: businessType || 'individual',
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
      metadata: buildMetadata(metadata),
      tos_acceptance: { service_agreement: 'full' },
    })
    return normalizeAccount(account)
  },

  /**
   * Update a connected account's business details, identity, or bank account.
   * All data collected in Toimi UI, submitted to Stripe via API.
   */
  async updateAccount({ connectedAccountId, data }) {
    const stripe = await getStripeClient()
    const params = {}

    if (data.businessType) {
      params.business_type = data.businessType
    }

    if (data.businessProfile) {
      params.business_profile = {}
      if (data.businessProfile.name) params.business_profile.name = data.businessProfile.name
      if (data.businessProfile.url) params.business_profile.url = data.businessProfile.url
      if (data.businessProfile.supportEmail) params.business_profile.support_email = data.businessProfile.supportEmail
      if (data.businessProfile.supportPhone) params.business_profile.support_phone = data.businessProfile.supportPhone
      if (data.businessProfile.mcc) params.business_profile.mcc = data.businessProfile.mcc
    }

    if (data.individual) {
      params.individual = {}
      if (data.individual.firstName) params.individual.first_name = data.individual.firstName
      if (data.individual.lastName) params.individual.last_name = data.individual.lastName
      if (data.individual.email) params.individual.email = data.individual.email
      if (data.individual.phone) params.individual.phone = data.individual.phone
      if (data.individual.dob) {
        const [y, m, d] = data.individual.dob.split('-').map(Number)
        params.individual.dob = { year: y, month: m, day: d }
      }
      if (data.individual.address) {
        params.individual.address = {
          line1: data.individual.address.line1,
          line2: data.individual.address.line2 || undefined,
          city: data.individual.address.city,
          state: data.individual.address.state || undefined,
          postal_code: data.individual.address.postalCode,
          country: data.individual.address.country,
        }
      }
      if (data.individual.ssnLast4) params.individual.ssn_last_4 = data.individual.ssnLast4
    }

    if (data.company) {
      params.company = {}
      if (data.company.name) params.company.name = data.company.name
      if (data.company.taxId) params.company.tax_id = data.company.taxId
      if (data.company.registrationNumber) params.company.registration_number = data.company.registrationNumber
      if (data.company.phone) params.company.phone = data.company.phone
      if (data.company.address) {
        params.company.address = {
          line1: data.company.address.line1,
          line2: data.company.address.line2 || undefined,
          city: data.company.address.city,
          state: data.company.address.state || undefined,
          postal_code: data.company.address.postalCode,
          country: data.company.address.country,
        }
      }
    }

    if (data.bankAccount) {
      params.external_account = {
        object: 'bank_account',
        account_holder_name: data.bankAccount.accountHolderName,
        routing_number: data.bankAccount.routingNumber || undefined,
        account_number: data.bankAccount.accountNumber,
        currency: data.bankAccount.currency || 'gbp',
        country: data.bankAccount.country || 'GB',
      }
    }

    const account = await stripe.accounts.update(connectedAccountId, params)
    return normalizeAccount(account)
  },

  /**
   * Upload a verification document to Stripe.
   */
  async uploadAccountDocument({ file, filename, purpose }) {
    const stripe = await getStripeClient()
    const upload = await stripe.files.create({
      purpose: purpose || 'identity_document',
      file: { data: file, name: filename, type: 'application/octet-stream' },
    })
    return { id: upload.id }
  },

  /**
   * Submit an identity document for a person or account.
   */
  async submitAccountDocument({ connectedAccountId, personId, documentId, purpose }) {
    const stripe = await getStripeClient()
    const docField = purpose === 'identity_document'
      ? { verification: { document: { front: documentId } } }
      : { verification: { additional_document: { front: documentId } } }

    if (personId) {
      await stripe.accounts.updatePerson(connectedAccountId, personId, docField)
    } else {
      await stripe.accounts.update(connectedAccountId, { individual: docField })
    }
    return { id: documentId, status: 'submitted' }
  },

  /**
   * Get outstanding requirements for a connected account.
   */
  async getAccountRequirements({ connectedAccountId }) {
    const stripe = await getStripeClient()
    const account = await stripe.accounts.retrieve(connectedAccountId)
    const req = account.requirements || {}
    return {
      currentlyDue: req.currently_due || [],
      eventuallyDue: req.eventually_due || [],
      pastDue: req.past_due || [],
      currentDeadline: req.current_deadline
        ? new Date(req.current_deadline * 1000).toISOString()
        : null,
      disabledReason: req.disabled_reason || null,
      errors: (req.errors || []).map((e) => ({
        field: e.requirement || '',
        code: e.code || '',
        message: e.reason || '',
      })),
    }
  },

  /**
   * Add or update a person (owner/director/representative) on a connected account.
   */
  async upsertAccountPerson({ connectedAccountId, personData }) {
    const stripe = await getStripeClient()
    const params = {}

    if (personData.firstName) params.first_name = personData.firstName
    if (personData.lastName) params.last_name = personData.lastName
    if (personData.email) params.email = personData.email
    if (personData.phone) params.phone = personData.phone
    if (personData.dob) {
      const [y, m, d] = personData.dob.split('-').map(Number)
      params.dob = { year: y, month: m, day: d }
    }
    if (personData.address) {
      params.address = {
        line1: personData.address.line1,
        line2: personData.address.line2 || undefined,
        city: personData.address.city,
        state: personData.address.state || undefined,
        postal_code: personData.address.postalCode,
        country: personData.address.country,
      }
    }
    if (personData.ssnLast4) params.ssn_last_4 = personData.ssnLast4
    if (personData.relationship) {
      params.relationship = {}
      if (personData.relationship.owner != null) params.relationship.owner = personData.relationship.owner
      if (personData.relationship.director != null) params.relationship.director = personData.relationship.director
      if (personData.relationship.representative != null) params.relationship.representative = personData.relationship.representative
      if (personData.relationship.executive != null) params.relationship.executive = personData.relationship.executive
      if (personData.relationship.percentOwnership != null) params.relationship.percent_ownership = personData.relationship.percentOwnership
    }

    let person
    if (personData.id) {
      person = await stripe.accounts.updatePerson(connectedAccountId, personData.id, params)
    } else {
      person = await stripe.accounts.createPerson(connectedAccountId, params)
    }

    const normalized = normalizePerson(person)
    return { id: normalized.id, requirements: normalized.requirements }
  },

  /**
   * List all persons on a connected account.
   */
  async listAccountPersons({ connectedAccountId }) {
    const stripe = await getStripeClient()
    const list = await stripe.accounts.listPersons(connectedAccountId, { limit: 100 })
    return list.data.map(normalizePerson)
  },

  /**
   * Remove a person from a connected account.
   */
  async deleteAccountPerson({ connectedAccountId, personId }) {
    const stripe = await getStripeClient()
    const result = await stripe.accounts.deletePerson(connectedAccountId, personId)
    return { id: result.id, deleted: result.deleted || false }
  },

  /**
   * Create an onboarding link — FALLBACK only for Stripe risk review steps
   * that can't be completed via API.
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
    const secret = getConfigValue('stripe', 'webhookSecret')
    if (!secret) {
      throw new Error('Stripe webhook secret is not configured. Set it in Super Admin → Payment Gateways.')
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
    const secret = getConfigValue('stripe', 'connectWebhookSecret')
    if (!secret) {
      throw new Error('Stripe Connect webhook secret is not configured. Set it in Super Admin → Payment Gateways.')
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
