import { resetUnreadCounts } from '~~/server/services/chatService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const body = await readBody(event)

  // At least one target must be specified
  if (!body.otherUserId && !body.groupId && !body.support) {
    throw createError({ statusCode: 400, message: 'Specify otherUserId, groupId, or support: true' })
  }

  await resetUnreadCounts({
    userId: auth.user.id,
    companyId: auth.membership.company_id,
    otherUserId: body.otherUserId,
    groupId: body.groupId,
    support: body.support,
  })

  return { success: true }
})
