import { getInvoice, deleteInvoice } from '~~/server/services/invoiceService.js'
import { PERMISSIONS } from '~~/server/utils/permissions.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  // Permission check: INVOICE_DELETE
  const role = auth.membership.role
  const permissions = auth.membership.permissions || []
  if (role !== 'admin' && !permissions.includes(PERMISSIONS.INVOICES.DELETE)) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const invoiceId = getRouterParam(event, 'id')

  // Verify invoice belongs to this company
  const existing = await getInvoice(invoiceId)
  if (existing.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  await deleteInvoice(invoiceId)

  return { success: true }
})
