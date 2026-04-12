import { getIncomingPayoutDetails } from '~~/server/services/payoutService.js'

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

  const result = await getIncomingPayoutDetails(auth.membership.company_id)
  return {
    success: true,
    sessions: result.sessions,
    totalPrice: result.totalPrice,
    totalFees: result.totalFees,
    netAmount: result.netAmount,
  }
})
