import { validateWorkdays } from '~~/shared/company.js'
import { updateWorkdays } from '~~/server/services/companyService.js'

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
  const errors = validateWorkdays(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const workdays = await updateWorkdays(auth.membership.company_id, body)

  return { success: true, workdays }
})
