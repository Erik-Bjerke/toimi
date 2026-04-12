import { requirePermission } from '~~/server/utils/permissionMiddleware.js'
import { PERMISSIONS } from '~~/server/utils/permissions.js'
import { generateReport } from '~~/server/services/reportService.js'

const VALID_REPORT_TYPES = ['booking_volumes', 'revenue', 'service_utilization']

/**
 * POST /api/report
 * Generate a report. Requires REPORT_CREATE permission.
 *
 * Body: { reportType, startDate, endDate, serviceId?, staffId? }
 */
export default defineEventHandler({
  onRequest: [requirePermission(PERMISSIONS.REPORT.CREATE)],
  async handler(event) {
    const auth = event.context.auth
    if (!auth?.membership?.company_id) {
      throw createError({ statusCode: 400, message: 'No active company context' })
    }

    const body = await readBody(event)
    const errors = validateReportParams(body)
    if (errors.length) {
      throw createError({ statusCode: 400, data: { errors } })
    }

    const result = await generateReport(auth.membership.company_id, {
      reportType: body.reportType,
      startDate: body.startDate,
      endDate: body.endDate,
      serviceId: body.serviceId || undefined,
      staffId: body.staffId || undefined,
    })

    return { success: true, report: result }
  },
})

/**
 * Validate report request parameters (native JS validation).
 * @param {Object} body
 * @returns {string[]} array of error messages
 */
function validateReportParams(body) {
  const errors = []

  if (!body || typeof body !== 'object') {
    return ['Request body is required']
  }

  if (!body.reportType || !VALID_REPORT_TYPES.includes(body.reportType)) {
    errors.push(`reportType must be one of: ${VALID_REPORT_TYPES.join(', ')}`)
  }

  if (!body.startDate || !/^\d{4}-\d{2}-\d{2}$/.test(body.startDate)) {
    errors.push('startDate is required (YYYY-MM-DD)')
  }

  if (!body.endDate || !/^\d{4}-\d{2}-\d{2}$/.test(body.endDate)) {
    errors.push('endDate is required (YYYY-MM-DD)')
  }

  if (body.startDate && body.endDate && body.startDate > body.endDate) {
    errors.push('startDate must be before or equal to endDate')
  }

  return errors
}
