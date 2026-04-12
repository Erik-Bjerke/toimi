import { validateCreateInvoice } from '~~/shared/invoice.js'
import { createInvoice } from '~~/server/services/invoiceService.js'
import { PERMISSIONS } from '~~/server/utils/permissions.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  // Permission check: INVOICE_CREATE
  const role = auth.membership.role
  const permissions = auth.membership.permissions || []
  if (role !== 'admin' && !permissions.includes(PERMISSIONS.INVOICES.CREATE)) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const body = await readBody(event)
  const errors = validateCreateInvoice(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const result = await createInvoice({
    companyId: auth.membership.company_id,
    userId: body.userId,
    items: body.items,
    dueDate: body.dueDate,
    taxRate: body.taxRate,
    includeVat: body.includeVat,
    notes: body.notes,
  })

  return { success: true, invoice: result }
})
