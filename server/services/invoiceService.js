import * as invoiceQueries from '../db/queries/invoices.js'
import { NotFoundError } from '../utils/errors.js'

// ─── Invoice CRUD ────────────────────────────────────────────────────────────

/**
 * Create an invoice with items and calculate total.
 * @param {Object} params
 * @param {string} params.companyId
 * @param {string} params.userId
 * @param {Array<{description: string, amount: number, sessionId?: string}>} [params.items]
 * @param {string} [params.dueDate] - ISO date string
 * @param {string} [params.taxRate]
 * @param {boolean} [params.includeVat]
 * @param {string} [params.notes]
 * @returns {Promise<Object>}
 */
export async function createInvoice({ companyId, userId, items = [], dueDate, taxRate, includeVat, notes }) {
  // Calculate total from items
  const subtotal = items.reduce((sum, item) => sum + item.amount, 0)

  const invoice = await invoiceQueries.createInvoice({
    company_id: companyId,
    user_id: userId,
    status: 'draft',
    total: subtotal,
    due_date: dueDate ?? null,
    tax_rate: taxRate ?? null,
    include_vat: includeVat ?? false,
    notes: notes ?? null,
  })

  // Create invoice items
  const createdItems = []
  for (const item of items) {
    const created = await invoiceQueries.createInvoiceItem({
      invoice_id: invoice.id,
      session_id: item.sessionId ?? null,
      description: item.description,
      amount: item.amount,
    })
    createdItems.push(created)
  }

  return { ...invoice, items: createdItems }
}


/**
 * Get an invoice with its items.
 * @param {string} invoiceId
 * @returns {Promise<Object>}
 */
export async function getInvoice(invoiceId) {
  const invoice = await invoiceQueries.findInvoiceById(invoiceId)
  if (!invoice) {
    throw new NotFoundError('Invoice not found')
  }
  return invoice
}

/**
 * List invoices for a company with optional filters.
 * @param {string} companyId
 * @param {Object} [filters]
 * @param {string} [filters.userId]
 * @param {string} [filters.status]
 * @param {string} [filters.startDate]
 * @param {string} [filters.endDate]
 * @returns {Promise<Object[]>}
 */
export async function listInvoices(companyId, filters = {}) {
  return invoiceQueries.findInvoicesByCompany(companyId, filters)
}

/**
 * List invoices for a specific client within a company.
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object[]>}
 */
export async function listClientInvoices(userId, companyId) {
  return invoiceQueries.findInvoicesByUser(userId, companyId)
}

/**
 * Update an invoice.
 * @param {string} invoiceId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function updateInvoice(invoiceId, data) {
  const existing = await invoiceQueries.findInvoiceById(invoiceId)
  if (!existing) {
    throw new NotFoundError('Invoice not found')
  }
  return invoiceQueries.updateInvoice(invoiceId, data)
}

/**
 * Delete an invoice.
 * @param {string} invoiceId
 * @returns {Promise<void>}
 */
export async function deleteInvoice(invoiceId) {
  const deleted = await invoiceQueries.deleteInvoice(invoiceId)
  if (!deleted) {
    throw new NotFoundError('Invoice not found')
  }
}

/**
 * Delete an invoice item and recalculate the invoice total.
 * @param {string} invoiceId
 * @param {string} itemId
 * @returns {Promise<Object>}
 */
export async function deleteInvoiceItem(invoiceId, itemId) {
  const invoice = await invoiceQueries.findInvoiceById(invoiceId)
  if (!invoice) {
    throw new NotFoundError('Invoice not found')
  }

  const deleted = await invoiceQueries.deleteInvoiceItem(itemId)
  if (!deleted) {
    throw new NotFoundError('Invoice item not found')
  }

  return invoiceQueries.recalculateInvoiceTotal(invoiceId)
}

/**
 * Get sessions eligible for invoicing (completed, paid, not yet invoiced).
 * @param {string} companyId
 * @param {string} userId
 * @returns {Promise<Object[]>}
 */
export async function getUninvoicedSessions(companyId, userId) {
  return invoiceQueries.findUninvoicedSessions(companyId, userId)
}
