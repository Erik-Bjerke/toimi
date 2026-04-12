import { getService } from '~~/server/services/serviceService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const serviceId = getRouterParam(event, 'id')
  const service = await getService(serviceId)

  // Ensure the service belongs to the user's company
  if (service.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  return { success: true, service }
})
