import { findBookingsGroupById, deleteBookingsGroup } from '~~/server/db/queries/groups.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }
  if (auth.membership.role !== 'admin') {
    throw createError({ statusCode: 403, message: 'Admin role required' })
  }

  const groupId = getRouterParam(event, 'id')

  // Verify group exists and belongs to company
  const existing = await findBookingsGroupById(groupId)
  if (!existing) {
    throw createError({ statusCode: 404, message: 'Bookings group not found' })
  }
  if (existing.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  await deleteBookingsGroup(groupId)

  return { success: true }
})
