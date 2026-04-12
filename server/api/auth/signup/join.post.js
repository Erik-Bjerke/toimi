import { validateSignupJoinPayload } from '~~/shared/auth.js'
import { signupJoin } from '~~/server/services/authService.js'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const errors = validateSignupJoinPayload(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const result = await signupJoin({
    phone: body.phone,
    code: body.code,
    name: body.name,
    email: body.email,
    password: body.password,
    invitationId: body.invitationId,
  })

  return {
    success: true,
    user: result.user,
    membership: result.membership,
  }
})
