import { listResources, listResourcesByOwner } from '~~/server/services/resourceService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const query = getQuery(event)
  let resources

  if (query.ownerId) {
    // Filter by owner — clients can only see their own
    if (auth.membership.role === 'client' && query.ownerId !== auth.user.id) {
      throw createError({ statusCode: 403, message: 'Forbidden' })
    }
    resources = await listResourcesByOwner(query.ownerId, auth.membership.company_id)
  } else if (auth.membership.role === 'client') {
    // Clients see only their own resources
    resources = await listResourcesByOwner(auth.user.id, auth.membership.company_id)
  } else {
    // Admins/staff see all company resources
    resources = await listResources(auth.membership.company_id)
  }

  return { success: true, resources }
})
