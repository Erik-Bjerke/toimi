import { updateCompany, suspendCompany, reactivateCompany, logAction } from '~~/server/services/superAdminService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user?.is_super_admin) {
    throw createError({ statusCode: 403, message: 'Super admin access required' })
  }

  const companyId = getRouterParam(event, 'id')
  if (!companyId) {
    throw createError({ statusCode: 400, message: 'Company ID is required' })
  }

  const body = await readBody(event)
  let company
  let action = 'company.update'

  if (body.action === 'suspend') {
    company = await suspendCompany(companyId)
    action = 'company.suspend'
  } else if (body.action === 'reactivate') {
    company = await reactivateCompany(companyId)
    action = 'company.reactivate'
  } else {
    company = await updateCompany(companyId, body)
  }

  await logAction({
    actorId: auth.user.id,
    action,
    targetType: 'company',
    targetId: companyId,
    details: body.action ? { action: body.action } : { fields: Object.keys(body) },
    ipAddress: getRequestIP(event),
  })

  return { success: true, company }
})
