import { validateShadowLoginPayload } from '~~/shared/auth.js'
import { shadowLogin } from '~~/server/services/authService.js'

export default defineEventHandler(async (event) => {
  const auth = event.context.auth
  if (!auth?.user) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  // Only super_admin or admin can shadow login
  if (!auth.user.is_super_admin && auth.membership?.role !== 'admin') {
    throw createError({ statusCode: 403, message: 'Admin access required for shadow login' })
  }

  const body = await readBody(event)
  const errors = validateShadowLoginPayload(body)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const ipAddress = getRequestHeader(event, 'x-forwarded-for') || 'unknown'
  const userAgent = getRequestHeader(event, 'user-agent') || ''

  const result = await shadowLogin({
    adminId: auth.user.id,
    targetUserId: body.userId,
    ipAddress,
    userAgent,
  })

  // Set auth cookie for the shadow session
  setCookie(event, 'auth_token', result.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 30 * 24 * 60 * 60,
    path: '/',
  })

  return {
    success: true,
    token: result.token,
    user: result.user,
  }
})
