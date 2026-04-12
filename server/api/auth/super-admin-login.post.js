import { sql } from '~~/server/db/index.js'
import { createJwt } from '~~/server/services/authService.js'
import * as authQueries from '~~/server/db/queries/auth.js'

/**
 * Super admin login — password only (username is always "root").
 * Sets a separate httpOnly cookie (super_admin_token) so that
 * super-admin sessions are fully isolated from normal user sessions.
 */
export default defineEventHandler(async (event) => {
  const body = await readBody(event)

  if (!body?.password || typeof body.password !== 'string') {
    throw createError({ statusCode: 400, message: 'Password is required' })
  }

  // Find the root super admin user
  const [root] = await sql`
    SELECT id, name, phone, email, is_super_admin, password_hash
    FROM auth.users
    WHERE is_super_admin = TRUE AND name = 'root'
    LIMIT 1
  `

  if (!root) {
    throw createError({ statusCode: 401, message: 'Invalid credentials' })
  }

  // Verify password
  const valid = await authQueries.verifyPassword(root.id, body.password)
  if (!valid) {
    throw createError({ statusCode: 401, message: 'Invalid credentials' })
  }

  const ipAddress = getRequestHeader(event, 'x-forwarded-for') || 'unknown'
  const userAgent = getRequestHeader(event, 'user-agent') || ''

  // Create JWT and session
  const token = await createJwt({ user_id: root.id, is_super_admin: true })

  await authQueries.createSession({
    userId: root.id,
    token,
    ipAddress,
    userAgent,
    isShadow: false,
    expiryDays: 1, // short-lived for security
  })

  // Set a separate cookie for super admin
  setCookie(event, 'super_admin_token', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 24 * 60 * 60, // 1 day
    path: '/',
  })

  return { success: true }
})
