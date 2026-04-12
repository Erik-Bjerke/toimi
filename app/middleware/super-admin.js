/**
 * Client-side route guard for super admin pages.
 *
 * Rules:
 * - If a normal user is logged in → redirect to / (cannot access super admin)
 * - If not authenticated as super admin → redirect to /super-admin/login
 *
 * Uses useSuperAdminAuth for the separate super-admin session
 * and useAuth to detect normal user sessions.
 */
export default defineNuxtRouteMiddleware(async () => {
  const { isAuthenticated, init: authInit, initialized: authInitialized } = useAuth()
  const { authenticated: saAuthenticated, init: saInit, initialized: saInitialized } = useSuperAdminAuth()

  // Ensure normal auth state is initialized
  if (!authInitialized.value) {
    await authInit()
  }

  // Normal users cannot access super admin — redirect to home
  if (isAuthenticated.value) {
    return navigateTo('/')
  }

  // Ensure super admin auth state is initialized
  if (!saInitialized.value) {
    await saInit()
  }

  // Not authenticated as super admin — redirect to login
  if (!saAuthenticated.value) {
    return navigateTo('/super-admin/login')
  }
})
