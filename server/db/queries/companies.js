import { sql } from '../index.js'

// ─── Company CRUD ────────────────────────────────────────────────────────────

/**
 * Create a new company record.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createCompany(data) {
  const [company] = await sql`
    INSERT INTO app.companies (
      name, address, city, postcode, business_type,
      gateway_customer_id
    )
    VALUES (
      ${data.name},
      ${data.address || null},
      ${data.city || null},
      ${data.postcode || null},
      ${data.business_type || null},
      ${data.gateway_customer_id || null}
    )
    RETURNING *
  `
  return company
}

/**
 * Find a company by ID.
 * @param {string} companyId
 * @returns {Promise<Object|undefined>}
 */
export async function findCompanyById(companyId) {
  const [company] = await sql`
    SELECT id, name, address, city, postcode, business_type, about_us, logo,
           enabled, chat_enabled, recurring_bookings_enabled,
           default_payment_method, include_vat, invoice_tax_rate, vat_id,
           days_until_invoice_due, payouts_disabled, allow_creating_bookings,
           location, gateway_customer_id, gateway_account_id,
           created_at, updated_at
    FROM app.companies
    WHERE id = ${companyId}
    LIMIT 1
  `
  return company
}

/**
 * Update a company record. Only updates provided fields.
 * @param {string} companyId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateCompany(companyId, data) {
  const fields = {}
  const allowed = [
    'name', 'address', 'city', 'postcode', 'business_type', 'about_us',
    'logo', 'enabled', 'chat_enabled', 'recurring_bookings_enabled',
    'default_payment_method', 'include_vat', 'invoice_tax_rate', 'vat_id',
    'days_until_invoice_due', 'payouts_disabled', 'allow_creating_bookings',
    'location',
  ]
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }
  if (Object.keys(fields).length === 0) return findCompanyById(companyId)

  const [updated] = await sql`
    UPDATE app.companies
    SET ${sql(fields)}, updated_at = NOW()
    WHERE id = ${companyId}
    RETURNING *
  `
  return updated
}


// ─── Company Contacts ────────────────────────────────────────────────────────

/**
 * Get contacts for a company.
 * @param {string} companyId
 * @returns {Promise<Object|undefined>}
 */
export async function findCompanyContacts(companyId) {
  const [contacts] = await sql`
    SELECT company_id, email, phone, website, facebook, instagram, twitter
    FROM app.company_contacts
    WHERE company_id = ${companyId}
    LIMIT 1
  `
  return contacts
}

/**
 * Upsert company contacts.
 * @param {string} companyId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function upsertCompanyContacts(companyId, data) {
  const [contacts] = await sql`
    INSERT INTO app.company_contacts (company_id, email, phone, website, facebook, instagram, twitter)
    VALUES (
      ${companyId},
      ${data.email || null},
      ${data.phone || null},
      ${data.website || null},
      ${data.facebook || null},
      ${data.instagram || null},
      ${data.twitter || null}
    )
    ON CONFLICT (company_id) DO UPDATE SET
      email = COALESCE(EXCLUDED.email, app.company_contacts.email),
      phone = COALESCE(EXCLUDED.phone, app.company_contacts.phone),
      website = COALESCE(EXCLUDED.website, app.company_contacts.website),
      facebook = COALESCE(EXCLUDED.facebook, app.company_contacts.facebook),
      instagram = COALESCE(EXCLUDED.instagram, app.company_contacts.instagram),
      twitter = COALESCE(EXCLUDED.twitter, app.company_contacts.twitter)
    RETURNING *
  `
  return contacts
}

// ─── Company Workdays ────────────────────────────────────────────────────────

/**
 * Get workday configuration for a company.
 * @param {string} companyId
 * @returns {Promise<Object|undefined>}
 */
export async function findCompanyWorkdays(companyId) {
  const [workdays] = await sql`
    SELECT company_id, monday, tuesday, wednesday, thursday, friday, saturday, sunday
    FROM app.company_workdays
    WHERE company_id = ${companyId}
    LIMIT 1
  `
  return workdays
}

/**
 * Upsert workday configuration.
 * @param {string} companyId
 * @param {Object} data — boolean per day of week
 * @returns {Promise<Object>}
 */
export async function upsertCompanyWorkdays(companyId, data) {
  const [workdays] = await sql`
    INSERT INTO app.company_workdays (company_id, monday, tuesday, wednesday, thursday, friday, saturday, sunday)
    VALUES (
      ${companyId},
      ${data.monday ?? true},
      ${data.tuesday ?? true},
      ${data.wednesday ?? true},
      ${data.thursday ?? true},
      ${data.friday ?? true},
      ${data.saturday ?? false},
      ${data.sunday ?? false}
    )
    ON CONFLICT (company_id) DO UPDATE SET
      monday = EXCLUDED.monday,
      tuesday = EXCLUDED.tuesday,
      wednesday = EXCLUDED.wednesday,
      thursday = EXCLUDED.thursday,
      friday = EXCLUDED.friday,
      saturday = EXCLUDED.saturday,
      sunday = EXCLUDED.sunday
    RETURNING *
  `
  return workdays
}

// ─── Company Disabled Days ───────────────────────────────────────────────────

/**
 * Get all disabled days for a company.
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findCompanyDisabledDays(companyId) {
  return sql`
    SELECT id, company_id, disabled_date
    FROM app.company_disabled_days
    WHERE company_id = ${companyId}
    ORDER BY disabled_date ASC
  `
}

/**
 * Add a disabled day.
 * @param {string} companyId
 * @param {string} date — ISO date string
 * @returns {Promise<Object>}
 */
export async function addDisabledDay(companyId, date) {
  const [day] = await sql`
    INSERT INTO app.company_disabled_days (company_id, disabled_date)
    VALUES (${companyId}, ${date})
    ON CONFLICT (company_id, disabled_date) DO NOTHING
    RETURNING *
  `
  return day
}

/**
 * Remove a disabled day.
 * @param {string} companyId
 * @param {string} date — ISO date string
 */
export async function removeDisabledDay(companyId, date) {
  await sql`
    DELETE FROM app.company_disabled_days
    WHERE company_id = ${companyId} AND disabled_date = ${date}
  `
}

// ─── Company Settings ────────────────────────────────────────────────────────

/**
 * Get all settings for a company.
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findCompanySettings(companyId) {
  return sql`
    SELECT company_id, key, value
    FROM app.company_settings
    WHERE company_id = ${companyId}
    ORDER BY key ASC
  `
}

/**
 * Get a single setting by key.
 * @param {string} companyId
 * @param {string} key
 * @returns {Promise<Object|undefined>}
 */
export async function findCompanySetting(companyId, key) {
  const [setting] = await sql`
    SELECT company_id, key, value
    FROM app.company_settings
    WHERE company_id = ${companyId} AND key = ${key}
    LIMIT 1
  `
  return setting
}

/**
 * Upsert a company setting.
 * @param {string} companyId
 * @param {string} key
 * @param {*} value
 * @returns {Promise<Object>}
 */
export async function upsertCompanySetting(companyId, key, value) {
  const [setting] = await sql`
    INSERT INTO app.company_settings (company_id, key, value)
    VALUES (${companyId}, ${key}, ${JSON.stringify(value)})
    ON CONFLICT (company_id, key) DO UPDATE SET
      value = EXCLUDED.value
    RETURNING *
  `
  return setting
}

// ─── Company Policies ────────────────────────────────────────────────────────

/**
 * Get policies for a company.
 * @param {string} companyId
 * @returns {Promise<Object|undefined>}
 */
export async function findCompanyPolicies(companyId) {
  const [policies] = await sql`
    SELECT company_id, terms_and_conditions, terms_and_conditions_staff,
           privacy_policy, social_media_policy
    FROM app.company_policies
    WHERE company_id = ${companyId}
    LIMIT 1
  `
  return policies
}

/**
 * Upsert company policies.
 * @param {string} companyId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function upsertCompanyPolicies(companyId, data) {
  const [policies] = await sql`
    INSERT INTO app.company_policies (
      company_id, terms_and_conditions, terms_and_conditions_staff,
      privacy_policy, social_media_policy
    )
    VALUES (
      ${companyId},
      ${data.terms_and_conditions ?? ''},
      ${data.terms_and_conditions_staff ?? ''},
      ${data.privacy_policy ?? ''},
      ${data.social_media_policy ?? ''}
    )
    ON CONFLICT (company_id) DO UPDATE SET
      terms_and_conditions = COALESCE(EXCLUDED.terms_and_conditions, app.company_policies.terms_and_conditions),
      terms_and_conditions_staff = COALESCE(EXCLUDED.terms_and_conditions_staff, app.company_policies.terms_and_conditions_staff),
      privacy_policy = COALESCE(EXCLUDED.privacy_policy, app.company_policies.privacy_policy),
      social_media_policy = COALESCE(EXCLUDED.social_media_policy, app.company_policies.social_media_policy)
    RETURNING *
  `
  return policies
}

// ─── Company Licences ────────────────────────────────────────────────────────

/**
 * Get licence info for a company.
 * @param {string} companyId
 * @returns {Promise<Object|undefined>}
 */
export async function findCompanyLicence(companyId) {
  const [licence] = await sql`
    SELECT company_id, authority, number, expiry_date, file,
           capacity_boarding, capacity_daycare, capacity_kennels
    FROM app.company_licences
    WHERE company_id = ${companyId}
    LIMIT 1
  `
  return licence
}

/**
 * Upsert company licence.
 * @param {string} companyId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function upsertCompanyLicence(companyId, data) {
  const [licence] = await sql`
    INSERT INTO app.company_licences (
      company_id, authority, number, expiry_date, file,
      capacity_boarding, capacity_daycare, capacity_kennels
    )
    VALUES (
      ${companyId},
      ${data.authority || null},
      ${data.number || null},
      ${data.expiry_date || null},
      ${data.file || null},
      ${data.capacity_boarding || null},
      ${data.capacity_daycare || null},
      ${data.capacity_kennels || null}
    )
    ON CONFLICT (company_id) DO UPDATE SET
      authority = COALESCE(EXCLUDED.authority, app.company_licences.authority),
      number = COALESCE(EXCLUDED.number, app.company_licences.number),
      expiry_date = COALESCE(EXCLUDED.expiry_date, app.company_licences.expiry_date),
      file = COALESCE(EXCLUDED.file, app.company_licences.file),
      capacity_boarding = COALESCE(EXCLUDED.capacity_boarding, app.company_licences.capacity_boarding),
      capacity_daycare = COALESCE(EXCLUDED.capacity_daycare, app.company_licences.capacity_daycare),
      capacity_kennels = COALESCE(EXCLUDED.capacity_kennels, app.company_licences.capacity_kennels)
    RETURNING *
  `
  return licence
}

// ─── Company Support Chat Config ─────────────────────────────────────────────

/**
 * Get support chat configuration for a company.
 * @param {string} companyId
 * @returns {Promise<Object|undefined>}
 */
export async function findSupportChatConfig(companyId) {
  const [config] = await sql`
    SELECT company_id, enabled, display_name, responder_identity,
           disable_dms, staff_can_initiate
    FROM app.company_support_chat
    WHERE company_id = ${companyId}
    LIMIT 1
  `
  return config
}

/**
 * Upsert support chat configuration.
 * @param {string} companyId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function upsertSupportChatConfig(companyId, data) {
  const [config] = await sql`
    INSERT INTO app.company_support_chat (
      company_id, enabled, display_name, responder_identity,
      disable_dms, staff_can_initiate
    )
    VALUES (
      ${companyId},
      ${data.enabled ?? false},
      ${data.display_name ?? 'Support'},
      ${data.responder_identity ?? 'company'},
      ${data.disable_dms ?? false},
      ${data.staff_can_initiate ?? true}
    )
    ON CONFLICT (company_id) DO UPDATE SET
      enabled = EXCLUDED.enabled,
      display_name = EXCLUDED.display_name,
      responder_identity = EXCLUDED.responder_identity,
      disable_dms = EXCLUDED.disable_dms,
      staff_can_initiate = EXCLUDED.staff_can_initiate
    RETURNING *
  `
  return config
}

// ─── Consent Reset ───────────────────────────────────────────────────────────

/**
 * Reset client consents for a company (flags all client consents as needing re-acceptance).
 * @param {string} companyId
 * @returns {Promise<number>} number of updated memberships
 */
export async function resetClientConsents(companyId) {
  const result = await sql`
    UPDATE auth.company_memberships
    SET consents = '{}', updated_at = NOW()
    WHERE company_id = ${companyId}
      AND role = 'client'
      AND deleted = FALSE
  `
  return result.count
}

/**
 * Reset staff consents for a company.
 * @param {string} companyId
 * @returns {Promise<number>} number of updated memberships
 */
export async function resetStaffConsents(companyId) {
  const result = await sql`
    UPDATE auth.company_memberships
    SET consents = '{}', updated_at = NOW()
    WHERE company_id = ${companyId}
      AND role = 'staff'
      AND deleted = FALSE
  `
  return result.count
}

// ─── Export Queries ──────────────────────────────────────────────────────────

/**
 * Get all clients for a company (for CSV export).
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findClientsForExport(companyId) {
  return sql`
    SELECT u.name, u.phone, u.email,
           m.address, m.city, m.postcode,
           m.emergency_name, m.emergency_number, m.emergency_email,
           m.notes_searchable, m.created_at
    FROM auth.company_memberships m
    JOIN auth.users u ON u.id = m.user_id
    WHERE m.company_id = ${companyId}
      AND m.role = 'client'
      AND m.deleted = FALSE
    ORDER BY u.name ASC
  `
}

/**
 * Get all resources for a company (for CSV export).
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findResourcesForExport(companyId) {
  return sql`
    SELECT r.name, r.data, r.created_at,
           u.name AS owner_name, u.phone AS owner_phone
    FROM app.resources r
    JOIN auth.users u ON u.id = r.owner_id
    WHERE r.company_id = ${companyId}
      AND r.deleted = FALSE
    ORDER BY r.name ASC
  `
}
