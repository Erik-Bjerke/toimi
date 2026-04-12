import { fetchAvailableTimes } from '~~/server/services/bookingService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const query = getQuery(event)
  if (!query.serviceId) {
    throw createError({ statusCode: 400, message: 'serviceId query param is required' })
  }
  if (!query.date) {
    throw createError({ statusCode: 400, message: 'date query param is required' })
  }

  const result = await fetchAvailableTimes({
    companyId: auth.membership.company_id,
    serviceId: query.serviceId,
    date: query.date,
    flowType: query.flowType,
  })

  return { success: true, data: result }
})
