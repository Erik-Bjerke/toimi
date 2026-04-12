import { findSessionCountsByDateRange } from '~~/server/db/queries/serviceSessions.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const query = getQuery(event)
  if (!query.startDate) {
    throw createError({ statusCode: 400, message: 'startDate query param is required' })
  }
  if (!query.endDate) {
    throw createError({ statusCode: 400, message: 'endDate query param is required' })
  }

  const counts = await findSessionCountsByDateRange(
    auth.membership.company_id,
    Number(query.startDate),
    Number(query.endDate),
  )

  return { success: true, counts }
})
