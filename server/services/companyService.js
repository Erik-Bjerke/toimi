import * as companyQueries from '../db/queries/companies.js'

// ─── Company Profile ─────────────────────────────────────────────────────────

/**
 * Get full company profile including contacts, workdays, licence, and support chat config.
 * @param {string} companyId
 * @returns {Promise<Object>}
 */
export async function getCompanyProfile(companyId) {
  const company = await companyQueries.findCompanyById(companyId)
  if (!company) {
    throw createError({ statusCode: 404, message: 'Company not found' })
  }

  const [contacts, workdays, licence, supportChat] = await Promise.all([
    companyQueries.findCompanyContacts(companyId),
    companyQueries.findCompanyWorkdays(companyId),
    companyQueries.findCompanyLicence(companyId),
    companyQueries.findSupportChatConfig(companyId),
  ])

  return {
    ...company,
    contacts: contacts || null,
    workdays: workdays || null,
    licence: licence || null,
    supportChat: supportChat || null,
  }
}

/**
 * Update company profile and optionally contacts.
 * @param {string} companyId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function updateCompanyProfile(companyId, data) {
  const company = await companyQueries.findCompanyById(companyId)
  if (!company) {
    throw createError({ statusCode: 404, message: 'Company not found' })
  }

  const { contacts, ...companyData } = data
  const updated = await companyQueries.updateCompany(companyId, companyData)

  let updatedContacts = null
  if (contacts) {
    updatedContacts = await companyQueries.upsertCompanyContacts(companyId, contacts)
  }

  return { ...updated, contacts: updatedContacts }
}


// ─── Company Settings ────────────────────────────────────────────────────────

/**
 * Get all settings for a company.
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function getCompanySettings(companyId) {
  return companyQueries.findCompanySettings(companyId)
}

/**
 * Update a single company setting (upsert).
 * @param {string} companyId
 * @param {string} key
 * @param {*} value
 * @returns {Promise<Object>}
 */
export async function updateCompanySetting(companyId, key, value) {
  return companyQueries.upsertCompanySetting(companyId, key, value)
}

// ─── Workdays ────────────────────────────────────────────────────────────────

/**
 * Update workday configuration for a company.
 * @param {string} companyId
 * @param {Object} workdays — boolean per day of week
 * @returns {Promise<Object>}
 */
export async function updateWorkdays(companyId, workdays) {
  return companyQueries.upsertCompanyWorkdays(companyId, workdays)
}

// ─── Disabled Days ───────────────────────────────────────────────────────────

/**
 * Get all disabled days for a company.
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function getDisabledDays(companyId) {
  return companyQueries.findCompanyDisabledDays(companyId)
}

/**
 * Add a disabled day.
 * @param {string} companyId
 * @param {string} date
 * @returns {Promise<Object>}
 */
export async function addDisabledDay(companyId, date) {
  return companyQueries.addDisabledDay(companyId, date)
}

/**
 * Remove a disabled day.
 * @param {string} companyId
 * @param {string} date
 */
export async function removeDisabledDay(companyId, date) {
  return companyQueries.removeDisabledDay(companyId, date)
}

// ─── Policies ────────────────────────────────────────────────────────────────

/**
 * Get company policies.
 * @param {string} companyId
 * @returns {Promise<Object|null>}
 */
export async function getCompanyPolicies(companyId) {
  return companyQueries.findCompanyPolicies(companyId) || null
}

/**
 * Update company policies.
 * @param {string} companyId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function updateCompanyPolicies(companyId, data) {
  return companyQueries.upsertCompanyPolicies(companyId, data)
}

// ─── Licence ─────────────────────────────────────────────────────────────────

/**
 * Get company licence.
 * @param {string} companyId
 * @returns {Promise<Object|null>}
 */
export async function getCompanyLicence(companyId) {
  return companyQueries.findCompanyLicence(companyId) || null
}

/**
 * Update company licence.
 * @param {string} companyId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function updateCompanyLicence(companyId, data) {
  return companyQueries.upsertCompanyLicence(companyId, data)
}

// ─── Consent Reset ───────────────────────────────────────────────────────────

/**
 * Reset all client consents for a company.
 * @param {string} companyId
 * @returns {Promise<number>}
 */
export async function resetClientConsents(companyId) {
  return companyQueries.resetClientConsents(companyId)
}

/**
 * Reset all staff consents for a company.
 * @param {string} companyId
 * @returns {Promise<number>}
 */
export async function resetStaffConsents(companyId) {
  return companyQueries.resetStaffConsents(companyId)
}

// ─── Data Export ─────────────────────────────────────────────────────────────

/**
 * Export clients as CSV string.
 * @param {string} companyId
 * @returns {Promise<string>}
 */
export async function exportClientsCsv(companyId) {
  const clients = await companyQueries.findClientsForExport(companyId)

  const headers = ['Name', 'Phone', 'Email', 'Address', 'City', 'Postcode',
    'Emergency Name', 'Emergency Number', 'Emergency Email', 'Notes', 'Created At']
  const rows = clients.map((c) => [
    escapeCsvField(c.name),
    escapeCsvField(c.phone),
    escapeCsvField(c.email),
    escapeCsvField(c.address),
    escapeCsvField(c.city),
    escapeCsvField(c.postcode),
    escapeCsvField(c.emergency_name),
    escapeCsvField(c.emergency_number),
    escapeCsvField(c.emergency_email),
    escapeCsvField(Array.isArray(c.notes_searchable) ? c.notes_searchable.join('; ') : ''),
    escapeCsvField(c.created_at ? new Date(c.created_at).toISOString() : ''),
  ])

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
}

/**
 * Export resources as CSV string.
 * @param {string} companyId
 * @returns {Promise<string>}
 */
export async function exportResourcesCsv(companyId) {
  const resources = await companyQueries.findResourcesForExport(companyId)

  const headers = ['Name', 'Owner Name', 'Owner Phone', 'Data', 'Created At']
  const rows = resources.map((r) => [
    escapeCsvField(r.name),
    escapeCsvField(r.owner_name),
    escapeCsvField(r.owner_phone),
    escapeCsvField(r.data ? JSON.stringify(r.data) : ''),
    escapeCsvField(r.created_at ? new Date(r.created_at).toISOString() : ''),
  ])

  return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
}

/**
 * Escape a value for CSV output.
 * @param {string|null|undefined} value
 * @returns {string}
 */
function escapeCsvField(value) {
  if (value == null) return ''
  const str = String(value)
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}
