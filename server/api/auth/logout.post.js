import { logout } from '~~/server/services/authService.js'

export default defineEventHandler(async (event) => {
  // Extract token from Authorization header or cookie
  const authHeader = getRequestHeader(event, 'authorization')
  const token = authHeader?.startsWith('Bearer ')
    ? authHeader.slice(7)
    : getCookie(event, 'auth_token')

  if (token) {
    await logout(token)
  }

  // Clear auth cookie
  deleteCookie(event, 'auth_token', { path: '/' })

  return { success: true, message: 'Logged out' }
})
