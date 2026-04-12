import { validateCreateResource } from '~~/shared/resource.js'
import { createResource } from '~~/server/services/resourceService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const body = await readBody(event)
  // Set companyId from auth context
  body.companyId = auth.membership.company_id

  // Clients can only create resources for themselves
  if (auth.membership.role === 'client') {
    body.ownerId = auth.user.id
  }

  const errors = validateCreateResource(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  // Non-admin users can only create resources for themselves
  if (auth.membership.role !== 'admin' && body.ownerId !== auth.user.id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const resource = await createResource(body)

  return { success: true, resource }
})
