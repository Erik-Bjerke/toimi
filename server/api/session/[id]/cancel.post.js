import { cancelSession, getSession } from '~~/server/services/sessionService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const sessionId = getRouterParam(event, 'id')

  // Verify session belongs to company
  const existing = await getSession(sessionId)
  if (existing.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const body = await readBody(event)
  const isAdmin = auth.membership.role === 'admin'

  const session = await cancelSession(
    sessionId,
    auth.user.id,
    isAdmin,
    body?.reason,
  )

  return { success: true, session }
})
