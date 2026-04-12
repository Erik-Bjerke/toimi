import { createBookingsGroup } from '~~/server/db/queries/groups.js'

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

  const body = await readBody(event)

  if (!body.name || !body.name.trim()) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors: ['Name is required'] } })
  }

  const group = await createBookingsGroup({
    company_id: auth.membership.company_id,
    name: body.name.trim(),
    assigned_staff: body.assignedStaff ?? null,
    notes: body.notes ?? null,
  })

  return { success: true, group }
})
