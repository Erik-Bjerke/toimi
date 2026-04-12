import { validateBulkCreateUsers } from '~~/shared/user.js'
import { bulkCreateClients } from '~~/server/services/userService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }
  if (auth.membership.role !== 'admin' && !auth.user.is_super_admin) {
    throw createError({ statusCode: 403, message: 'Admin role required' })
  }

  const body = await readBody(event)
  const users = body.users || body

  // Force role to client for all entries
  if (Array.isArray(users)) {
    users.forEach((u) => { u.role = 'client' })
  }

  const errors = validateBulkCreateUsers(users)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const result = await bulkCreateClients(auth.membership.company_id, users)

  return {
    success: true,
    created: result.created,
    errors: result.errors,
    totalCreated: result.created.length,
    totalErrors: result.errors.length,
  }
})
