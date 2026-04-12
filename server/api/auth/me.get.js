import { getCurrentUser } from '~~/server/services/authService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  const { user, memberships } = await getCurrentUser(auth.user.id)

  return {
    success: true,
    user,
    memberships,
    session: auth.session,
  }
})
