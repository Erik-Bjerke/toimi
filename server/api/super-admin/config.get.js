import { findInstanceConfig } from '~~/server/db/queries/instanceConfig.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user?.is_super_admin) {
    throw createError({ statusCode: 403, message: 'Super admin access required' })
  }

  const config = await findInstanceConfig()

  return { success: true, config: config || null }
})
