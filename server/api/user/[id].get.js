import { getClientByUserId } from '~~/server/services/userService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const id = getRouterParam(event, 'id')

  // Clients can only view their own profile
  if (auth.membership.role === 'client' && id !== auth.user.id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  // Guests can only view the granting client's data
  if (auth.membership.role === 'guest') {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const client = await getClientByUserId(id, auth.membership.company_id)

  return { success: true, client }
})
