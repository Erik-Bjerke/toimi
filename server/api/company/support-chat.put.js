import { upsertSupportChatConfig, findSupportChatConfig } from '~~/server/db/queries/companies.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }
  if (auth.membership.role !== 'admin') {
    throw createError({ statusCode: 403, message: 'Admin role required' })
  }

  const body = await readBody(event)

  // Validate fields
  const allowed = ['enabled', 'display_name', 'responder_identity', 'disable_dms', 'staff_can_initiate']
  const data = {}
  for (const key of allowed) {
    if (body[key] !== undefined) data[key] = body[key]
  }

  if (data.enabled !== undefined && typeof data.enabled !== 'boolean') {
    throw createError({ statusCode: 400, message: 'enabled must be a boolean' })
  }
  if (data.responder_identity && !['name', 'company', 'both'].includes(data.responder_identity)) {
    throw createError({ statusCode: 400, message: 'responder_identity must be name, company, or both' })
  }

  // Merge with existing config so partial updates work
  const existing = await findSupportChatConfig(auth.membership.company_id) || {}
  const merged = { ...existing, ...data }

  const config = await upsertSupportChatConfig(auth.membership.company_id, merged)

  return { success: true, supportChat: config }
})
