import { updatePhoto } from '~~/server/services/profileService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  const body = await readBody(event)
  if (!body?.photo || typeof body.photo !== 'string') {
    throw createError({ statusCode: 400, message: 'Photo URL is required' })
  }

  const user = await updatePhoto(auth.user.id, body.photo)

  return { success: true, user }
})
