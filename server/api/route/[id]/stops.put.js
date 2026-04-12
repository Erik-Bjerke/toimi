import { findRouteById, reorderStops } from '~~/server/db/queries/routes.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const routeId = getRouterParam(event, 'id')

  const existing = await findRouteById(routeId)
  if (!existing) {
    throw createError({ statusCode: 404, message: 'Route not found' })
  }
  if (existing.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const body = await readBody(event)
  if (!Array.isArray(body.items)) {
    throw createError({ statusCode: 400, message: 'items must be an array of {stopId, stopOrder}' })
  }

  for (const item of body.items) {
    if (!item.stopId || typeof item.stopOrder !== 'number') {
      throw createError({ statusCode: 400, message: 'Each item must have stopId (string) and stopOrder (number)' })
    }
  }

  await reorderStops(routeId, body.items)

  return { success: true }
})
