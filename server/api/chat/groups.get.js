import { listGroups, getGroup } from '~~/server/services/chatService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const query = getQuery(event)

  // If groupId is provided, return single group with members
  if (query.groupId) {
    const group = await getGroup(query.groupId, auth.user.id)
    return { success: true, group }
  }

  // Otherwise list all groups for the user
  const groups = await listGroups(auth.user.id, auth.membership.company_id)
  return { success: true, groups }
})
