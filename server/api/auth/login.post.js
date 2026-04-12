import { validateLoginPayload } from '~~/shared/auth.js'
import { login } from '~~/server/services/authService.js'

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const errors = validateLoginPayload(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const ipAddress = getRequestHeader(event, 'x-forwarded-for') || 'unknown'
  const userAgent = getRequestHeader(event, 'user-agent') || ''

  const result = await login({
    phone: body.phone,
    code: body.code,
    password: body.password,
    ipAddress,
    userAgent,
  })

  // Set auth cookie
  setCookie(event, 'auth_token', result.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 30 * 24 * 60 * 60, // 30 days
    path: '/',
  })

  return {
    success: true,
    token: result.token,
    user: result.user,
  }
})
