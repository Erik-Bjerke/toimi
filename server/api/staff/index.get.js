import { listStaff } from '~~/server/services/staffService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  // Only admin or super_admin can list staff
  if (auth.membership.role !== 'admin' && !auth.user.is_super_admin) {
    throw createError({ statusCode: 403, message: 'Admin role required' })
  }

  const query = getQuery(event)
  const opts = {
    limit: query.limit ? Math.min(parseInt(query.limit, 10), 100) : 50,
    offset: query.offset ? parseInt(query.offset, 10) : 0,
    search: query.search || undefined,
  }

  const { staff, total } = await listStaff(auth.membership.company_id, opts)

  return { success: true, staff, total }
})
