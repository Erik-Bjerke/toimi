/**
 * Client-side route middleware — consent check.
 * Redirects users to the appropriate terms acceptance page if they
 * haven't consented for their role in the active company.
 *
 * - Client role without client_terms → /agree-terms
 * - Staff role without staff_terms → /agree-staff-terms
 * - Skips for super_admin and admin roles
 * - Skips for consent pages themselves and sign-in page
 *
 * Validates: Requirements 24.1, 24.2
 */
export default defineNuxtRouteMiddleware((to) => {
  // Skip for pages that don't need consent checks
  const skipPaths = ['/sign-in', '/agree-terms', '/agree-staff-terms', '/sign-up']
  if (skipPaths.includes(to.path)) {
    return
  }

  const { isAuthenticated } = useAuth()
  if (!isAuthenticated.value) {
    return
  }

  const { activeMembership, isAdmin, isSuperAdmin } = usePermissions()

  // No active membership yet — let the welcome page handle it
  if (!activeMembership.value) {
    return
  }

  // Admins and super admins skip consent
  if (isSuperAdmin.value || isAdmin.value) {
    return
  }

  const consents = activeMembership.value.consents || {}
  const role = activeMembership.value.role

  // Client or guest role: check client_terms
  if ((role === 'client' || role === 'guest') && !consents.client_terms) {
    return navigateTo('/agree-terms')
  }

  // Staff role: check staff_terms
  if (role === 'staff' && !consents.staff_terms) {
    return navigateTo('/agree-staff-terms')
  }
})
