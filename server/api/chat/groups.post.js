import { validateCreateGroup } from '~~/shared/chat.js'
import { createGroup, updateGroup, deleteGroup, sendGroupMessage, deleteGroupMessage, getGroupMessages } from '~~/server/services/chatService.js'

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

  // Update group
  if (action === 'update') {
    if (!body.groupId) {
      throw createError({ statusCode: 400, message: 'groupId is required' })
    }
    const group = await updateGroup({
      groupId: body.groupId,
      userId: auth.user.id,
      name: body.name,
      addMemberIds: body.addMemberIds,
      removeMemberIds: body.removeMemberIds,
    })
    return { success: true, group }
  }

  // Delete group
  if (action === 'delete') {
    if (!body.groupId) {
      throw createError({ statusCode: 400, message: 'groupId is required' })
    }
    await deleteGroup(body.groupId, auth.user.id)
    return { success: true }
  }

  // Send group message
  if (action === 'sendMessage') {
    if (!body.groupId) {
      throw createError({ statusCode: 400, message: 'groupId is required' })
    }
    if (!body.message && !body.fileKey) {
      throw createError({ statusCode: 400, message: 'message or fileKey is required' })
    }
    const msg = await sendGroupMessage({
      groupId: body.groupId,
      fromUserId: auth.user.id,
      message: body.message,
      fileKey: body.fileKey,
      fileName: body.fileName,
      fileType: body.fileType,
    })
    return { success: true, message: msg }
  }

  // Delete group message
  if (action === 'deleteMessage') {
    if (!body.messageId) {
      throw createError({ statusCode: 400, message: 'messageId is required' })
    }
    const deleted = await deleteGroupMessage(body.messageId, auth.user.id, auth.membership.company_id)
    return { success: true, message: deleted }
  }

  // Get group messages
  if (action === 'getMessages') {
    if (!body.groupId) {
      throw createError({ statusCode: 400, message: 'groupId is required' })
    }
    const opts = {
      limit: body.limit ? Math.min(parseInt(body.limit, 10), 100) : 50,
      offset: body.offset ? parseInt(body.offset, 10) : 0,
    }
    const result = await getGroupMessages(body.groupId, auth.user.id, opts)
    return { success: true, ...result }
  }

  // Create group (default)
  const errors = validateCreateGroup(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const group = await createGroup({
    companyId: auth.membership.company_id,
    createdBy: auth.user.id,
    name: body.name,
    type: body.type || 'group',
    memberIds: body.memberIds,
  })

  return { success: true, group }
})
