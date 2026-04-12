/**
 * @typedef {Object} Invoice
 * @property {string} id
 * @property {string} company_id
 * @property {string} user_id
 * @property {string} status - draft | sent | paid | overdue
 * @property {number} total
 * @property {string} [due_date]
 * @property {string} [tax_rate]
 * @property {boolean} [include_vat]
 * @property {string} [notes]
 * @property {string} created_at
 * @property {InvoiceItem[]} [items]
 */

/**
 * @typedef {Object} InvoiceItem
 * @property {string} id
 * @property {string} invoice_id
 * @property {string} description
 * @property {number} amount
 * @property {string} [session_id]
 */

/**
 * Invoice composable — invoice CRUD via `useState`.
 * Uses `$fetch` for API calls to /api/invoice/* endpoints.
 *
 * Validates: Requirements 14.1, 14.2, 14.3, 14.4, 14.5
 */
export function useInvoices() {
  const invoices = useState('invoices', () => [])
  const currentInvoice = useState('current-invoice', () => null)
  const loading = useState('invoices-loading', () => false)

  /**
   * Fetch invoices with optional filters.
   * @param {Object} [filters]
   * @param {string} [filters.userId]
   * @param {string} [filters.status]
   * @param {string} [filters.startDate]
   * @param {string} [filters.endDate]
   * @returns {Promise<void>}
   */
  async function fetchInvoices(filters = {}) {
    loading.value = true
    try {
      const params = {}
      if (filters.userId) params.userId = filters.userId
      if (filters.status) params.status = filters.status
      if (filters.startDate) params.startDate = filters.startDate
      if (filters.endDate) params.endDate = filters.endDate

      const data = await $fetch('/api/invoice', { params })
      invoices.value = data.invoices || []
    } catch (err) {
      invoices.value = []
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Fetch a single invoice by ID (includes items).
   * @param {string} id
   * @returns {Promise<Object>}
   */
  async function fetchInvoice(id) {
    loading.value = true
    try {
      const data = await $fetch(`/api/invoice/${id}`)
      currentInvoice.value = data.invoice
      return data.invoice
    } catch (err) {
      currentInvoice.value = null
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Create a new invoice.
   * @param {Object} payload
   * @param {string} payload.userId
   * @param {Array<{description: string, amount: number, sessionId?: string}>} [payload.items]
   * @param {string} [payload.dueDate]
   * @param {string} [payload.taxRate]
   * @param {boolean} [payload.includeVat]
   * @param {string} [payload.notes]
   * @returns {Promise<Object>}
   */
  async function createInvoice(payload) {
    loading.value = true
    try {
      const data = await $fetch('/api/invoice', {
        method: 'POST',
        body: payload,
      })
      currentInvoice.value = data.invoice
      return data.invoice
    } finally {
      loading.value = false
    }
  }

  /**
   * Update an existing invoice.
   * @param {string} id
   * @param {Object} data
   * @returns {Promise<Object>}
   */
  async function updateInvoice(id, body) {
    loading.value = true
    try {
      const data = await $fetch(`/api/invoice/${id}`, {
        method: 'PUT',
        body,
      })
      currentInvoice.value = data.invoice
      return data.invoice
    } finally {
      loading.value = false
    }
  }

  /**
   * Delete an invoice.
   * @param {string} id
   * @returns {Promise<void>}
   */
  async function deleteInvoice(id) {
    await $fetch(`/api/invoice/${id}`, { method: 'DELETE' })
    invoices.value = invoices.value.filter((inv) => inv.id !== id)
    if (currentInvoice.value?.id === id) {
      currentInvoice.value = null
    }
  }

  /**
   * Delete an invoice item and get the updated invoice back.
   * @param {string} invoiceId
   * @param {string} itemId
   * @returns {Promise<Object>}
   */
  async function deleteInvoiceItem(invoiceId, itemId) {
    const data = await $fetch(`/api/invoice/${invoiceId}/items`, {
      method: 'DELETE',
      params: { itemId },
    })
    currentInvoice.value = data.invoice
    return data.invoice
  }

  return {
    invoices,
    currentInvoice,
    loading,
    fetchInvoices,
    fetchInvoice,
    createInvoice,
    updateInvoice,
    deleteInvoice,
    deleteInvoiceItem,
  }
}
