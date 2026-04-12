import { getPayout } from '~~/server/services/payoutService.js'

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

  const payoutId = getRouterParam(event, 'id')
  const payout = await getPayout(payoutId)

  // Verify payout belongs to this company
  if (payout.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  return { success: true, payout }
})
