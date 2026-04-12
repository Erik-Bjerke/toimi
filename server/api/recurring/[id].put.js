import { getMandate, updateMandate } from '~~/server/services/recurringService.js'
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
  const permissions = auth.membership.permissions || []
  if (role !== 'admin' && !permissions.includes(PERMISSIONS.RECURRING.EDIT)) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const mandateId = getRouterParam(event, 'id')

  // Verify mandate belongs to this company
  const existing = await getMandate(mandateId)
  if (existing.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const body = await readBody(event)
  const reschedule = body.reschedule === true
  const mandate = await updateMandate(mandateId, body, reschedule)

  return { success: true, mandate }
})
