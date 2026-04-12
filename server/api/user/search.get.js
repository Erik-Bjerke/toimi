import { searchClients } from '~~/server/services/userService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  // Only admin/staff can search clients
  if (auth.membership.role === 'client' || auth.membership.role === 'guest') {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const query = getQuery(event)
  if (!query.q || typeof query.q !== 'string' || query.q.trim().length === 0) {
    throw createError({ statusCode: 400, message: 'Search query (q) is required' })
  }

  const limit = query.limit ? Math.min(parseInt(query.limit, 10), 50) : 20

  const clients = await searchClients(auth.membership.company_id, query.q, { limit })

  return { success: true, clients }
})
