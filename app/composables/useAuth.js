/**
 * @typedef {Object} AuthUser
 * @property {string} id
 * @property {string} name
 * @property {string} phone
 * @property {string} [email]
 * @property {string} [photo]
 */

/**
 * Auth composable — login, logout, OTP request/verify, password set/change, session state.
 * Uses `useState` for shared reactive state and `$fetch` for API calls.
 * On app load, calls /api/auth/me to restore session from httpOnly cookie.
 */
export function useAuth() {
  const user = useState('auth-user', () => null)
  const memberships = useState('auth-memberships', () => [])
  const loading = useState('auth-loading', () => false)
  const initialized = useState('auth-initialized', () => false)

  /**
   * Restore session from httpOnly auth cookie by calling /api/auth/me.
   * Called on app load to check if user is already authenticated.
   */
  async function init() {
    if (initialized.value) return
    loading.value = true
    try {
      const data = await $fetch('/api/auth/me')
      user.value = data.user
      memberships.value = data.memberships || []
    } catch {
      user.value = null
      memberships.value = []
    } finally {
      loading.value = false
      initialized.value = true
    }
  }

  /**
   * Request an OTP for the given phone number.
   * @param {string} phone
   * @returns {Promise<{ success: boolean, message: string, code?: string }>}
   */
  async function requestOtp(phone) {
    return await $fetch('/api/auth/otp', {
      method: 'POST',
      body: { phone },
    })
  }

  /**
   * Log in with OTP code or password.
   * @param {{ phone: string, code?: string, password?: string }} credentials
   * @returns {Promise<void>}
   */
  async function login(credentials) {
    loading.value = true
    try {
      const data = await $fetch('/api/auth/login', {
        method: 'POST',
        body: credentials,
      })
      user.value = data.user
      // Refresh memberships after login
      await fetchMe()
    } finally {
      loading.value = false
    }
  }

  /**
   * Log out — invalidate session and clear state.
   * @returns {Promise<void>}
   */
  async function logout() {
    try {
      await $fetch('/api/auth/logout', { method: 'POST' })
    } finally {
      user.value = null
      memberships.value = []
      initialized.value = false
      navigateTo('/sign-in')
    }
  }

  /**
   * Set or change password.
   * @param {{ currentPassword?: string, newPassword: string }} payload
   * @returns {Promise<{ success: boolean }>}
   */
  async function setPassword(payload) {
    return await $fetch('/api/auth/password', {
      method: 'POST',
      body: payload,
    })
  }

  /**
   * Fetch current user and memberships from /api/auth/me.
   * @returns {Promise<void>}
   */
  async function fetchMe() {
    try {
      const data = await $fetch('/api/auth/me')
      user.value = data.user
      memberships.value = data.memberships || []
    } catch {
      user.value = null
      memberships.value = []
    }
  }

  /** @returns {boolean} */
  const isAuthenticated = computed(() => !!user.value)

  return {
    user,
    memberships,
    loading,
    initialized,
    isAuthenticated,
    init,
    requestOtp,
    login,
    logout,
    setPassword,
    fetchMe,
  }
}
