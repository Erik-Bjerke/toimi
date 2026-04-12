/**
 * Super admin auth composable — separate from normal user auth.
 * Manages login/logout/session state using the super_admin_token cookie.
 */
export function useSuperAdminAuth() {
  const authenticated = useState('sa-authenticated', () => false)
  const loading = useState('sa-loading', () => false)
  const initialized = useState('sa-initialized', () => false)

  /**
   * Check if the super admin session is valid by calling /api/auth/super-admin-me.
   */
  async function init() {
    if (initialized.value) return
    loading.value = true
    try {
      await $fetch('/api/auth/super-admin-me')
      authenticated.value = true
    } catch {
      authenticated.value = false
    } finally {
      loading.value = false
      initialized.value = true
    }
  }

  /**
   * Log in as super admin with password only.
   * @param {string} password
   */
  async function login(password) {
    loading.value = true
    try {
      await $fetch('/api/auth/super-admin-login', {
        method: 'POST',
        body: { password },
      })
      authenticated.value = true
    } finally {
      loading.value = false
    }
  }

  /**
   * Log out super admin session.
   */
  async function logout() {
    try {
      await $fetch('/api/auth/super-admin-logout', { method: 'POST' })
    } finally {
      authenticated.value = false
      initialized.value = false
      navigateTo('/super-admin/login')
    }
  }

  return {
    authenticated,
    loading,
    initialized,
    init,
    login,
    logout,
  }
}
