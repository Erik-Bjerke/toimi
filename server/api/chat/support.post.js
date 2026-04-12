import { sendSupportMessage, deleteSupportMessage } from '~~/server/services/chatService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const body = await readBody(event)
  const { action } = body

  // Delete support message
  if (action === 'delete') {
    if (!body.messageId) {
      throw createError({ statusCode: 400, message: 'messageId is required' })
    }
    const deleted = await deleteSupportMessage(body.messageId, auth.user.id, auth.membership.company_id)
    return { success: true, message: deleted }
  }

  // Send support message (default)
  if (!body.message && !body.fileKey) {
    throw createError({ statusCode: 400, message: 'message or fileKey is required' })
  }

  const isClient = auth.membership.role === 'client'
  const clientUserId = isClient ? auth.user.id : body.clientUserId

  if (!isClient && !clientUserId) {
    throw createError({ statusCode: 400, message: 'clientUserId is required for staff/admin' })
  }

  // Clients can only send to their own thread
  if (isClient && body.clientUserId && body.clientUserId !== auth.user.id) {
    throw createError({ statusCode: 403, message: 'Clients can only send to their own support thread' })
  }

  const msg = await sendSupportMessage({
    companyId: auth.membership.company_id,
    fromUserId: auth.user.id,
    isFromSupport: !isClient,
    message: body.message,
    fileKey: body.fileKey,
    fileName: body.fileName,
    fileType: body.fileType,
    clientUserId,
  })

  return { success: true, message: msg }
})
