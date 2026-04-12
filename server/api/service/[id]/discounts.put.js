import { getService, updateDiscounts } from '~~/server/services/serviceService.js'

const VALID_DISCOUNT_TYPES = ['early_booking', 'late_booking', 'multiple_resources', 'multiple_bookings', 'weekday']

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
  if (!Array.isArray(body.discounts)) {
    throw createError({ statusCode: 400, message: 'discounts must be an array' })
  }

  // Validate discount types
  for (const d of body.discounts) {
    if (!VALID_DISCOUNT_TYPES.includes(d.discount_type)) {
      throw createError({
        statusCode: 400,
        message: `Invalid discount_type: ${d.discount_type}. Must be one of: ${VALID_DISCOUNT_TYPES.join(', ')}`,
      })
    }
  }

  const discounts = await updateDiscounts(serviceId, body.discounts)

  return { success: true, discounts }
})
