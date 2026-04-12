import { getResource, listRecords } from '~~/server/services/resourceService.js'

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

  // Clients can only view their own resource records
  if (auth.membership.role === 'client' && resource.owner_id !== auth.user.id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const query = getQuery(event)
  const warningDays = query.warningDays ? Number(query.warningDays) : undefined

  const records = await listRecords(resourceId, warningDays)

  return { success: true, records }
})
