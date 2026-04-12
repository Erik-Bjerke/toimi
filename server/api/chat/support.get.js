import { getSupportMessages } from '~~/server/services/chatService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const query = getQuery(event)

  // clientUserId defaults to the current user (client viewing their own thread)
  // Admin/staff can pass a clientUserId to view a specific client's thread
  const clientUserId = query.clientUserId || auth.user.id

  // Clients can only view their own support thread
  if (auth.membership.role === 'client' && clientUserId !== auth.user.id) {
    throw createError({ statusCode: 403, message: 'Clients can only view their own support thread' })
  }

  const opts = {
    limit: query.limit ? Math.min(parseInt(query.limit, 10), 100) : 50,
    offset: query.offset ? parseInt(query.offset, 10) : 0,
  }

  const result = await getSupportMessages(auth.membership.company_id, clientUserId, opts)

  return { success: true, ...result }
})
