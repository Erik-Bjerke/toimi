import { listInvoices, listClientInvoices } from '~~/server/services/invoiceService.js'
import { PERMISSIONS } from '~~/server/utils/permissions.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const role = auth.membership.role
  const companyId = auth.membership.company_id

  // Clients can only see their own invoices
  if (role === 'client') {
    const invoices = await listClientInvoices(auth.user.id, companyId)
    return { success: true, invoices }
  }

  // Admin/staff need INVOICES_VIEW permission
  const permissions = auth.membership.permissions || []
  if (role !== 'admin' && !permissions.includes(PERMISSIONS.INVOICES.VIEW)) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const query = getQuery(event)
  const filters = {}
  if (query.userId) filters.userId = query.userId
  if (query.status) filters.status = query.status
  if (query.startDate) filters.startDate = query.startDate
  if (query.endDate) filters.endDate = query.endDate

  const invoices = await listInvoices(companyId, filters)
  return { success: true, invoices }
})
