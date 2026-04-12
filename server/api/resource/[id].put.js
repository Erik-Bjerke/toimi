import { validateUpdateResource } from '~~/shared/resource.js'
import { getResource, updateResource } from '~~/server/services/resourceService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const resourceId = getRouterParam(event, 'id')

  // Verify resource belongs to company
  const existing = await getResource(resourceId)
  if (existing.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  // Clients can only update their own resources
  if (auth.membership.role === 'client' && existing.owner_id !== auth.user.id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const body = await readBody(event)
  const errors = validateUpdateResource(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const resource = await updateResource(resourceId, body)

  return { success: true, resource }
})
