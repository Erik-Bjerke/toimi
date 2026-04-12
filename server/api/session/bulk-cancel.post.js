import { bulkCancel } from '~~/server/services/sessionService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const body = await readBody(event)
  if (!Array.isArray(body.sessionIds) || !body.sessionIds.length) {
    throw createError({ statusCode: 400, message: 'sessionIds must be a non-empty array' })
  }

  const isAdmin = auth.membership.role === 'admin'
  const sessions = await bulkCancel(body.sessionIds, auth.user.id, isAdmin)

  return { success: true, sessions }
})
