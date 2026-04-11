/**
 * @typedef {Object} Service
 * @property {string} id
 * @property {string} name
 * @property {string} type
 * @property {boolean} enabled
 * @property {number} [pricing]
 * @property {string} [color]
 * @property {string} [bookingFlowType]
 * @property {string} [hour]
 * @property {string} [endHour]
 * @property {number} [displayOrder]
 * @property {Object[]} [discounts]
 * @property {Object[]} [exclusions]
 * @property {Object[]} [customPrices]
 * @property {Object} [cancellation]
 */

/**
 * Services composable — service CRUD, exclusions, custom prices via `useState`.
 * Uses `$fetch` for API calls to /api/service/* endpoints.
 *
 * Validates: Requirements 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 9.9, 9.10, 28.1
 */
export function useServices() {
  const services = useState('services', () => [])
  const currentService = useState('current-service', () => null)
  const loading = useState('services-loading', () => false)

  /**
   * Fetch all services for the active company.
   * @returns {Promise<void>}
   */
  async function fetchServices() {
    loading.value = true
    try {
      const data = await $fetch('/api/service')
      services.value = data.services || []
    } catch (err) {
      services.value = []
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Fetch a single service with all sub-resources.
   * @param {string} serviceId
   * @returns {Promise<Object>}
   */
  async function fetchService(serviceId) {
    loading.value = true
    try {
      const data = await $fetch(`/api/service/${serviceId}`)
      currentService.value = data.service
      return data.service
    } catch (err) {
      currentService.value = null
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Create a new service.
   * @param {import('~/shared/service.js').CreateServicePayload} payload
   * @returns {Promise<Object>}
   */
  async function createService(payload) {
    const data = await $fetch('/api/service', {
      method: 'POST',
      body: payload,
    })
    // Refresh list
    await fetchServices()
    return data.service
  }

  /**
   * Update a service.
   * @param {string} serviceId
   * @param {Object} payload
   * @returns {Promise<Object>}
   */
  async function updateService(serviceId, payload) {
    const data = await $fetch(`/api/service/${serviceId}`, {
      method: 'PUT',
      body: payload,
    })
    currentService.value = data.service
    return data.service
  }

  /**
   * Soft-delete a service.
   * @param {string} serviceId
   * @returns {Promise<void>}
   */
  async function deleteService(serviceId) {
    await $fetch(`/api/service/${serviceId}`, { method: 'DELETE' })
    services.value = services.value.filter((s) => s.id !== serviceId)
  }

  /**
   * Update discounts for a service.
   * @param {string} serviceId
   * @param {Object[]} discounts
   * @returns {Promise<Object[]>}
   */
  async function updateDiscounts(serviceId, discounts) {
    const data = await $fetch(`/api/service/${serviceId}/discounts`, {
      method: 'PUT',
      body: { discounts },
    })
    return data.discounts
  }

  /**
   * Update exclusions for a service.
   * @param {string} serviceId
   * @param {Object[]} exclusions
   * @returns {Promise<Object[]>}
   */
  async function updateExclusions(serviceId, exclusions) {
    const data = await $fetch(`/api/service/${serviceId}/exclusions`, {
      method: 'PUT',
      body: { exclusions },
    })
    return data.exclusions
  }

  /**
   * Update custom prices for a service.
   * @param {string} serviceId
   * @param {Object[]} prices
   * @returns {Promise<Object[]>}
   */
  async function updateCustomPrices(serviceId, prices) {
    const data = await $fetch(`/api/service/${serviceId}/custom-prices`, {
      method: 'PUT',
      body: { prices },
    })
    return data.prices
  }

  /**
   * Reorder services (update display_order).
   * @param {Array<{id: string, displayOrder: number}>} items
   * @returns {Promise<void>}
   */
  async function reorderServices(items) {
    // Update local state optimistically
    const ordered = [...services.value]
    for (const item of items) {
      const svc = ordered.find((s) => s.id === item.id)
      if (svc) svc.display_order = item.displayOrder
    }
    ordered.sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
    services.value = ordered

    // Persist via individual updates (reorder endpoint not separate — use update)
    for (const item of items) {
      await $fetch(`/api/service/${item.id}`, {
        method: 'PUT',
        body: { displayOrder: item.displayOrder },
      })
    }
  }

  return {
    services,
    currentService,
    loading,
    fetchServices,
    fetchService,
    createService,
    updateService,
    deleteService,
    updateDiscounts,
    updateExclusions,
    updateCustomPrices,
    reorderServices,
  }
}
