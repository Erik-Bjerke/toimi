import { findAuditEntries, countAuditEntries } from '~~/server/db/queries/audit.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user?.is_super_admin) {
    throw createError({ statusCode: 403, message: 'Super admin access required' })
  }

  const query = getQuery(event)
  const filters = {
    actor_id: query.actor_id || undefined,
    action: query.action || undefined,
    target_type: query.target_type || undefined,
    target_id: query.target_id || undefined,
    from: query.from || undefined,
    to: query.to || undefined,
    limit: Math.min(parseInt(query.limit) || 50, 100),
    offset: parseInt(query.offset) || 0,
  }

  const [entries, total] = await Promise.all([
    findAuditEntries(filters),
    countAuditEntries(filters),
  ])

  return { success: true, entries, total, limit: filters.limit, offset: filters.offset }
})
