import { requestAccountDeletion } from '~~/server/services/profileService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  await requestAccountDeletion(auth.user.id)

  return { success: true, message: 'Account deletion requested' }
})
