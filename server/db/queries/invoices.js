import { sql } from '../index.js'

// ─── Invoice CRUD ────────────────────────────────────────────────────────────

/**
 * Find an invoice by ID with its items joined.
 * @param {string} invoiceId
 * @returns {Promise<Object|undefined>}
 */
export async function findInvoiceById(invoiceId) {
  const rows = await sql`
    SELECT
      i.id, i.company_id, i.user_id, i.status, i.total,
      i.due_date, i.tax_rate, i.include_vat, i.notes,
      i.created_at, i.updated_at,
      ii.id AS item_id, ii.session_id, ii.description AS item_description,
      ii.amount AS item_amount, ii.created_at AS item_created_at
    FROM app.invoices i
    LEFT JOIN app.invoice_items ii ON ii.invoice_id = i.id
    WHERE i.id = ${invoiceId}
  `
  if (!rows.length) return undefined

  const first = rows[0]
  const invoice = {
    id: first.id,
    company_id: first.company_id,
    user_id: first.user_id,
    status: first.status,
    total: first.total,
    due_date: first.due_date,
    tax_rate: first.tax_rate,
    include_vat: first.include_vat,
    notes: first.notes,
    created_at: first.created_at,
    updated_at: first.updated_at,
    items: [],
  }

  for (const row of rows) {
    if (row.item_id) {
      invoice.items.push({
        id: row.item_id,
        session_id: row.session_id,
        description: row.item_description,
        amount: row.item_amount,
        created_at: row.item_created_at,
      })
    }
  }

  return invoice
}


/**
 * Find invoices for a company with optional filters.
 * @param {string} companyId
 * @param {Object} [filters]
 * @param {string} [filters.userId]
 * @param {string} [filters.status]
 * @param {string} [filters.startDate] - ISO date string
 * @param {string} [filters.endDate] - ISO date string
 * @returns {Promise<Object[]>}
 */
export async function findInvoicesByCompany(companyId, filters = {}) {
  const conditions = [sql`i.company_id = ${companyId}`]

  if (filters.userId) {
    conditions.push(sql`i.user_id = ${filters.userId}`)
  }
  if (filters.status) {
    conditions.push(sql`i.status = ${filters.status}`)
  }
  if (filters.startDate) {
    conditions.push(sql`i.created_at >= ${filters.startDate}::timestamptz`)
  }
  if (filters.endDate) {
    conditions.push(sql`i.created_at <= ${filters.endDate}::timestamptz`)
  }

  const where = conditions.reduce((acc, c, i) => (i === 0 ? c : sql`${acc} AND ${c}`))

  return sql`
    SELECT i.id, i.company_id, i.user_id, i.status, i.total,
           i.due_date, i.tax_rate, i.include_vat, i.notes,
           i.created_at, i.updated_at
    FROM app.invoices i
    WHERE ${where}
    ORDER BY i.created_at DESC
  `
}

/**
 * Find invoices for a specific user within a company.
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function findInvoicesByUser(userId, companyId) {
  return sql`
    SELECT id, company_id, user_id, status, total,
           due_date, tax_rate, include_vat, notes,
           created_at, updated_at
    FROM app.invoices
    WHERE user_id = ${userId} AND company_id = ${companyId}
    ORDER BY created_at DESC
  `
}

/**
 * Create a new invoice.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createInvoice(data) {
  const [invoice] = await sql`
    INSERT INTO app.invoices (
      company_id, user_id, status, total, due_date,
      tax_rate, include_vat, notes
    ) VALUES (
      ${data.company_id},
      ${data.user_id},
      ${data.status ?? 'draft'},
      ${data.total ?? 0},
      ${data.due_date ?? null},
      ${data.tax_rate ?? null},
      ${data.include_vat ?? false},
      ${data.notes ?? null}
    )
    RETURNING *
  `
  return invoice
}

/**
 * Update an invoice. Only updates allowed fields.
 * @param {string} invoiceId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateInvoice(invoiceId, data) {
  const fields = {}
  const allowed = ['status', 'due_date', 'notes', 'tax_rate', 'include_vat']
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }
  if (Object.keys(fields).length === 0) return findInvoiceById(invoiceId)

  fields.updated_at = new Date()

  const [updated] = await sql`
    UPDATE app.invoices
    SET ${sql(fields)}
    WHERE id = ${invoiceId}
    RETURNING *
  `
  return updated
}

/**
 * Delete an invoice and cascade-delete its items.
 * @param {string} invoiceId
 * @returns {Promise<boolean>}
 */
export async function deleteInvoice(invoiceId) {
  await sql`DELETE FROM app.invoice_items WHERE invoice_id = ${invoiceId}`
  const [deleted] = await sql`
    DELETE FROM app.invoices WHERE id = ${invoiceId} RETURNING id
  `
  return !!deleted
}


// ─── Invoice Items ───────────────────────────────────────────────────────────

/**
 * Create an invoice item.
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function createInvoiceItem(data) {
  const [item] = await sql`
    INSERT INTO app.invoice_items (
      invoice_id, session_id, description, amount
    ) VALUES (
      ${data.invoice_id},
      ${data.session_id ?? null},
      ${data.description ?? null},
      ${data.amount}
    )
    RETURNING *
  `
  return item
}

/**
 * Delete a single invoice item.
 * @param {string} itemId
 * @returns {Promise<boolean>}
 */
export async function deleteInvoiceItem(itemId) {
  const [deleted] = await sql`
    DELETE FROM app.invoice_items WHERE id = ${itemId} RETURNING id
  `
  return !!deleted
}

/**
 * Recalculate and update the invoice total from its items.
 * @param {string} invoiceId
 * @returns {Promise<Object|undefined>}
 */
export async function recalculateInvoiceTotal(invoiceId) {
  const [updated] = await sql`
    UPDATE app.invoices
    SET total = COALESCE(
      (SELECT SUM(amount) FROM app.invoice_items WHERE invoice_id = ${invoiceId}),
      0
    ),
    updated_at = NOW()
    WHERE id = ${invoiceId}
    RETURNING *
  `
  return updated
}

// ─── Uninvoiced Sessions ─────────────────────────────────────────────────────

/**
 * Find completed, paid sessions not yet linked to an invoice item.
 * @param {string} companyId
 * @param {string} userId
 * @returns {Promise<Object[]>}
 */
export async function findUninvoicedSessions(companyId, userId) {
  return sql`
    SELECT s.id, s.booking_id, s.user_id, s.company_id, s.service_id,
           s.service_name, s.timestamp, s.price, s.status, s.payment_method,
           s.payment_date, s.start_time, s.end_time
    FROM app.service_sessions s
    WHERE s.company_id = ${companyId}
      AND s.user_id = ${userId}
      AND s.status = 'completed'
      AND s.do_not_invoice = false
      AND s.invoice_id IS NULL
      AND s.invoice_item_id IS NULL
    ORDER BY s.timestamp ASC
  `
}
