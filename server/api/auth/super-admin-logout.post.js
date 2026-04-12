import * as authQueries from '~~/server/db/queries/auth.js'

/**
 * Super admin logout — invalidates the super_admin_token session
 * and clears the cookie.
 */
export default defineEventHandler(async (event) => {
  const token = getCookie(event, 'super_admin_token')

  if (token) {
    await authQueries.deleteSessionByToken(token).catch(() => {})
  }

  deleteCookie(event, 'super_admin_token', { path: '/' })

  return { success: true }
})
