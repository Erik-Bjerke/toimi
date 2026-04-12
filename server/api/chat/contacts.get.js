import { getContactList } from '~~/server/services/chatService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const { dm, groups } = await getContactList(auth.user.id, auth.membership.company_id)

  // Build contacts list with user info
  const contacts = dm.map((c) => ({
    user_id: c.contact_id,
    user_name: c.contact_name,
    user_photo: c.contact_photo,
    last_message: c.last_message_deleted ? 'Message deleted' : c.last_message,
    last_message_at: c.last_message_at,
    last_message_file: c.last_message_file_key || null,
  }))

  return { success: true, contacts }
})
