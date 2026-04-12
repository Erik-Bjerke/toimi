import { sqlSession } from '../db/index.js'
import { AuthError } from '../utils/errors.js'

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret'

/**
 * Extract JWT token from Authorization header or cookie.
 * @param {import('h3').H3Event} event
 * @returns {string|null}
 */
function extractToken(event) {
  const authHeader = getRequestHeader(event, 'authorization')
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7)
  }
  return getCookie(event, 'auth_token') || null
}

/**
 * Server middleware that verifies JWT, checks session, and sets tenant context.
 * Public routes (auth endpoints) should skip this middleware.
 */
export default defineEventHandler(async (event) => {
  const path = getRequestURL(event).pathname

  // Skip auth for public routes and super-admin auth endpoints
  if (path.startsWith('/api/auth/login') ||
      path.startsWith('/api/auth/otp') ||
      path.startsWith('/api/auth/signup') ||
      path.startsWith('/api/auth/super-admin-login') ||
      path.startsWith('/api/auth/super-admin-me') ||
      path.startsWith('/api/auth/super-admin-logout') ||
      path.startsWith('/api/gateway/webhook') ||
      !path.startsWith('/api/')) {
    return
  }

  // Super-admin API routes use the super_admin_token cookie instead
  if (path.startsWith('/api/super-admin')) {
    const saToken = getCookie(event, 'super_admin_token')
    if (!saToken) {
      throw createError({ statusCode: 401, message: 'Super admin authentication required' })
    }

    const [saResult] = await sqlSession`SELECT * FROM verify(${saToken}, ${JWT_SECRET})`
    if (!saResult?.valid) {
      throw createError({ statusCode: 401, message: 'Invalid super admin token' })
    }

    const [saSession] = await sqlSession`
      SELECT s.id, s.user_id, s.expires_at
      FROM auth.sessions s
      WHERE s.token = ${saToken} AND s.expires_at > NOW()
      LIMIT 1
    `
    if (!saSession) {
      throw createError({ statusCode: 401, message: 'Super admin session expired' })
    }

    const [saUser] = await sqlSession`
      SELECT id, name, phone, email, photo, is_super_admin
      FROM auth.users
      WHERE id = ${saSession.user_id} AND is_super_admin = TRUE AND name = 'root'
    `
    if (!saUser) {
      throw createError({ statusCode: 403, message: 'Super admin access required' })
    }

    event.context.auth = {
      user: saUser,
      membership: null,
      session: { id: saSession.id, isShadow: false, shadowAdminId: null },
    }
    return
  }

  const token = extractToken(event)
  if (!token) {
    throw createError({ statusCode: 401, message: 'Authentication required' })
  }

  // Verify JWT using pgjwt verify()
  const [result] = await sqlSession`
    SELECT * FROM verify(${token}, ${JWT_SECRET})
  `

  if (!result || !result.valid) {
    throw createError({ statusCode: 401, message: 'Invalid token' })
  }

  const payload = typeof result.payload === 'string'
    ? JSON.parse(result.payload)
    : result.payload

  // Check session exists and is not expired
  const [session] = await sqlSession`
    SELECT s.id, s.user_id, s.is_shadow, s.shadow_admin_id, s.expires_at
    FROM auth.sessions s
    WHERE s.token = ${token}
      AND s.expires_at > NOW()
    LIMIT 1
  `

  if (!session) {
    throw createError({ statusCode: 401, message: 'Session expired or invalid' })
  }

  // Fetch user and active membership
  const [user] = await sqlSession`
    SELECT id, name, phone, email, photo, is_super_admin
    FROM auth.users
    WHERE id = ${session.user_id}
  `

  if (!user) {
    throw createError({ statusCode: 401, message: 'User not found' })
  }

  // Fetch membership for the company context (from payload or header)
  const companyId = payload.company_id || getRequestHeader(event, 'x-company-id')
  let membership = null

  if (companyId) {
    const [m] = await sqlSession`
      SELECT id, user_id, company_id, role, permissions, enabled
      FROM auth.company_memberships
      WHERE user_id = ${user.id}
        AND company_id = ${companyId}
        AND deleted = FALSE
      LIMIT 1
    `
    membership = m || null
  }

  // Set auth context on the event
  event.context.auth = {
    user,
    membership,
    session: {
      id: session.id,
      isShadow: session.is_shadow,
      shadowAdminId: session.shadow_admin_id,
    },
  }

  // Set tenant_id for RLS if we have a company context
  if (membership?.company_id) {
    await sqlSession`SELECT set_config('app.tenant_id', ${membership.company_id}, TRUE)`
  }

  // Throttle lastSeen update to once per hour
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000)
  if (!session.last_seen || new Date(session.last_seen) < hourAgo) {
    sqlSession`
      UPDATE auth.sessions SET last_seen = NOW() WHERE id = ${session.id}
    `.catch(() => {})
  }
})
