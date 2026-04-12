import { validateCreatePayout } from '~~/shared/payout.js'
import { createPayout } from '~~/server/services/payoutService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  // Admin only
  if (auth.membership.role !== 'admin') {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const body = await readBody(event)
  const errors = validateCreatePayout(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const payout = await createPayout({
    companyId: auth.membership.company_id,
    currency: body.currency,
  })

  return { success: true, payout }
})
