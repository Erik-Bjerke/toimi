/**
 * Super admin composable — instance-level management operations.
 * Uses `useState` for shared reactive state and `$fetch` for API calls.
 *
 * Validates: Requirements 30.1, 30.2, 30.9
 */
export function useSuperAdmin() {
  const stats = useState('super-admin-stats', () => null)
  const loading = useState('super-admin-loading', () => false)

  /**
   * Fetch instance-wide statistics.
   * @returns {Promise<Object>}
   */
  async function fetchStats() {
    loading.value = true
    try {
      const data = await $fetch('/api/super-admin/stats')
      stats.value = data.stats
      return data.stats
    } finally {
      loading.value = false
    }
  }

  /**
   * List all companies with pagination and search.
   * @param {Object} [opts]
   * @param {number} [opts.limit]
   * @param {number} [opts.offset]
   * @param {string} [opts.search]
   * @returns {Promise<{ rows: Object[], total: number }>}
   */
  async function fetchCompanies(opts) {
    return await $fetch('/api/super-admin/companies', { params: opts })
  }

  /**
   * Get detailed company info.
   * @param {string} id
   * @returns {Promise<Object>}
   */
  async function fetchCompany(id) {
    return await $fetch(`/api/super-admin/companies/${id}`)
  }

  /**
   * Update a company.
   * @param {string} id
   * @param {Object} data
   * @returns {Promise<Object>}
   */
  async function updateCompany(id, data) {
    return await $fetch(`/api/super-admin/companies/${id}`, {
      method: 'PUT',
      body: data,
    })
  }

  /**
   * List all users with pagination and search.
   * @param {Object} [opts]
   * @param {number} [opts.limit]
   * @param {number} [opts.offset]
   * @param {string} [opts.search]
   * @returns {Promise<{ rows: Object[], total: number }>}
   */
  async function fetchUsers(opts) {
    return await $fetch('/api/super-admin/users', { params: opts })
  }

  /**
   * Get user details with memberships.
   * @param {string} id
   * @returns {Promise<Object>}
   */
  async function fetchUser(id) {
    return await $fetch(`/api/super-admin/users/${id}`)
  }

  /**
   * Update a user.
   * @param {string} id
   * @param {Object} data
   * @returns {Promise<Object>}
   */
  async function updateUser(id, data) {
    return await $fetch(`/api/super-admin/users/${id}`, {
      method: 'PUT',
      body: data,
    })
  }

  /**
   * List all subscriptions with pagination and optional status filter.
   * @param {Object} [opts]
   * @param {number} [opts.limit]
   * @param {number} [opts.offset]
   * @param {string} [opts.status]
   * @returns {Promise<{ rows: Object[], total: number }>}
   */
  async function fetchSubscriptions(opts) {
    return await $fetch('/api/super-admin/subscriptions', { params: opts })
  }

  /**
   * Update a subscription.
   * @param {string} id
   * @param {Object} data
   * @returns {Promise<Object>}
   */
  async function updateSubscription(id, data) {
    return await $fetch(`/api/super-admin/subscriptions/${id}`, {
      method: 'PUT',
      body: data,
    })
  }

  /**
   * Fetch instance configuration.
   * @returns {Promise<Object>}
   */
  async function fetchConfig() {
    return await $fetch('/api/super-admin/config')
  }

  /**
   * Update instance configuration.
   * @param {Object} data
   * @returns {Promise<Object>}
   */
  async function updateConfig(data) {
    return await $fetch('/api/super-admin/config', {
      method: 'PUT',
      body: data,
    })
  }

  /**
   * Run a maintenance operation.
   * @param {string} operation
   * @returns {Promise<Object>}
   */
  async function runMaintenance(operation) {
    return await $fetch('/api/super-admin/maintenance', {
      method: 'POST',
      body: { operation },
    })
  }

  /**
   * Fetch audit log entries with optional filters.
   * @param {Object} [filters]
   * @param {string} [filters.action]
   * @param {string} [filters.actorId]
   * @param {string} [filters.targetType]
   * @param {number} [filters.limit]
   * @param {number} [filters.offset]
   * @returns {Promise<Object>}
   */
  async function fetchAuditLog(filters) {
    return await $fetch('/api/super-admin/audit', { params: filters })
  }

  /**
   * Fetch all registered payment gateways with config schemas and current values.
   * @returns {Promise<{ gateways: Object[] }>}
   */
  async function fetchGateways() {
    return await $fetch('/api/super-admin/gateways')
  }

  /**
   * Update a payment gateway's configuration.
   * @param {string} name - Gateway name (e.g., 'stripe', 'mollie')
   * @param {{ config?: Object, enabled?: boolean, isDefault?: boolean }} data
   * @returns {Promise<Object>}
   */
  async function updateGatewayConfig(name, data) {
    return await $fetch(`/api/super-admin/gateways/${name}`, {
      method: 'PUT',
      body: data,
    })
  }

  /**
   * Fetch all instance settings schemas with current values.
   * @returns {Promise<{ settings: Object[] }>}
   */
  async function fetchSettings() {
    return await $fetch('/api/super-admin/settings')
  }

  /**
   * Update instance settings for a group.
   * @param {string} key - Settings group (e.g., 'email')
   * @param {Object} config
   * @returns {Promise<Object>}
   */
  async function updateSettings(key, config) {
    return await $fetch(`/api/super-admin/settings/${key}`, {
      method: 'PUT',
      body: { config },
    })
  }

  /**
   * Send a test email to verify SMTP settings.
   * @param {string} to - Recipient email
   * @returns {Promise<Object>}
   */
  async function sendTestEmail(to) {
    return await $fetch('/api/super-admin/settings/test-email', {
      method: 'POST',
      body: { to },
    })
  }

  return {
    stats,
    loading,
    fetchStats,
    fetchCompanies,
    fetchCompany,
    updateCompany,
    fetchUsers,
    fetchUser,
    updateUser,
    fetchSubscriptions,
    updateSubscription,
    fetchConfig,
    updateConfig,
    runMaintenance,
    fetchAuditLog,
    fetchGateways,
    updateGatewayConfig,
    fetchSettings,
    updateSettings,
    sendTestEmail,
  }
}
