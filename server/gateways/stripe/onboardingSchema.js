/**
 * Stripe onboarding field schema for Custom connected accounts.
 *
 * Defines every field the Toimi UI needs to collect for Stripe KYC.
 * The frontend reads this schema to render the onboarding form dynamically.
 * Fields use dot-notation keys matching the updateAccount data shape.
 *
 * Based on Stripe's required verification information for EU/UK/US accounts.
 * @see https://docs.stripe.com/connect/handling-api-verification
 */

/** @type {import('../paymentGateway.js').OnboardingField[]} */
const fields = [
  // ─── Business Type ───────────────────────────────────────────────────────
  {
    key: 'businessType',
    label: 'onboarding.businessType',
    type: 'select',
    required: true,
    group: 'businessType',
    options: [
      { value: 'individual', label: 'onboarding.individual' },
      { value: 'company', label: 'onboarding.company' },
    ],
  },

  // ─── Business Profile ────────────────────────────────────────────────────
  {
    key: 'businessProfile.name',
    label: 'onboarding.businessName',
    type: 'text',
    required: true,
    group: 'businessProfile',
    validation: { minLength: 1, maxLength: 200, message: 'onboarding.validation.businessNameRequired' },
  },
  {
    key: 'businessProfile.url',
    label: 'onboarding.businessUrl',
    type: 'text',
    required: false,
    group: 'businessProfile',
    placeholder: 'https://',
    validation: { pattern: '^https?://.+', message: 'onboarding.validation.invalidUrl' },
  },
  {
    key: 'businessProfile.supportEmail',
    label: 'onboarding.supportEmail',
    type: 'email',
    required: true,
    group: 'businessProfile',
  },
  {
    key: 'businessProfile.supportPhone',
    label: 'onboarding.supportPhone',
    type: 'phone',
    required: true,
    group: 'businessProfile',
  },
  {
    key: 'businessProfile.mcc',
    label: 'onboarding.merchantCategory',
    type: 'select',
    required: true,
    group: 'businessProfile',
    helpText: 'onboarding.help.mcc',
    options: [
      { value: '7299', label: 'onboarding.mcc.miscServices' },
      { value: '7298', label: 'onboarding.mcc.healthBeauty' },
      { value: '0742', label: 'onboarding.mcc.veterinary' },
      { value: '7011', label: 'onboarding.mcc.lodging' },
      { value: '7941', label: 'onboarding.mcc.sportsClubs' },
      { value: '8099', label: 'onboarding.mcc.healthServices' },
      { value: '8999', label: 'onboarding.mcc.professionalServices' },
    ],
  },

  // ─── Individual (sole trader) ────────────────────────────────────────────
  {
    key: 'individual.firstName',
    label: 'onboarding.firstName',
    type: 'text',
    required: true,
    group: 'individual',
    condition: 'businessType=individual',
    validation: { minLength: 1, maxLength: 100, message: 'onboarding.validation.firstNameRequired' },
  },
  {
    key: 'individual.lastName',
    label: 'onboarding.lastName',
    type: 'text',
    required: true,
    group: 'individual',
    condition: 'businessType=individual',
    validation: { minLength: 1, maxLength: 100, message: 'onboarding.validation.lastNameRequired' },
  },
  {
    key: 'individual.email',
    label: 'onboarding.email',
    type: 'email',
    required: true,
    group: 'individual',
    condition: 'businessType=individual',
  },
  {
    key: 'individual.phone',
    label: 'onboarding.phone',
    type: 'phone',
    required: true,
    group: 'individual',
    condition: 'businessType=individual',
  },
  {
    key: 'individual.dob',
    label: 'onboarding.dateOfBirth',
    type: 'date',
    required: true,
    group: 'individual',
    condition: 'businessType=individual',
    helpText: 'onboarding.help.dob',
  },
  {
    key: 'individual.address.line1',
    label: 'onboarding.addressLine1',
    type: 'text',
    required: true,
    group: 'individual',
    condition: 'businessType=individual',
  },
  {
    key: 'individual.address.line2',
    label: 'onboarding.addressLine2',
    type: 'text',
    required: false,
    group: 'individual',
    condition: 'businessType=individual',
  },
  {
    key: 'individual.address.city',
    label: 'onboarding.city',
    type: 'text',
    required: true,
    group: 'individual',
    condition: 'businessType=individual',
  },
  {
    key: 'individual.address.postalCode',
    label: 'onboarding.postalCode',
    type: 'text',
    required: true,
    group: 'individual',
    condition: 'businessType=individual',
  },
  {
    key: 'individual.address.country',
    label: 'onboarding.country',
    type: 'country',
    required: true,
    group: 'individual',
    condition: 'businessType=individual',
  },

  // ─── Company ─────────────────────────────────────────────────────────────
  {
    key: 'company.name',
    label: 'onboarding.companyName',
    type: 'text',
    required: true,
    group: 'company',
    condition: 'businessType=company',
    validation: { minLength: 1, maxLength: 200, message: 'onboarding.validation.companyNameRequired' },
  },
  {
    key: 'company.registrationNumber',
    label: 'onboarding.registrationNumber',
    type: 'text',
    required: true,
    group: 'company',
    condition: 'businessType=company',
    helpText: 'onboarding.help.registrationNumber',
  },
  {
    key: 'company.taxId',
    label: 'onboarding.taxId',
    type: 'text',
    required: false,
    group: 'company',
    condition: 'businessType=company',
    helpText: 'onboarding.help.taxId',
  },
  {
    key: 'company.phone',
    label: 'onboarding.companyPhone',
    type: 'phone',
    required: true,
    group: 'company',
    condition: 'businessType=company',
  },
  {
    key: 'company.address.line1',
    label: 'onboarding.addressLine1',
    type: 'text',
    required: true,
    group: 'company',
    condition: 'businessType=company',
  },
  {
    key: 'company.address.line2',
    label: 'onboarding.addressLine2',
    type: 'text',
    required: false,
    group: 'company',
    condition: 'businessType=company',
  },
  {
    key: 'company.address.city',
    label: 'onboarding.city',
    type: 'text',
    required: true,
    group: 'company',
    condition: 'businessType=company',
  },
  {
    key: 'company.address.postalCode',
    label: 'onboarding.postalCode',
    type: 'text',
    required: true,
    group: 'company',
    condition: 'businessType=company',
  },
  {
    key: 'company.address.country',
    label: 'onboarding.country',
    type: 'country',
    required: true,
    group: 'company',
    condition: 'businessType=company',
  },

  // ─── Bank Account ────────────────────────────────────────────────────────
  {
    key: 'bankAccount.accountHolderName',
    label: 'onboarding.accountHolderName',
    type: 'text',
    required: true,
    group: 'bankAccount',
  },
  {
    key: 'bankAccount.accountNumber',
    label: 'onboarding.accountNumber',
    type: 'text',
    required: true,
    group: 'bankAccount',
    helpText: 'onboarding.help.accountNumber',
  },
  {
    key: 'bankAccount.routingNumber',
    label: 'onboarding.sortCode',
    type: 'sort_code',
    required: true,
    group: 'bankAccount',
    helpText: 'onboarding.help.sortCode',
  },
  {
    key: 'bankAccount.country',
    label: 'onboarding.bankCountry',
    type: 'country',
    required: true,
    group: 'bankAccount',
  },
  {
    key: 'bankAccount.currency',
    label: 'onboarding.bankCurrency',
    type: 'select',
    required: true,
    group: 'bankAccount',
    options: [
      { value: 'gbp', label: 'GBP' },
      { value: 'eur', label: 'EUR' },
      { value: 'usd', label: 'USD' },
    ],
  },
]

/** @type {import('../paymentGateway.js').OnboardingSchema} */
export const stripeOnboardingSchema = {
  fields,
  groups: ['businessType', 'businessProfile', 'individual', 'company', 'bankAccount', 'documents'],
  documentPurposes: ['identity_document', 'additional_verification', 'address_proof'],
  supportsPersons: true,
  personRoles: ['owner', 'director', 'representative', 'executive'],
}

/**
 * Get the onboarding schema, optionally filtered by country/businessType.
 * Some countries require additional fields (e.g., SSN last 4 for US).
 * @param {{ country?: string, businessType?: string }} [params]
 * @returns {import('../paymentGateway.js').OnboardingSchema}
 */
export function getStripeOnboardingSchema(params = {}) {
  const schema = { ...stripeOnboardingSchema, fields: [...fields] }

  // US accounts need SSN last 4
  if (params.country === 'US') {
    schema.fields.push({
      key: 'individual.ssnLast4',
      label: 'onboarding.ssnLast4',
      type: 'text',
      required: true,
      group: 'individual',
      condition: 'businessType=individual',
      validation: { pattern: '^\\d{4}$', maxLength: 4, message: 'onboarding.validation.ssnLast4' },
      helpText: 'onboarding.help.ssnLast4',
    })
  }

  // Filter by businessType if provided
  if (params.businessType) {
    schema.fields = schema.fields.filter((f) => {
      if (!f.condition) return true
      const [condKey, condVal] = f.condition.split('=')
      return condKey !== 'businessType' || condVal === params.businessType
    })
  }

  return schema
}
