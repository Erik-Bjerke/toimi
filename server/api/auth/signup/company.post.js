import { validateSignupCompanyPayload } from '~~/shared/auth.js'
import { signupCompany } from '~~/server/services/authService.js'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const errors = validateSignupCompanyPayload(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const result = await signupCompany({
    phone: body.phone,
    code: body.code,
    name: body.name,
    email: body.email,
    password: body.password,
    companyName: body.companyName,
    address: body.address,
    city: body.city,
    postcode: body.postcode,
    businessType: body.businessType,
  })

  return {
    success: true,
    user: result.user,
    company: result.company,
    membership: result.membership,
  }
})
