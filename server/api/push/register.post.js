import { registerToken } from '~~/server/services/notificationService.js'

/**
 * POST /api/push/register
 * Register an FCM token for the authenticated user.
 *
 * Validates: Requirement 19.1
 */
export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  const body = await readBody(event)

  if (!body?.token || typeof body.token !== 'string') {
    throw createError({ statusCode: 400, message: 'FCM token is required' })
  }

  const result = await registerToken(
    auth.user.id,
    body.token,
    body.deviceInfo || null,
  )

  return { success: true, data: { id: result.id } }
})
