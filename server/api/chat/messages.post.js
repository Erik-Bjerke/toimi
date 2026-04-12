import { validateSendMessage } from '~~/shared/chat.js'
import { sendMessage, forwardMessage, deleteMessage } from '~~/server/services/chatService.js'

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

  // Forward message
  if (action === 'forward') {
    if (!body.toUserId || !body.originalMessageId) {
      throw createError({ statusCode: 400, message: 'toUserId and originalMessageId are required for forwarding' })
    }
    const msg = await forwardMessage({
      companyId: auth.membership.company_id,
      fromUserId: auth.user.id,
      toUserId: body.toUserId,
      originalMessageId: body.originalMessageId,
      message: body.message,
    })
    return { success: true, message: msg }
  }

  // Delete message
  if (action === 'delete') {
    if (!body.messageId) {
      throw createError({ statusCode: 400, message: 'messageId is required for deletion' })
    }
    const deleted = await deleteMessage(body.messageId, auth.user.id, auth.membership.company_id)
    return { success: true, message: deleted }
  }

  // Send message (default)
  const errors = validateSendMessage(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const msg = await sendMessage({
    companyId: auth.membership.company_id,
    fromUserId: auth.user.id,
    toUserId: body.toUserId,
    message: body.message,
    fileKey: body.fileKey,
    fileName: body.fileName,
    fileType: body.fileType,
  })

  return { success: true, message: msg }
})
