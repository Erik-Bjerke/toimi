import { validateCreateService } from '~~/shared/service.js'
import { createService } from '~~/server/services/serviceService.js'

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
  // Ensure companyId is set from auth context
  body.companyId = auth.membership.company_id

  const errors = validateCreateService(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const service = await createService(body)

  return { success: true, service }
})
