import { updateSubscription, logAction } from '~~/server/services/superAdminService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user?.is_super_admin) {
    throw createError({ statusCode: 403, message: 'Super admin access required' })
  }

  const subscriptionId = getRouterParam(event, 'id')
  if (!subscriptionId) {
    throw createError({ statusCode: 400, message: 'Subscription ID is required' })
  }

  const body = await readBody(event)
  const subscription = await updateSubscription(subscriptionId, body)

  await logAction({
    actorId: auth.user.id,
    action: 'subscription.update',
    targetType: 'subscription',
    targetId: subscriptionId,
    details: { fields: Object.keys(body) },
    ipAddress: getRequestIP(event),
  })

  return { success: true, subscription }
})
