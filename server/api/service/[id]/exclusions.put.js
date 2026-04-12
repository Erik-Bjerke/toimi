import { getService, updateExclusions } from '~~/server/services/serviceService.js'

const VALID_TARGET_TYPES = ['client', 'resource']
const VALID_TIME_TYPES = ['wholeDay', 'timeRange']
const VALID_DATE_TYPES = ['allDays', 'specificDates', 'daysOfWeek']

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

  const body = await readBody(event)
  if (!Array.isArray(body.exclusions)) {
    throw createError({ statusCode: 400, message: 'exclusions must be an array' })
  }

  // Validate exclusions
  for (const e of body.exclusions) {
    if (!VALID_TARGET_TYPES.includes(e.target_type)) {
      throw createError({ statusCode: 400, message: `Invalid target_type: ${e.target_type}` })
    }
    if (!Array.isArray(e.target_ids) || e.target_ids.length === 0) {
      throw createError({ statusCode: 400, message: 'target_ids must be a non-empty array' })
    }
    if (e.time_type && !VALID_TIME_TYPES.includes(e.time_type)) {
      throw createError({ statusCode: 400, message: `Invalid time_type: ${e.time_type}` })
    }
    if (e.date_type && !VALID_DATE_TYPES.includes(e.date_type)) {
      throw createError({ statusCode: 400, message: `Invalid date_type: ${e.date_type}` })
    }
  }

  const exclusions = await updateExclusions(serviceId, body.exclusions)

  return { success: true, exclusions }
})
