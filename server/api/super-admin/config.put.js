import { upsertInstanceConfig } from '~~/server/db/queries/instanceConfig.js'
import { logAction } from '~~/server/services/superAdminService.js'
import { validateUpdateConfig } from '~~/shared/instanceConfig.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user?.is_super_admin) {
    throw createError({ statusCode: 403, message: 'Super admin access required' })
  }

  const body = await readBody(event)
  const errors = validateUpdateConfig(body)
  if (errors.length > 0) {
    throw createError({ statusCode: 400, message: errors.join(', ') })
  }

  const config = await upsertInstanceConfig(body)

  await logAction({
    actorId: auth.user.id,
    action: 'config.update',
    targetType: 'instance_config',
    targetId: config.id,
    details: { fields: Object.keys(body).filter((k) => body[k] !== undefined) },
    ipAddress: getRequestIP(event),
  })

  return { success: true, config }
})
