import { findRouteById, deleteRoute } from '~~/server/db/queries/routes.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }
  if (auth.membership.role !== 'admin') {
    throw createError({ statusCode: 403, message: 'Admin role required' })
  }

  const routeId = getRouterParam(event, 'id')

  const existing = await findRouteById(routeId)
  if (!existing) {
    throw createError({ statusCode: 404, message: 'Route not found' })
  }
  if (existing.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  await deleteRoute(routeId)

  return { success: true }
})
