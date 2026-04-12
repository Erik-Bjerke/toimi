import { cleanupOrphanRecords, runIntegrityChecks, logAction } from '~~/server/services/superAdminService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user?.is_super_admin) {
    throw createError({ statusCode: 403, message: 'Super admin access required' })
  }

  const body = await readBody(event)
  const operation = body?.operation

  if (!operation) {
    throw createError({ statusCode: 400, message: 'operation is required (orphan_cleanup | integrity_check)' })
  }

  let result

  switch (operation) {
    case 'orphan_cleanup':
      result = await cleanupOrphanRecords()
      break
    case 'integrity_check':
      result = await runIntegrityChecks()
      break
    default:
      throw createError({ statusCode: 400, message: `Unknown operation: ${operation}` })
  }

  await logAction({
    actorId: auth.user.id,
    action: `maintenance.${operation}`,
    targetType: 'system',
    details: { operation, result },
    ipAddress: getRequestIP(event),
  })

  return { success: true, operation, result }
})
