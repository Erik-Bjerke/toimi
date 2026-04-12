/**
 * Client-side route guard.
 * Redirects to /sign-in if the user is not authenticated.
 * After authentication, ensures an active company membership is selected.
 * If the user has one membership it is auto-selected; if multiple,
 * they are redirected to /welcome to choose.
 */
export default defineNuxtRouteMiddleware(async (to) => {
  const { isAuthenticated, init, initialized, memberships } = useAuth()
  const { activeMembership, setActiveMembership } = usePermissions()

  // Ensure session is restored from cookie on first load
  if (!initialized.value) {
    await init()
  }

  if (!isAuthenticated.value) {
    return navigateTo('/sign-in')
  }

  // Skip membership check for the welcome page itself (it handles selection)
  if (to.path === '/welcome') {
    return
  }

  // Auto-select membership if not yet active
  if (!activeMembership.value && memberships.value.length === 1) {
    setActiveMembership(memberships.value[0])
  }

  // If still no active membership and user has multiple, send to welcome to pick
  if (!activeMembership.value && memberships.value.length > 1) {
    return navigateTo('/welcome')
  }
})
