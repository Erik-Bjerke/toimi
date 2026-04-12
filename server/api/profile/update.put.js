import { validateUpdateUser } from '~~/shared/user.js'
import { updateProfile } from '~~/server/services/profileService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  const body = await readBody(event)
  const errors = validateUpdateUser(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const user = await updateProfile(auth.user.id, body)

  return { success: true, user }
})
