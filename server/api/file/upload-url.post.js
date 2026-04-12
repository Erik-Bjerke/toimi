import { requestUpload } from '~~/server/services/fileService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  const body = await readBody(event)
  const { contentType, size, entityType, entityId } = body || {}

  if (!contentType) {
    throw createError({ statusCode: 400, message: 'contentType is required' })
  }
  if (!entityType) {
    throw createError({ statusCode: 400, message: 'entityType is required' })
  }

  const companyId = auth.membership?.company_id || null

  const result = await requestUpload({
    contentType,
    size,
    entityType,
    entityId,
    companyId,
    uploadedBy: auth.user.id,
  })

  return { success: true, data: result }
})
