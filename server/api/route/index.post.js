import { createRoute } from '~~/server/db/queries/routes.js'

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

  if (!body.date) {
    throw createError({ statusCode: 400, message: 'date is required' })
  }

  const route = await createRoute({
    company_id: auth.membership.company_id,
    name: body.name,
    date: body.date,
    assigned_staff: body.assignedStaff,
  })

  return { success: true, route }
})
