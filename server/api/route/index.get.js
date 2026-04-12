import { findRoutesByCompany } from '~~/server/db/queries/routes.js'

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
  if (query.date) filters.date = query.date
  if (query.staffId) filters.staffId = query.staffId

  const routes = await findRoutesByCompany(auth.membership.company_id, filters)

  return { success: true, routes }
})
