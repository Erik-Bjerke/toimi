import { validateUpdateUser } from '~~/shared/user.js'
import { updateStaff } from '~~/server/services/staffService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }
  if (auth.membership.role !== 'admin' && !auth.user.is_super_admin) {
    throw createError({ statusCode: 403, message: 'Admin role required' })
  }

  const id = getRouterParam(event, 'id')
  const body = await readBody(event)

  // Validate user fields (name, phone, email, address, city, postcode)
  // Only validate if user-level fields are present
  const hasUserFields = ['name', 'phone', 'email', 'address', 'city', 'postcode'].some(
    (f) => body[f] != null && body[f] !== ''
  )
  if (hasUserFields) {
    const errors = validateUpdateUser(body)
    if (errors.length) {
      throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
    }
  }

  // Validate permissions array if provided
  if (body.permissions !== undefined && !Array.isArray(body.permissions)) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors: ['permissions must be an array'] } })
  }

  const staff = await updateStaff(id, auth.membership.company_id, body)

  return { success: true, staff }
})
