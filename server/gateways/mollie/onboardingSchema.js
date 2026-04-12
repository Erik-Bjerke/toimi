/**
 * Mollie onboarding field schema for Connect organizations.
 *
 * Defines every field the Toimi UI needs to collect for Mollie KYC.
 * Mollie's onboarding data API accepts organization details, profile info,
 * and address. Document uploads are handled separately.
 *
 * @see https://docs.mollie.com/reference/submit-onboarding-data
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
    required: true,
    group: 'businessProfile',
    placeholder: 'https://',
    helpText: 'onboarding.help.mollieUrl',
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

  // ─── Company ─────────────────────────────────────────────────────────────
  {
    key: 'company.name',
    label: 'onboarding.companyLegalName',
    type: 'text',
    required: true,
    group: 'company',
    condition: 'businessType=company',
  },
  {
    key: 'company.registrationNumber',
    label: 'onboarding.chamberOfCommerce',
    type: 'text',
    required: true,
    group: 'company',
    condition: 'businessType=company',
    helpText: 'onboarding.help.kvkNumber',
  },
  {
    key: 'company.taxId',
    label: 'onboarding.vatNumber',
    type: 'text',
    required: true,
    group: 'company',
    condition: 'businessType=company',
    helpText: 'onboarding.help.vatNumber',
  },
  {
    key: 'company.address.line1',
    label: 'onboarding.streetAndNumber',
    type: 'text',
    required: true,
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

  // ─── Individual ──────────────────────────────────────────────────────────
  {
    key: 'individual.firstName',
    label: 'onboarding.firstName',
    type: 'text',
    required: true,
    group: 'individual',
    condition: 'businessType=individual',
  },
  {
    key: 'individual.lastName',
    label: 'onboarding.lastName',
    type: 'text',
    required: true,
    group: 'individual',
    condition: 'businessType=individual',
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
    key: 'individual.dob',
    label: 'onboarding.dateOfBirth',
    type: 'date',
    required: true,
    group: 'individual',
    condition: 'businessType=individual',
  },
  {
    key: 'individual.address.line1',
    label: 'onboarding.streetAndNumber',
    type: 'text',
    required: true,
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
    label: 'onboarding.iban',
    type: 'iban',
    required: true,
    group: 'bankAccount',
    helpText: 'onboarding.help.iban',
    validation: { pattern: '^[A-Z]{2}\\d{2}[A-Z0-9]{4,30}$', message: 'onboarding.validation.invalidIban' },
  },
]

/** @type {import('../paymentGateway.js').OnboardingSchema} */
export const mollieOnboardingSchema = {
  fields,
  groups: ['businessType', 'businessProfile', 'individual', 'company', 'bankAccount'],
  documentPurposes: [],
  supportsPersons: false,
  personRoles: [],
}

/**
 * Get the onboarding schema, optionally filtered by country/businessType.
 * @param {{ country?: string, businessType?: string }} [params]
 * @returns {import('../paymentGateway.js').OnboardingSchema}
 */
export function getMollieOnboardingSchema(params = {}) {
  const schema = { ...mollieOnboardingSchema, fields: [...fields] }

  if (params.businessType) {
    schema.fields = schema.fields.filter((f) => {
      if (!f.condition) return true
      const [condKey, condVal] = f.condition.split('=')
      return condKey !== 'businessType' || condVal === params.businessType
    })
  }

  return schema
}
