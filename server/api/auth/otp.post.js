import { validateOtpRequest } from '~~/shared/auth.js'
import { requestOtp } from '~~/server/services/authService.js'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const errors = validateOtpRequest(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const { code } = await requestOtp(body.phone)

  return {
    success: true,
    message: 'You will receive your OTP soon.',
    // Only expose code in dev mode
    ...(process.env.SEND_OTP_IN_RESPONSE === 'true' ? { code } : {}),
  }
})
