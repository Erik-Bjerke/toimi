/**
 * @typedef {Object} Resource
 * @property {string} id
 * @property {string} name
 * @property {string} owner_id
 * @property {string} company_id
 * @property {string} [photo]
 * @property {Object} [data]
 * @property {string} [owner_signature]
 * @property {string} [owner_name]
 * @property {Object[]} [records]
 */

/**
 * Resources composable — generic resource CRUD, records, photos via `useState`.
 * Uses Instance_Config terminology for display labels.
 * Uses `$fetch` for API calls to /api/resource/* endpoints.
 *
 * Validates: Requirements 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8, 8.9, 8.10
 */
export function useResources() {
  const resources = useState('resources', () => [])
  const currentResource = useState('current-resource', () => null)
  const loading = useState('resources-loading', () => false)

  /**
   * Fetch all resources (admin sees all, client sees own).
   * @param {Object} [params]
   * @param {string} [params.ownerId] — filter by owner
   * @returns {Promise<void>}
   */
  async function fetchResources(params) {
    loading.value = true
    try {
      const data = await $fetch('/api/resource', { params })
      resources.value = data.resources || []
    } catch (err) {
      resources.value = []
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Fetch a single resource with records (enriched with expiry status).
   * @param {string} resourceId
   * @returns {Promise<Object>}
   */
  async function fetchResource(resourceId) {
    loading.value = true
    try {
      const data = await $fetch(`/api/resource/${resourceId}`)
      currentResource.value = data.resource
      return data.resource
    } catch (err) {
      currentResource.value = null
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Create a new resource.
   * @param {import('~/shared/resource.js').CreateResourcePayload} payload
   * @returns {Promise<Object>}
   */
  async function createResource(payload) {
    const data = await $fetch('/api/resource', {
      method: 'POST',
      body: payload,
    })
    await fetchResources()
    return data.resource
  }

  /**
   * Update a resource.
   * @param {string} resourceId
   * @param {import('~/shared/resource.js').UpdateResourcePayload} payload
   * @returns {Promise<Object>}
   */
  async function updateResource(resourceId, payload) {
    const data = await $fetch(`/api/resource/${resourceId}`, {
      method: 'PUT',
      body: payload,
    })
    currentResource.value = data.resource
    return data.resource
  }

  /**
   * Soft-delete a resource (admin only).
   * @param {string} resourceId
   * @returns {Promise<void>}
   */
  async function deleteResource(resourceId) {
    await $fetch(`/api/resource/${resourceId}`, { method: 'DELETE' })
    resources.value = resources.value.filter((r) => r.id !== resourceId)
  }

  /**
   * Fetch records for a resource (enriched with expiry status).
   * @param {string} resourceId
   * @returns {Promise<Object[]>}
   */
  async function fetchRecords(resourceId) {
    const data = await $fetch(`/api/resource/${resourceId}/records`)
    return data.records || []
  }

  /**
   * Upsert records for a resource.
   * @param {string} resourceId
   * @param {Object[]} records
   * @returns {Promise<Object[]>}
   */
  async function upsertRecords(resourceId, records) {
    const data = await $fetch(`/api/resource/${resourceId}/records`, {
      method: 'PUT',
      body: { records },
    })
    return data.records || []
  }

  /**
   * Set photo URL on a resource.
   * @param {string} resourceId
   * @param {string} photoUrl
   * @returns {Promise<Object>}
   */
  async function setPhoto(resourceId, photoUrl) {
    const data = await $fetch(`/api/resource/${resourceId}/photos`, {
      method: 'POST',
      body: { photoUrl },
    })
    if (currentResource.value?.id === resourceId) {
      currentResource.value = data.resource
    }
    return data.resource
  }

  /**
   * Remove photo from a resource.
   * @param {string} resourceId
   * @returns {Promise<Object>}
   */
  async function removePhoto(resourceId) {
    const data = await $fetch(`/api/resource/${resourceId}/photos`, {
      method: 'DELETE',
    })
    if (currentResource.value?.id === resourceId) {
      currentResource.value = data.resource
    }
    return data.resource
  }

  return {
    resources,
    currentResource,
    loading,
    fetchResources,
    fetchResource,
    createResource,
    updateResource,
    deleteResource,
    fetchRecords,
    upsertRecords,
    setPhoto,
    removePhoto,
  }
}
