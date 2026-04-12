import { validateResourceRecord } from '~~/shared/resource.js'
import { getResource, upsertRecords } from '~~/server/services/resourceService.js'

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

  // Clients can only update their own resource records
  if (auth.membership.role === 'client' && resource.owner_id !== auth.user.id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const body = await readBody(event)
  const records = Array.isArray(body.records) ? body.records : [body]

  // Validate each record
  for (const record of records) {
    const errors = validateResourceRecord(record)
    if (errors.length) {
      throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
    }
  }

  const updated = await upsertRecords(resourceId, records)

  return { success: true, records: updated }
})
