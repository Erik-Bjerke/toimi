import { validateSignupPaymentPayload } from '~~/shared/auth.js'
import { signupPaymentSetup } from '~~/server/services/authService.js'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const errors = validateSignupPaymentPayload(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const result = await signupPaymentSetup(body.companyId)

  return {
    success: true,
    clientSecret: result.clientSecret,
    setupIntentId: result.setupIntentId,
  }
})
