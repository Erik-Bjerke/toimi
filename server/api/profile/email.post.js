import { isValidEmail } from '~~/shared/user.js'
import { requestEmailChange } from '~~/server/services/profileService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  const body = await readBody(event)
  if (!body?.email || !isValidEmail(body.email)) {
    throw createError({ statusCode: 400, message: 'Valid email is required' })
  }

  const result = await requestEmailChange(auth.user.id, body.email)

  return { success: true, message: 'Verification token sent', token: result.token }
})
