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
 * @typedef {Object} AccountRequirements
 * @property {string[]} currentlyDue - Fields that must be provided now to keep the account active
 * @property {string[]} eventuallyDue - Fields that will be required in the future
 * @property {string[]} pastDue - Fields that are overdue and may have disabled capabilities
 * @property {string|null} currentDeadline - ISO date by which currentlyDue must be resolved
 * @property {string|null} disabledReason - Why the account is disabled, if applicable
 * @property {Array<{ field: string, code: string, message: string }>} errors - Validation errors on submitted fields
 */

/**
 * @typedef {Object} AccountDetails
 * @property {string} id - Gateway-specific account ID
 * @property {boolean} chargesEnabled
 * @property {boolean} payoutsEnabled
 * @property {string} businessType - 'individual' | 'company'
 * @property {Object} businessProfile - Business name, URL, support info
 * @property {Object} [individual] - Individual owner details (if businessType is 'individual')
 * @property {Object} [company] - Company details (if businessType is 'company')
 * @property {Object} [bankAccount] - External bank account details
 * @property {AccountRequirements} requirements - Outstanding verification requirements
 * @property {string} onboardingStatus - 'not_started' | 'in_progress' | 'complete' | 'restricted'
 */

/**
 * @typedef {Object} GatewayConfigField
 * @property {string} key - Unique config key (e.g., 'secretKey', 'webhookSecret')
 * @property {string} label - Human-readable label (i18n key or fallback text)
 * @property {'text'|'secret'|'url'|'select'|'toggle'} type - Input type for the Super Admin UI; 'secret' fields are masked and encrypted at rest
 * @property {boolean} required - Whether this field must be set for the gateway to function
 * @property {string} [group] - Logical grouping for UI sections (e.g., 'credentials', 'webhooks', 'connect')
 * @property {string} [helpText] - Explanatory text shown below the field
 * @property {string} [placeholder] - Placeholder text
 * @property {Array<{ value: string, label: string }>} [options] - Options for 'select' type fields
 * @property {Object} [validation] - Validation rules
 * @property {string} [validation.pattern] - Regex pattern the value must match
 * @property {string} [validation.message] - Error message when validation fails
 * @property {*} [defaultValue] - Default value if not set
 */

/**
 * @typedef {Object} GatewayConfigSchema
 * @property {GatewayConfigField[]} fields - All config fields the gateway needs
 * @property {string[]} groups - Ordered list of group names for UI section rendering
 */

/**
 * @typedef {Object} OnboardingField
 * @property {string} key - Dot-notation path matching the updateAccount data shape (e.g., 'company.name', 'individual.dob')
 * @property {string} label - Human-readable label for the field (i18n key or fallback text)
 * @property {'text'|'email'|'phone'|'date'|'select'|'country'|'file'|'number'|'textarea'|'iban'|'sort_code'} type - Input type for the frontend to render
 * @property {boolean} required - Whether this field is required for onboarding to complete
 * @property {string} [group] - Logical grouping for UI sections (e.g., 'businessProfile', 'individual', 'company', 'bankAccount', 'documents')
 * @property {string} [placeholder] - Placeholder text
 * @property {string} [helpText] - Explanatory text shown below the field
 * @property {Array<{ value: string, label: string }>} [options] - Options for 'select' type fields
 * @property {Object} [validation] - Validation rules
 * @property {string} [validation.pattern] - Regex pattern the value must match
 * @property {number} [validation.minLength] - Minimum string length
 * @property {number} [validation.maxLength] - Maximum string length
 * @property {string} [validation.message] - Error message when validation fails
 * @property {string} [condition] - Dot-notation path to another field; this field is only shown when that field has a truthy value (e.g., 'businessType=company' means show only when businessType is 'company')
 */

/**
 * @typedef {Object} OnboardingSchema
 * @property {OnboardingField[]} fields - All fields the gateway requires for onboarding
 * @property {string[]} groups - Ordered list of group names for UI section rendering
 * @property {string[]} documentPurposes - Accepted document purposes (e.g., 'identity_document', 'address_proof')
 * @property {boolean} supportsPersons - Whether the gateway supports adding multiple persons (owners/directors)
 * @property {string[]} personRoles - Supported person roles if supportsPersons is true (e.g., 'owner', 'director', 'representative')
 */

/**
 * Payment_Gateway interface — all payment modules must implement these methods.
 * No provider-specific types or concepts may leak through this interface.
 *
 * IMPORTANT: All gateway operations go through the provider's API exclusively.
 * No hosted payment pages, embedded widgets, or provider-controlled UI components
 * are used. The frontend collects card details via the provider's client-side
 * tokenization library (e.g., Stripe.js `createPaymentMethod()`, Mollie.js
 * `createToken()`) and passes the resulting token as `cardToken` to the server.
 * The server creates the payment/setup intent with the token attached.
 *
 * The `clientSecret` returned by `createPaymentIntent` / `createSetupIntent`
 * is used only for 3DS authentication redirects when required — not for
 * mounting provider UI components.
 *
 * Each gateway module MUST export a `configSchema` declaring the settings it
 * needs (API keys, webhook secrets, etc.). These are stored in the database
 * (encrypted at rest) and managed via the Super Admin dashboard — not env vars.
 *
 * @interface PaymentGateway
 */
const PaymentGateway = {
  /**
   * Configuration schema declaring all settings the gateway needs.
   * The Super Admin dashboard renders a form from this schema.
   * Values are stored encrypted in `app.gateway_configs` and loaded by the registry.
   * @type {GatewayConfigSchema}
   */
  configSchema: { fields: [], groups: [] },

  /**
   * HTTP header name used by this gateway for webhook signature verification.
   * The generic webhook endpoint reads this header and passes it to handleWebhook().
   * Set to null if the gateway doesn't use signature verification (e.g., Mollie).
   * @type {string|null}
   */
  webhookSignatureHeader: null,

  /**
   * Static onboarding schema declaring all fields the gateway requires for
   * connected account onboarding. The Toimi frontend reads this to dynamically
   * render the onboarding form with correct fields, types, validation, and
   * required/optional status. Each gateway defines its own schema based on
   * the provider's KYC requirements.
   * @type {OnboardingSchema}
   */
  onboardingSchema: { fields: [], groups: [], documentPurposes: [], supportsPersons: false, personRoles: [] },

  /**
   * Get the onboarding schema, optionally refined for a specific country
   * or business type. Some providers require different fields per country.
   * Falls back to the static `onboardingSchema` if not overridden.
   * @param {{ country?: string, businessType?: string }} [params]
   * @returns {OnboardingSchema}
   */
  getOnboardingSchema: (params) => ({ fields: [], groups: [], documentPurposes: [], supportsPersons: false, personRoles: [] }),

  /**
   * Create a customer record in the payment provider.
   * @param {{ email: string, name: string, metadata?: Object }} params
   * @returns {Promise<PaymentCustomer>}
   */
  createCustomer: async (params) => {},

  /**
   * Create a payment intent for charging a customer.
   *
   * The `cardToken` parameter is optional — some gateways (e.g., Mollie) require
   * a client-side-generated card token to create a payment without redirecting to
   * a hosted payment page. Other gateways (e.g., Stripe) use the returned
   * `clientSecret` for client-side confirmation via their JS SDK.
   *
   * The returned `clientSecret` serves different purposes per gateway:
   * - Stripe: a secret used with Stripe.js to confirm the payment client-side
   * - Mollie: a 3DS authentication URL the customer must be redirected to
   *
   * @param {{ amount: number, currency: string, customerId: string, connectedAccountId?: string, cardToken?: string, metadata?: Object }} params
   * @returns {Promise<PaymentIntent>}
   */
  createPaymentIntent: async (params) => {},

  /**
   * Create a setup intent for saving a payment method without charging.
   *
   * The `cardToken` parameter is optional — some gateways (e.g., Mollie) require
   * a client-side-generated card token to save a card via a first-sequence payment.
   * Other gateways (e.g., Stripe) return a `clientSecret` for client-side setup.
   *
   * @param {{ customerId: string, cardToken?: string }} params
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
   * Retrieve a connected account's full details including onboarding status
   * and outstanding requirements.
   * @param {{ connectedAccountId: string }} params
   * @returns {Promise<AccountDetails>}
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
   * Create a new connected account via API.
   * The account is created in a pending state — business details, identity,
   * and bank account must be submitted via updateAccount before it can
   * accept payments.
   * @param {{ email: string, country: string, businessType?: string, metadata?: Object }} params
   * @returns {Promise<AccountDetails>}
   */
  createAccount: async (params) => {},

  /**
   * Update a connected account's business details, owner identity, or
   * bank account information. All data is collected in the Toimi UI and
   * submitted to the provider via API — no provider-hosted pages.
   *
   * The `data` object uses generic field names that each gateway module
   * maps to provider-specific API fields internally.
   *
   * @param {{ connectedAccountId: string, data: Object }} params
   * @param {Object} params.data
   * @param {Object} [params.data.businessProfile] - { name, url, supportEmail, supportPhone, mcc }
   * @param {Object} [params.data.company] - { name, taxId, registrationNumber, address, phone }
   * @param {Object} [params.data.individual] - { firstName, lastName, dob, address, email, phone, ssnLast4 }
   * @param {Object} [params.data.bankAccount] - { accountHolderName, routingNumber, accountNumber, currency, country }
   * @param {string} [params.data.businessType] - 'individual' | 'company'
   * @returns {Promise<AccountDetails>}
   */
  updateAccount: async (params) => {},

  /**
   * Submit an identity document for a connected account owner or representative.
   * The file should be uploaded to the provider first (via uploadAccountDocument),
   * then the returned document ID is passed here.
   *
   * @param {{ connectedAccountId: string, personId?: string, documentId: string, purpose: string }} params
   * @returns {Promise<{ id: string, status: string }>}
   */
  submitAccountDocument: async (params) => {},

  /**
   * Upload a file (identity document, proof of address, etc.) to the payment
   * provider for use in account verification.
   * @param {{ file: Buffer, filename: string, purpose: string }} params
   * @returns {Promise<{ id: string }>}
   */
  uploadAccountDocument: async (params) => {},

  /**
   * Get the outstanding verification requirements for a connected account.
   * Returns a structured list of what fields are needed and their deadlines.
   * @param {{ connectedAccountId: string }} params
   * @returns {Promise<AccountRequirements>}
   */
  getAccountRequirements: async (params) => {},

  /**
   * Add or update a person (owner, representative, director) on a connected account.
   * Required for company-type accounts to satisfy KYC requirements.
   * @param {{ connectedAccountId: string, personData: Object }} params
   * @param {Object} params.personData - { firstName, lastName, dob, address, email, phone, relationship, ssnLast4 }
   * @param {Object} params.personData.relationship - { owner, director, representative, executive, percentOwnership }
   * @returns {Promise<{ id: string, requirements: AccountRequirements }>}
   */
  upsertAccountPerson: async (params) => {},

  /**
   * List all persons (owners, directors, representatives) on a connected account.
   * @param {{ connectedAccountId: string }} params
   * @returns {Promise<Array<{ id: string, firstName: string, lastName: string, relationship: Object }>>}
   */
  listAccountPersons: async (params) => {},

  /**
   * Remove a person from a connected account.
   * @param {{ connectedAccountId: string, personId: string }} params
   * @returns {Promise<{ id: string, deleted: boolean }>}
   */
  deleteAccountPerson: async (params) => {},

  /**
   * Create an onboarding link for a connected account.
   * This is a FALLBACK for cases where API-only onboarding is insufficient
   * (e.g., provider requires additional risk review steps that can only be
   * completed on their hosted page). Prefer using createAccount + updateAccount
   * + upsertAccountPerson for all standard onboarding.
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
