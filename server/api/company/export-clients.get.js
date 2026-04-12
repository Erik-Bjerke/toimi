import { exportClientsCsv } from '~~/server/services/companyService.js'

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

  const csv = await exportClientsCsv(auth.membership.company_id)

  setResponseHeader(event, 'Content-Type', 'text/csv')
  setResponseHeader(event, 'Content-Disposition', 'attachment; filename="clients-export.csv"')

  return csv
})
