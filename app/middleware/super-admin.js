/**
 * Client-side route guard for super admin pages.
 * Redirects to / if the user does not have the super_admin role.
 * Uses useAuth to ensure session is initialized and usePermissions for role check.
 *
 * Validates: Requirement 30.1
 */
export default defineNuxtRouteMiddleware(async () => {
  const { isAuthenticated, init, initialized } = useAuth()
  const { isSuperAdmin } = usePermissions()

  if (!initialized.value) {
    await init()
  }

  if (!isAuthenticated.value) {
    return navigateTo('/sign-in')
  }

  if (!isSuperAdmin.value) {
    return navigateTo('/')
  }
})
