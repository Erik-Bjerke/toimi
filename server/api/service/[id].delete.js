import { getService, deleteService } from '~~/server/services/serviceService.js'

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

  const serviceId = getRouterParam(event, 'id')

  // Verify service belongs to company
  const existing = await getService(serviceId)
  if (existing.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  await deleteService(serviceId)

  return { success: true }
})
