import { validatePasswordPayload } from '~~/shared/auth.js'
import { setPassword } from '~~/server/services/authService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  const body = await readBody(event)
  const errors = validatePasswordPayload(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  await setPassword({
    userId: auth.user.id,
    newPassword: body.newPassword,
    currentPassword: body.currentPassword,
  })

  return { success: true, message: 'Password updated' }
})
