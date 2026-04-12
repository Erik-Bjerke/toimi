/**
 * Client-side route guard for super admin pages.
 *
 * Rules:
 * - If a normal user is logged in → redirect to / (cannot access super admin)
 * - If not authenticated as super admin → redirect to /super-admin/login
 *
 * Uses useSuperAdminAuth for the separate super-admin session.
 * Checks for normal user sessions via cookie presence — does NOT call
 * /api/auth/me to avoid unnecessary 401 errors in the console.
 */
export default defineNuxtRouteMiddleware(async () => {
  const { isAuthenticated, initialized: authInitialized } = useAuth()
  const { authenticated: saAuthenticated, init: saInit, initialized: saInitialized } = useSuperAdminAuth()

  // If normal auth was already initialized and user is logged in, redirect away.
  // We do NOT call authInit() here — that would hit /api/auth/me and produce
  // a 401 error since the super admin uses a different cookie.
  if (authInitialized.value && isAuthenticated.value) {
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
