import { validateRescheduleBooking } from '~~/shared/booking.js'
import { rescheduleSession, getSession } from '~~/server/services/sessionService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const sessionId = getRouterParam(event, 'id')
  const body = await readBody(event)

  // Validate payload
  const errors = validateRescheduleBooking({ sessionId, ...body })
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  // Verify session belongs to company
  const existing = await getSession(sessionId)
  if (existing.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const session = await rescheduleSession(
    sessionId,
    body.newDate,
    body.newStartTime,
    body.newEndTime,
    auth.user.id,
  )

  return { success: true, session }
})
