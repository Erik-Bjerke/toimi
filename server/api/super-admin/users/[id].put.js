import { updateUser, logAction } from '~~/server/services/superAdminService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user?.is_super_admin) {
    throw createError({ statusCode: 403, message: 'Super admin access required' })
  }

  const userId = getRouterParam(event, 'id')
  if (!userId) {
    throw createError({ statusCode: 400, message: 'User ID is required' })
  }

  const body = await readBody(event)
  const user = await updateUser(userId, body)

  await logAction({
    actorId: auth.user.id,
    action: 'user.update',
    targetType: 'user',
    targetId: userId,
    details: { fields: Object.keys(body) },
    ipAddress: getRequestIP(event),
  })

  return { success: true, user }
})
