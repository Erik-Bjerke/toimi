import { getCompanyDetails } from '~~/server/services/superAdminService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user?.is_super_admin) {
    throw createError({ statusCode: 403, message: 'Super admin access required' })
  }

  const companyId = getRouterParam(event, 'id')
  if (!companyId) {
    throw createError({ statusCode: 400, message: 'Company ID is required' })
  }

  const company = await getCompanyDetails(companyId)

  return { success: true, company }
})
