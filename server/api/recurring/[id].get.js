import { getMandate } from '~~/server/services/recurringService.js'
import { PERMISSIONS } from '~~/server/utils/permissions.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const mandateId = getRouterParam(event, 'id')
  const mandate = await getMandate(mandateId)

  // Verify mandate belongs to this company
  if (mandate.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const role = auth.membership.role
  const permissions = auth.membership.permissions || []
  if (role !== 'admin' && !permissions.includes(PERMISSIONS.RECURRING.VIEW)) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  return { success: true, mandate }
})
