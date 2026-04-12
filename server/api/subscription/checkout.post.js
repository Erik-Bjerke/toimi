import { validateCheckout } from '~~/shared/subscription.js'
import { createCheckout } from '~~/server/services/subscriptionService.js'

/**
 * POST /api/subscription/checkout
 * Creates a subscription checkout session via the Payment_Gateway.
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

  const body = await readBody(event)
  const errors = validateCheckout(body)
  if (errors.length) {
    throw createError({ statusCode: 400, data: { errors } })
  }

  const result = await createCheckout(auth.membership.company_id, body.planId)

  return { success: true, subscription: result }
})
