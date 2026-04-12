import { sqlSession } from '~~/server/db/index.js'

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret'

/**
 * Check if the current super_admin_token cookie is valid.
 * Returns { authenticated: true } or 401.
 */
export default defineEventHandler(async (event) => {
  const token = getCookie(event, 'super_admin_token')

  if (!token) {
    throw createError({ statusCode: 401, message: 'Not authenticated' })
  }

  // Verify JWT
  const [result] = await sqlSession`
    SELECT * FROM verify(${token}, ${JWT_SECRET})
  `

  if (!result?.valid) {
    deleteCookie(event, 'super_admin_token', { path: '/' })
    throw createError({ statusCode: 401, message: 'Invalid token' })
  }

  // Check session exists and is not expired
  const [session] = await sqlSession`
    SELECT s.id, s.user_id, s.expires_at
    FROM auth.sessions s
    WHERE s.token = ${token}
      AND s.expires_at > NOW()
    LIMIT 1
  `

  if (!session) {
    deleteCookie(event, 'super_admin_token', { path: '/' })
    throw createError({ statusCode: 401, message: 'Session expired' })
  }

  // Verify the user is actually the root super admin
  const [user] = await sqlSession`
    SELECT id, name, is_super_admin
    FROM auth.users
    WHERE id = ${session.user_id}
      AND is_super_admin = TRUE
      AND name = 'root'
  `

  if (!user) {
    deleteCookie(event, 'super_admin_token', { path: '/' })
    throw createError({ statusCode: 401, message: 'Not a super admin' })
  }

  return { authenticated: true }
})
