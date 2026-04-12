import { getInvoice, deleteInvoiceItem } from '~~/server/services/invoiceService.js'
import { PERMISSIONS } from '~~/server/utils/permissions.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  // Permission check: INVOICE_EDIT
  const role = auth.membership.role
  const permissions = auth.membership.permissions || []
  if (role !== 'admin' && !permissions.includes(PERMISSIONS.INVOICES.EDIT)) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const invoiceId = getRouterParam(event, 'id')
  const query = getQuery(event)
  const itemId = query.itemId

  if (!itemId) {
    throw createError({ statusCode: 400, message: 'itemId query parameter is required' })
  }

  // Verify invoice belongs to this company
  const existing = await getInvoice(invoiceId)
  if (existing.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const invoice = await deleteInvoiceItem(invoiceId, itemId)

  return { success: true, invoice }
})
