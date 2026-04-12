import { sendToUser } from '~~/server/services/notificationService.js'

/**
 * POST /api/push/send
 * Send a push notification to a user.
 * Requires admin or super_admin role.
 *
 * Validates: Requirement 19.2
 */
export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  // Only admins and super_admins can send arbitrary notifications
  if (!auth.user.is_super_admin && auth.membership?.role !== 'admin') {
    throw createError({ statusCode: 403, message: 'Admin role required' })
  }

  const body = await readBody(event)

  if (!body?.userId || typeof body.userId !== 'string') {
    throw createError({ statusCode: 400, message: 'userId is required' })
  }
  if (!body?.title || typeof body.title !== 'string') {
    throw createError({ statusCode: 400, message: 'title is required' })
  }
  if (!body?.body || typeof body.body !== 'string') {
    throw createError({ statusCode: 400, message: 'body is required' })
  }

  const result = await sendToUser(body.userId, {
    title: body.title,
    body: body.body,
    data: body.data || {},
  })

  return { success: true, data: result }
})
