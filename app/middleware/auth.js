/**
 * Client-side route guard.
 * Redirects to /sign-in if the user is not authenticated.
 * Uses the useAuth composable to check session state.
 */
export default defineNuxtRouteMiddleware(async () => {
  const { isAuthenticated, init, initialized } = useAuth()

  // Ensure session is restored from cookie on first load
  if (!initialized.value) {
    await init()
  }

  if (!isAuthenticated.value) {
    return navigateTo('/sign-in')
  }
})
