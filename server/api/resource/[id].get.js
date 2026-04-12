import { getResource } from '~~/server/services/resourceService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const resourceId = getRouterParam(event, 'id')
  const resource = await getResource(resourceId)

  // Ensure the resource belongs to the user's company
  if (resource.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  // Clients can only view their own resources
  if (auth.membership.role === 'client' && resource.owner_id !== auth.user.id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  return { success: true, resource }
})
