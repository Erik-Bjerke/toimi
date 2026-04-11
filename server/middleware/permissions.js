import { ForbiddenError } from '../utils/errors.js'

/**
 * Returns middleware that checks the user has one of the specified roles.
 * @param {...string} roles
 * @returns {import('h3').EventHandler}
 */
export function requireRole(...roles) {
  return defineEventHandler((event) => {
    const auth = event.context.auth
    if (!auth?.user) {
      throw createError({ statusCode: 401, message: 'Authentication required' })
    }

    // super_admin bypasses all role checks
    if (auth.user.is_super_admin) return

    if (!auth.membership) {
      throw createError({ statusCode: 403, message: 'No active company membership' })
    }

    if (!roles.includes(auth.membership.role)) {
      throw createError({
        statusCode: 403,
        message: `Required role: ${roles.join(' or ')}`,
      })
    }
  })
}

/**
 * Returns middleware that checks the user has a specific permission.
 * Admin role bypasses permission checks within their company.
 * Super admin bypasses all permission checks.
 * @param {string} permission
 * @returns {import('h3').EventHandler}
 */
export function requirePermission(permission) {
  return defineEventHandler((event) => {
    const auth = event.context.auth
    if (!auth?.user) {
      throw createError({ statusCode: 401, message: 'Authentication required' })
    }

    // super_admin bypasses all permission checks
    if (auth.user.is_super_admin) return

    if (!auth.membership) {
      throw createError({ statusCode: 403, message: 'No active company membership' })
    }

    // admin bypasses permission checks within their company
    if (auth.membership.role === 'admin') return

    const userPermissions = auth.membership.permissions || []
    if (!userPermissions.includes(permission)) {
      throw createError({
        statusCode: 403,
        message: `Missing permission: ${permission}`,
      })
    }
  })
}
