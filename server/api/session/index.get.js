import { listSessions } from '~~/server/services/sessionService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const query = getQuery(event)

  const filters = {}
  if (query.startDate) filters.startDate = query.startDate
  if (query.endDate) filters.endDate = query.endDate
  if (query.status) filters.status = query.status
  if (query.serviceId) filters.serviceId = query.serviceId
  if (query.staffId) filters.staffId = query.staffId
  if (query.userId) filters.userId = query.userId

  const sessions = await listSessions(auth.membership.company_id, filters)

  return { success: true, sessions }
})
