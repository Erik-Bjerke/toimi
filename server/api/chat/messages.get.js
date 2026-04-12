import { getMessages } from '~~/server/services/chatService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const query = getQuery(event)
  const contactId = query.contactId
  if (!contactId) {
    throw createError({ statusCode: 400, message: 'contactId is required' })
  }

  const opts = {
    limit: query.limit ? Math.min(parseInt(query.limit, 10), 100) : 50,
    offset: query.offset ? parseInt(query.offset, 10) : 0,
  }

  const result = await getMessages(auth.membership.company_id, auth.user.id, contactId, opts)

  return { success: true, ...result }
})
