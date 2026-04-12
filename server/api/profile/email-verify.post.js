import { verifyEmailChange } from '~~/server/services/profileService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  const body = await readBody(event)
  if (!body?.token || typeof body.token !== 'string') {
    throw createError({ statusCode: 400, message: 'Token is required' })
  }

  const user = await verifyEmailChange(auth.user.id, body.token)

  return { success: true, user }
})
