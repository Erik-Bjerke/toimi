import { sql } from '../index.js'

// ─── Mandate CRUD ────────────────────────────────────────────────────────────

/**
 * Find a booking mandate by ID.
 * @param {string} mandateId
 * @returns {Promise<Object|undefined>}
 */
export async function findMandateById(mandateId) {
  const [mandate] = await sql`
    SELECT id, company_id, user_id, service_id, resource_ids,
           schedule_type, schedule_config, skip_dates,
           start_date, end_date, payment_method, payment_timing,
           payment_interval, lead_time_months, enabled,
           created_at, updated_at
    FROM app.booking_mandates
    WHERE id = ${mandateId}
    LIMIT 1
  `
  return mandate
}

/**
 * Find mandates for a company with optional filters.
 * @param {string} companyId
 * @param {Object} [filters]
 * @param {string} [filters.userId]
 * @param {boolean} [filters.enabled]
 * @returns {Promise<Object[]>}
 */
export async function findMandatesByCompany(companyId, filters = {}) {
  const conditions = [sql`company_id = ${companyId}`]

  if (filters.userId) {
    conditions.push(sql`user_id = ${filters.userId}`)
  }
  if (filters.enabled !== undefined) {
    conditions.push(sql`enabled = ${filters.enabled}`)
  }

  const where = conditions.reduce((acc, c, i) => (i === 0 ? c : sql`${acc} AND ${c}`))

  return sql`
    SELECT id, company_id, user_id, service_id, resource_ids,
           schedule_type, schedule_config, skip_dates,
           start_date, end_date, payment_method, payment_timing,
           payment_interval, lead_time_months, enabled,
           created_at, updated_at
    FROM app.booking_mandates
    WHERE ${where}
    ORDER BY created_at DESC
  `
}


/**
 * Create a new booking mandate.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createMandate(data) {
  const [mandate] = await sql`
    INSERT INTO app.booking_mandates (
      company_id, user_id, service_id, resource_ids,
      schedule_type, schedule_config, skip_dates,
      start_date, end_date, payment_method, payment_timing,
      payment_interval, lead_time_months, enabled
    ) VALUES (
      ${data.company_id},
      ${data.user_id},
      ${data.service_id},
      ${data.resource_ids},
      ${data.schedule_type},
      ${JSON.stringify(data.schedule_config)},
      ${data.skip_dates ?? []},
      ${data.start_date},
      ${data.end_date ?? null},
      ${data.payment_method ?? null},
      ${data.payment_timing ?? 'advance'},
      ${data.payment_interval ?? 'monthly'},
      ${data.lead_time_months ?? 3},
      ${data.enabled ?? true}
    )
    RETURNING *
  `
  return mandate
}

/**
 * Update a booking mandate. Only updates allowed fields.
 * @param {string} mandateId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateMandate(mandateId, data) {
  const fields = {}
  const allowed = [
    'service_id', 'resource_ids', 'schedule_type', 'schedule_config',
    'skip_dates', 'start_date', 'end_date', 'payment_method',
    'payment_timing', 'payment_interval', 'lead_time_months', 'enabled',
  ]
  for (const key of allowed) {
    if (data[key] !== undefined) {
      if (key === 'schedule_config') {
        fields[key] = JSON.stringify(data[key])
      } else {
        fields[key] = data[key]
      }
    }
  }
  if (Object.keys(fields).length === 0) return findMandateById(mandateId)

  fields.updated_at = new Date()

  const [updated] = await sql`
    UPDATE app.booking_mandates
    SET ${sql(fields)}
    WHERE id = ${mandateId}
    RETURNING *
  `
  return updated
}

/**
 * Disable a booking mandate (stop recurring).
 * @param {string} mandateId
 * @returns {Promise<Object|undefined>}
 */
export async function disableMandate(mandateId) {
  const [updated] = await sql`
    UPDATE app.booking_mandates
    SET enabled = FALSE, updated_at = NOW()
    WHERE id = ${mandateId}
    RETURNING *
  `
  return updated
}

/**
 * Find all enabled mandates that need booking generation.
 * @returns {Promise<Object[]>}
 */
export async function findActiveMandates() {
  return sql`
    SELECT id, company_id, user_id, service_id, resource_ids,
           schedule_type, schedule_config, skip_dates,
           start_date, end_date, payment_method, payment_timing,
           payment_interval, lead_time_months, enabled,
           created_at, updated_at
    FROM app.booking_mandates
    WHERE enabled = TRUE
      AND (end_date IS NULL OR end_date >= CURRENT_DATE)
    ORDER BY created_at ASC
  `
}
