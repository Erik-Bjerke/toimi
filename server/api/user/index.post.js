import { validateCreateUser } from '~~/shared/user.js'
import { createClient } from '~~/server/services/userService.js'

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
  // Force role to client for this endpoint
  body.role = 'client'

  const errors = validateCreateUser(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const client = await createClient({
    companyId: auth.membership.company_id,
    name: body.name,
    phone: body.phone,
    email: body.email,
    address: body.address,
    city: body.city,
    postcode: body.postcode,
    emergencyName: body.emergencyName,
    emergencyNumber: body.emergencyNumber,
    emergencyEmail: body.emergencyEmail,
    emergencyAddress: body.emergencyAddress,
    houseAccess: body.houseAccess,
    houseAccessNote: body.houseAccessNote,
    notesSearchable: body.notesSearchable,
    notesNonSearchable: body.notesNonSearchable,
    defaultStaffId: body.defaultStaffId,
    groupId: body.groupId,
    color: body.color,
  })

  return { success: true, client }
})
