import { listMandates } from '~~/server/services/recurringService.js'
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
  if (role !== 'admin' && !permissions.includes(PERMISSIONS.RECURRING.VIEW)) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const query = getQuery(event)
  const filters = {}
  if (query.userId) filters.userId = query.userId
  if (query.enabled !== undefined) filters.enabled = query.enabled === 'true'

  const mandates = await listMandates(auth.membership.company_id, filters)
  return { success: true, mandates }
})
