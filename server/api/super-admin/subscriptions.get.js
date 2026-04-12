import { listAllSubscriptions } from '~~/server/services/superAdminService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user?.is_super_admin) {
    throw createError({ statusCode: 403, message: 'Super admin access required' })
  }

  const query = getQuery(event)
  const opts = {
    limit: Math.min(parseInt(query.limit) || 50, 100),
    offset: parseInt(query.offset) || 0,
    status: query.status || undefined,
  }

  const { rows, total } = await listAllSubscriptions(opts)

  return { success: true, subscriptions: rows, total, limit: opts.limit, offset: opts.offset }
})
