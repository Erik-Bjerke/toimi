import { getCompanyPolicies } from '~~/server/services/companyService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const policies = await getCompanyPolicies(auth.membership.company_id)

  return { success: true, policies }
})
