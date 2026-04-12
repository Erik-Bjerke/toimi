import { confirmUpload } from '~~/server/services/fileService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  const body = await readBody(event)
  const { fileId } = body || {}

  if (!fileId) {
    throw createError({ statusCode: 400, message: 'fileId is required' })
  }

  const file = await confirmUpload(fileId, auth.user.id)

  return { success: true, file }
})
