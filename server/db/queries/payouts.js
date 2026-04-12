import { sql } from '../index.js'

// ─── Payout CRUD ─────────────────────────────────────────────────────────────

/**
 * Find a payout by ID with its line items joined.
 * @param {string} payoutId
 * @returns {Promise<Object|undefined>}
 */
export async function findPayoutById(payoutId) {
  const rows = await sql`
    SELECT
      p.id, p.company_id, p.status, p.amount, p.fees, p.currency,
      p.gateway_payout_id, p.arrival_date, p.description,
      p.created_at, p.updated_at,
      pi.id AS item_id, pi.session_id, pi.description AS item_description,
      pi.price AS item_price, pi.fee AS item_fee, pi.app_fee AS item_app_fee,
      pi.stripe_fee AS item_stripe_fee, pi.net AS item_net,
      pi.created_at AS item_created_at
    FROM app.payouts p
    LEFT JOIN app.payout_items pi ON pi.payout_id = p.id
    WHERE p.id = ${payoutId}
  `
  if (!rows.length) return undefined

  const first = rows[0]
  const payout = {
    id: first.id,
    company_id: first.company_id,
    status: first.status,
    amount: first.amount,
    fees: first.fees,
    currency: first.currency,
    gateway_payout_id: first.gateway_payout_id,
    arrival_date: first.arrival_date,
    description: first.description,
    created_at: first.created_at,
    updated_at: first.updated_at,
    items: [],
  }

  for (const row of rows) {
    if (row.item_id) {
      payout.items.push({
        id: row.item_id,
        session_id: row.session_id,
        description: row.item_description,
        price: row.item_price,
        fee: row.item_fee,
        app_fee: row.item_app_fee,
        stripe_fee: row.item_stripe_fee,
        net: row.item_net,
        created_at: row.item_created_at,
      })
    }
  }

  return payout
}


/**
 * Find payouts for a company with optional filters.
 * @param {string} companyId
 * @param {Object} [filters]
 * @param {string} [filters.status]
 * @param {string} [filters.startDate] - ISO date string
 * @param {string} [filters.endDate] - ISO date string
 * @returns {Promise<Object[]>}
 */
export async function findPayoutsByCompany(companyId, filters = {}) {
  const conditions = [sql`p.company_id = ${companyId}`]

  if (filters.status) {
    conditions.push(sql`p.status = ${filters.status}`)
  }
  if (filters.startDate) {
    conditions.push(sql`p.created_at >= ${filters.startDate}::timestamptz`)
  }
  if (filters.endDate) {
    conditions.push(sql`p.created_at <= ${filters.endDate}::timestamptz`)
  }

  const where = conditions.reduce((acc, c, i) => (i === 0 ? c : sql`${acc} AND ${c}`))

  return sql`
    SELECT p.id, p.company_id, p.status, p.amount, p.fees, p.currency,
           p.gateway_payout_id, p.arrival_date, p.description,
           p.created_at, p.updated_at
    FROM app.payouts p
    WHERE ${where}
    ORDER BY p.created_at DESC
  `
}

/**
 * Create a new payout.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createPayout(data) {
  const [payout] = await sql`
    INSERT INTO app.payouts (
      company_id, status, amount, fees, currency,
      gateway_payout_id, arrival_date, description
    ) VALUES (
      ${data.company_id},
      ${data.status ?? 'pending'},
      ${data.amount ?? 0},
      ${data.fees ?? 0},
      ${data.currency ?? 'GBP'},
      ${data.gateway_payout_id ?? null},
      ${data.arrival_date ?? null},
      ${data.description ?? null}
    )
    RETURNING *
  `
  return payout
}

/**
 * Update payout status and optionally set gateway payout ID.
 * @param {string} payoutId
 * @param {string} status
 * @param {string} [gatewayPayoutId]
 * @returns {Promise<Object|undefined>}
 */
export async function updatePayoutStatus(payoutId, status, gatewayPayoutId) {
  const fields = { status, updated_at: new Date() }
  if (gatewayPayoutId !== undefined) {
    fields.gateway_payout_id = gatewayPayoutId
  }

  const [updated] = await sql`
    UPDATE app.payouts
    SET ${sql(fields)}
    WHERE id = ${payoutId}
    RETURNING *
  `
  return updated
}

// ─── Payout Items ────────────────────────────────────────────────────────────

/**
 * Create a payout item.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createPayoutItem(data) {
  const [item] = await sql`
    INSERT INTO app.payout_items (
      payout_id, session_id, description, price, fee, app_fee, stripe_fee, net
    ) VALUES (
      ${data.payout_id},
      ${data.session_id ?? null},
      ${data.description ?? null},
      ${data.price ?? 0},
      ${data.fee ?? 0},
      ${data.app_fee ?? 0},
      ${data.stripe_fee ?? 0},
      ${data.net ?? 0}
    )
    RETURNING *
  `
  return item
}

/**
 * Find payout items for a payout.
 * @param {string} payoutId
 * @returns {Promise<Object[]>}
 */
export async function findPayoutItems(payoutId) {
  return sql`
    SELECT id, payout_id, session_id, description, price, fee, app_fee,
           stripe_fee, net, created_at
    FROM app.payout_items
    WHERE payout_id = ${payoutId}
    ORDER BY created_at ASC
  `
}

// ─── Eligible Sessions ──────────────────────────────────────────────────────

/**
 * Find completed, paid sessions not yet included in a payout.
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findEligibleSessions(companyId) {
  return sql`
    SELECT s.id, s.booking_id, s.user_id, s.company_id, s.service_id,
           s.service_name, s.timestamp, s.price, s.status, s.payment_method,
           s.payment_date, s.start_time, s.end_time,
           s.fee, s.app_fee, s.stripe_fee
    FROM app.service_sessions s
    WHERE s.company_id = ${companyId}
      AND s.status = 'completed'
      AND s.payout_id IS NULL
      AND s.price > 0
    ORDER BY s.timestamp ASC
  `
}
