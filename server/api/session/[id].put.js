import { getSession } from '~~/server/services/sessionService.js'
import * as sessionQueries from '~~/server/db/queries/serviceSessions.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const sessionId = getRouterParam(event, 'id')
  const existing = await getSession(sessionId)

  if (existing.company_id !== auth.membership.company_id) {
    throw createError({ statusCode: 403, message: 'Forbidden' })
  }

  const body = await readBody(event)

  // Map camelCase to snake_case for allowed update fields
  const updateData = {}
  const fieldMap = {
    startTime: 'start_time',
    endTime: 'end_time',
    assignedStaff: 'assigned_staff',
    comment: 'comment',
    displayOrder: 'display_order',
    pickupAddress: 'pickup_address',
    dropoffAddress: 'dropoff_address',
    doNotInvoice: 'do_not_invoice',
    paymentMethod: 'payment_method',
  }

  for (const [camel, snake] of Object.entries(fieldMap)) {
    if (body[camel] !== undefined) {
      updateData[snake] = body[camel]
    }
  }

  const updated = await sessionQueries.updateSession(sessionId, updateData)

  return { success: true, session: updated }
})
