import { validateCreateBooking } from '~~/shared/booking.js'
import { createBooking } from '~~/server/services/bookingService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }
  if (!auth.membership?.company_id) {
    throw createError({ statusCode: 400, message: 'No active company context' })
  }

  const body = await readBody(event)
  const errors = validateCreateBooking(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const result = await createBooking({
    userId: auth.user.id,
    companyId: auth.membership.company_id,
    serviceId: body.serviceId,
    dates: body.dates,
    resourceIds: body.resourceIds,
    startTime: body.startTime,
    endTime: body.endTime,
    comment: body.comment,
    paymentMethod: body.paymentMethod,
    addedManually: body.addedManually ?? false,
    bookedBy: body.addedManually ? auth.user.id : null,
    pickupAddress: body.pickupAddress,
    dropoffAddress: body.dropoffAddress,
  })

  return { success: true, data: result }
})
