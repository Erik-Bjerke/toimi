import { inviteClient } from '~~/server/services/userService.js'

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

  const id = getRouterParam(event, 'id')
  const body = await readBody(event)

  if (!body.phone || typeof body.phone !== 'string') {
    throw createError({ statusCode: 400, message: 'phone is required' })
  }
  if (!body.name || typeof body.name !== 'string') {
    throw createError({ statusCode: 400, message: 'name is required' })
  }

  const result = await inviteClient(auth.membership.company_id, {
    phone: body.phone,
    name: body.name,
    email: body.email,
  })

  return { success: true, invitation: result }
})
