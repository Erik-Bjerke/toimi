import { getService, updateCustomPrices } from '~~/server/services/serviceService.js'

const VALID_TARGET_TYPES = ['client', 'resource']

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
  if (!Array.isArray(body.prices)) {
    throw createError({ statusCode: 400, message: 'prices must be an array' })
  }

  // Validate custom prices
  for (const p of body.prices) {
    if (!VALID_TARGET_TYPES.includes(p.target_type)) {
      throw createError({ statusCode: 400, message: `Invalid target_type: ${p.target_type}` })
    }
    if (!p.target_id) {
      throw createError({ statusCode: 400, message: 'target_id is required' })
    }
    if (!Number.isInteger(p.price) || p.price < 0) {
      throw createError({ statusCode: 400, message: 'price must be a non-negative integer' })
    }
  }

  const prices = await updateCustomPrices(serviceId, body.prices)

  return { success: true, prices }
})
