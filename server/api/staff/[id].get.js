import { getStaff } from '~~/server/services/staffService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const id = getRouterParam(event, 'id')

  // Admin, super_admin, or the staff member themselves can view
  const isAdmin = auth.membership.role === 'admin' || auth.user.is_super_admin
  const isSelf = auth.membership.id === id

  if (!isAdmin && !isSelf) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const staff = await getStaff(id, auth.membership.company_id)

  return { success: true, staff }
})
