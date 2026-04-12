import { requestDownload } from '~~/server/services/fileService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  const query = getQuery(event)
  const { fileId } = query

  if (!fileId) {
    throw createError({ statusCode: 400, message: 'fileId query parameter is required' })
  }

  const result = await requestDownload(fileId)

  return { success: true, data: result }
})
