import { validateCreateMandate } from '~~/shared/recurringBooking.js'
import { createMandate } from '~~/server/services/recurringService.js'
import { PERMISSIONS } from '~~/server/utils/permissions.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const role = auth.membership.role
  const permissions = auth.membership.permissions || []
  if (role !== 'admin' && !permissions.includes(PERMISSIONS.RECURRING.CREATE)) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const body = await readBody(event)
  const errors = validateCreateMandate(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const mandate = await createMandate({
    companyId: auth.membership.company_id,
    userId: body.userId || auth.user.id,
    serviceId: body.serviceId,
    resourceIds: body.resourceIds,
    scheduleType: body.scheduleType,
    scheduleConfig: body.scheduleConfig,
    skipDates: body.skipDates,
    startDate: body.startDate,
    endDate: body.endDate,
    paymentMethod: body.paymentMethod,
    paymentTiming: body.paymentTiming,
    paymentInterval: body.paymentInterval,
    leadTimeMonths: body.leadTimeMonths,
  })

  return { success: true, mandate }
})
