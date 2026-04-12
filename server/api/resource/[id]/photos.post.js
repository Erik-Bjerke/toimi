import { getResource, setResourcePhoto } from '~~/server/services/resourceService.js'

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
  const resource = await getResource(resourceId)
  if (resource.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  // Clients can only update their own resource photos
  if (auth.membership.role === 'client' && resource.owner_id !== auth.user.id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const body = await readBody(event)
  if (!body.photoUrl || typeof body.photoUrl !== 'string') {
    throw createError({ statusCode: 400, message: 'photoUrl is required' })
  }

  const updated = await setResourcePhoto(resourceId, body.photoUrl)

  return { success: true, resource: updated }
})
