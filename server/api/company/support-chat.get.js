import { findSupportChatConfig } from '~~/server/db/queries/companies.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const config = await findSupportChatConfig(auth.membership.company_id)

  return {
    success: true,
    supportChat: config || { enabled: false, display_name: 'Support', responder_identity: 'company', disable_dms: false, staff_can_initiate: true },
  }
})
