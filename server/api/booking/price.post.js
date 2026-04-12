import { calculatePrice } from '~~/server/services/bookingService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const body = await readBody(event)
  if (!body.serviceId) {
    throw createError({ statusCode: 400, message: 'serviceId is required' })
  }
  if (!Array.isArray(body.dates) || !body.dates.length) {
    throw createError({ statusCode: 400, message: 'dates must be a non-empty array' })
  }
  if (!Array.isArray(body.resourceIds) || !body.resourceIds.length) {
    throw createError({ statusCode: 400, message: 'resourceIds must be a non-empty array' })
  }

  const result = await calculatePrice({
    serviceId: body.serviceId,
    dates: body.dates,
    resourceIds: body.resourceIds,
    clientId: body.clientId ?? auth.user.id,
  })

  return { success: true, data: result }
})
