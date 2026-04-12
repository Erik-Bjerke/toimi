import { getInvoice } from '~~/server/services/invoiceService.js'
import { PERMISSIONS } from '~~/server/utils/permissions.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const invoiceId = getRouterParam(event, 'id')
  const invoice = await getInvoice(invoiceId)

  // Verify invoice belongs to this company
  if (invoice.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const role = auth.membership.role

  // Clients can only view their own invoices
  if (role === 'client') {
    if (invoice.user_id !== auth.user.id) {
      throw createError({ statusCode: 403, message: 'Forbidden' })
    }
    return { success: true, invoice }
  }

  // Admin/staff need INVOICES_VIEW permission
  const permissions = auth.membership.permissions || []
  if (role !== 'admin' && !permissions.includes(PERMISSIONS.INVOICES.VIEW)) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  return { success: true, invoice }
})
