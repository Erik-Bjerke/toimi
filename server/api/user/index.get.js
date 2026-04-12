import { listClients } from '~~/server/services/userService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  // Only admin/staff with CLIENTS_VIEW can list clients
  if (auth.membership.role === 'client' || auth.membership.role === 'guest') {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const query = getQuery(event)
  const opts = {
    limit: query.limit ? Math.min(parseInt(query.limit, 10), 100) : 50,
    offset: query.offset ? parseInt(query.offset, 10) : 0,
    groupId: query.groupId || undefined,
    search: query.search || undefined,
  }

  const { clients, total } = await listClients(auth.membership.company_id, opts)

  return { success: true, clients, total }
})
