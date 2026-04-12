/**
 * Client-side route middleware — subscription enforcement.
 * Redirects to /settings/subscription if the company subscription
 * is not active, trialing, or past_due.
 *
 * Skips for:
 * - Unauthenticated users (auth middleware handles that)
 * - Super admins (they don't need subscriptions)
 * - Routes that should remain accessible without a subscription
 *
 * Validates: Requirements 16.4
 */
export default defineNuxtRouteMiddleware(async (to) => {
  // Skip for the subscription page itself and auth-related pages
  const skipPaths = ['/settings/subscription', '/sign-in', '/sign-up', '/agree-terms', '/agree-staff-terms']
  if (skipPaths.includes(to.path)) {
    return
  }

  const { isAuthenticated } = useAuth()
  if (!isAuthenticated.value) {
    return
  }

  const { activeMembership, isSuperAdmin } = usePermissions()

  // No active membership yet — skip, other middleware handles this
  if (!activeMembership.value) {
    return
  }

  // Super admins don't need subscriptions
  if (isSuperAdmin.value) {
    return
  }

  const { subscription, fetchSubscription, isActive } = useSubscription()

  // Fetch subscription if not already loaded
  if (subscription.value === null) {
    try {
      await fetchSubscription()
    } catch {
      // If fetch fails (e.g. non-admin), redirect to subscription page
      return navigateTo('/settings/subscription')
    }
  }

  // Block access if subscription is not active
  if (!isActive.value) {
    return navigateTo('/settings/subscription')
  }
})
