import { getSubscription } from '~~/server/services/subscriptionService.js'

/**
 * GET /api/subscription
 * Returns the current subscription for the authenticated user's company.
 * Requires auth + admin role.
 */
export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }
  if (auth.membership.role !== 'admin' && !auth.user.is_super_admin) {
    throw createError({ statusCode: 403, message: 'Admin role required' })
  }

  const subscription = await getSubscription(auth.membership.company_id)

  return { success: true, subscription }
})
