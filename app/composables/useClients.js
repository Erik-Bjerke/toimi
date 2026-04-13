/**
 * @typedef {Object} Client
 * @property {string} id
 * @property {string} user_id
 * @property {string} user_name
 * @property {string} user_phone
 * @property {string} [user_email]
 * @property {string} [user_photo]
 * @property {string} [address]
 * @property {string} [city]
 * @property {string} [postcode]
 * @property {boolean} can_book
 * @property {string} [default_staff_id]
 * @property {string} [color]
 * @property {string} [group_id]
 * @property {boolean} enabled
 */

/**
 * Clients composable — client CRUD, search, groups via `useState`.
 * Uses `$fetch` for API calls to /api/user/* endpoints.
 *
 * Validates: Requirements 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.11, 6.12, 22.1, 22.2, 22.5
 */
export function useClients() {
  const clients = useState('clients', () => [])
  const currentClient = useState('current-client', () => null)
  const clientsTotal = useState('clients-total', () => 0)
  const loading = useState('clients-loading', () => false)
  const searchResults = useState('clients-search-results', () => [])
  const groups = useState('clients-groups', () => [])

  /**
   * Fetch clients with pagination, optional group filter and search.
   * @param {Object} [params]
   * @param {number} [params.limit]
   * @param {number} [params.offset]
   * @param {string} [params.groupId]
   * @param {string} [params.search]
   * @returns {Promise<void>}
   */
  async function fetchClients(params = {}) {
    loading.value = true
    try {
      const data = await $fetch('/api/user', { params })
      clients.value = data.clients || []
      clientsTotal.value = data.total || 0
    } catch (err) {
      clients.value = []
      clientsTotal.value = 0
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Fetch a single client by membership ID.
   * @param {string} clientId
   * @returns {Promise<Object>}
   */
  async function fetchClient(clientId) {
    loading.value = true
    try {
      const data = await $fetch(`/api/user/${clientId}`)
      currentClient.value = data.client
      return data.client
    } catch (err) {
      currentClient.value = null
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Create a new client.
   * @param {Object} payload
   * @returns {Promise<Object>}
   */
  async function createClient(payload) {
    const data = await $fetch('/api/user', {
      method: 'POST',
      body: payload,
    })
    await fetchClients()
    return data.client
  }

  /**
   * Update a client.
   * @param {string} clientId
   * @param {Object} payload
   * @returns {Promise<Object>}
   */
  async function updateClient(clientId, payload) {
    const data = await $fetch(`/api/user/${clientId}`, {
      method: 'PUT',
      body: payload,
    })
    currentClient.value = data.client
    return data.client
  }

  /**
   * Soft-delete a client.
   * @param {string} clientId
   * @returns {Promise<void>}
   */
  async function deleteClient(clientId) {
    await $fetch(`/api/user/${clientId}`, { method: 'DELETE' })
    clients.value = clients.value.filter((c) => c.user_id !== clientId && c.id !== clientId && c.membership_id !== clientId)
  }

  /**
   * Bulk create clients.
   * @param {Object[]} users
   * @returns {Promise<{ created: Object[], errors: Object[], totalCreated: number, totalErrors: number }>}
   */
  async function bulkCreateClients(users) {
    const data = await $fetch('/api/user/bulk', {
      method: 'POST',
      body: { users },
    })
    return data
  }

  /**
   * Search clients with multi-field fuzzy matching.
   * @param {string} query
   * @param {Object} [opts]
   * @param {number} [opts.limit]
   * @returns {Promise<Object[]>}
   */
  async function searchClients(query, opts = {}) {
    if (!query || query.trim().length === 0) {
      searchResults.value = []
      return []
    }
    const data = await $fetch('/api/user/search', {
      params: { q: query, limit: opts.limit },
    })
    searchResults.value = data.clients || []
    return data.clients || []
  }

  /**
   * Fetch client groups for the active company.
   * @returns {Promise<void>}
   */
  async function fetchGroups() {
    try {
      const data = await $fetch('/api/groups/clients')
      groups.value = data.groups || []
    } catch {
      groups.value = []
    }
  }

  /**
   * Create a client group.
   * @param {Object} payload
   * @param {string} payload.name
   * @param {string} [payload.color]
   * @returns {Promise<Object>}
   */
  async function createGroup(payload) {
    const data = await $fetch('/api/groups/clients', {
      method: 'POST',
      body: payload,
    })
    await fetchGroups()
    return data.group
  }

  /**
   * Update a client group.
   * @param {string} groupId
   * @param {Object} payload
   * @returns {Promise<Object>}
   */
  async function updateGroup(groupId, payload) {
    const data = await $fetch(`/api/groups/clients/${groupId}`, {
      method: 'PUT',
      body: payload,
    })
    await fetchGroups()
    return data.group
  }

  /**
   * Delete a client group.
   * @param {string} groupId
   * @returns {Promise<void>}
   */
  async function deleteGroup(groupId) {
    await $fetch(`/api/groups/clients/${groupId}`, { method: 'DELETE' })
    groups.value = groups.value.filter((g) => g.id !== groupId)
  }

  /**
   * Assign a client to a group.
   * @param {string} clientId
   * @param {string|null} groupId
   * @returns {Promise<Object>}
   */
  async function assignClientToGroup(clientId, groupId) {
    return updateClient(clientId, { groupId })
  }

  return {
    clients,
    currentClient,
    clientsTotal,
    loading,
    searchResults,
    groups,
    fetchClients,
    fetchClient,
    createClient,
    updateClient,
    deleteClient,
    bulkCreateClients,
    searchClients,
    fetchGroups,
    createGroup,
    updateGroup,
    deleteGroup,
    assignClientToGroup,
  }
}
