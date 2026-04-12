import { validateCreateUser } from '~~/shared/user.js'
import { createStaff } from '~~/server/services/staffService.js'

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

  const body = await readBody(event)
  // Force role to staff for validation
  body.role = 'staff'

  const errors = validateCreateUser(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  // Validate permissions array if provided
  if (body.permissions !== undefined && !Array.isArray(body.permissions)) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors: ['permissions must be an array'] } })
  }

  const staff = await createStaff({
    companyId: auth.membership.company_id,
    name: body.name,
    phone: body.phone,
    email: body.email,
    permissions: body.permissions,
    address: body.address,
    city: body.city,
    postcode: body.postcode,
  })

  return { success: true, staff }
})
