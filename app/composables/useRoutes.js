/**
 * @typedef {Object} RouteStop
 * @property {string} id
 * @property {string} route_id
 * @property {string} session_id
 * @property {number} stop_order
 * @property {Object} [location]
 * @property {string} [estimated_arrival]
 * @property {string} stop_type
 * @property {string} [notes]
 * @property {Object} [session]
 */

/**
 * @typedef {Object} Route
 * @property {string} id
 * @property {string} company_id
 * @property {string} [name]
 * @property {string} date
 * @property {string} [assigned_staff]
 * @property {RouteStop[]} stops
 */

/**
 * Routes composable — route CRUD, stop management via `useState`.
 * Uses `$fetch` for API calls to /api/route/* endpoints.
 *
 * Validates: Requirements 44.1, 44.2, 44.3, 44.4, 44.5
 */
export function useRoutes() {
  const routes = useState('routes', () => [])
  const currentRoute = useState('current-route', () => null)
  const loading = useState('routes-loading', () => false)

  /**
   * Fetch all routes for the active company with optional filters.
   * @param {{ date?: string, staffId?: string }} [filters]
   * @returns {Promise<void>}
   */
  async function fetchRoutes(filters = {}) {
    loading.value = true
    try {
      const params = {}
      if (filters.date) params.date = filters.date
      if (filters.staffId) params.staffId = filters.staffId
      const data = await $fetch('/api/route', { params })
      routes.value = data.routes || []
    } catch (err) {
      routes.value = []
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Fetch a single route with stops.
   * @param {string} routeId
   * @returns {Promise<Object>}
   */
  async function fetchRoute(routeId) {
    loading.value = true
    try {
      const data = await $fetch(`/api/route/${routeId}`)
      currentRoute.value = data.route
      return data.route
    } catch (err) {
      currentRoute.value = null
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Create a new route.
   * @param {{ name?: string, date: string, assignedStaff?: string }} payload
   * @returns {Promise<Object>}
   */
  async function createRoute(payload) {
    const data = await $fetch('/api/route', {
      method: 'POST',
      body: payload,
    })
    await fetchRoutes()
    return data.route
  }

  /**
   * Update a route.
   * @param {string} routeId
   * @param {{ name?: string, date?: string, assignedStaff?: string }} payload
   * @returns {Promise<Object>}
   */
  async function updateRoute(routeId, payload) {
    const data = await $fetch(`/api/route/${routeId}`, {
      method: 'PUT',
      body: payload,
    })
    currentRoute.value = data.route
    return data.route
  }

  /**
   * Delete a route.
   * @param {string} routeId
   * @returns {Promise<void>}
   */
  async function deleteRoute(routeId) {
    await $fetch(`/api/route/${routeId}`, { method: 'DELETE' })
    routes.value = routes.value.filter((r) => r.id !== routeId)
  }

  /**
   * Reorder stops within a route.
   * @param {string} routeId
   * @param {Array<{stopId: string, stopOrder: number}>} items
   * @returns {Promise<void>}
   */
  async function reorderStops(routeId, items) {
    await $fetch(`/api/route/${routeId}/stops`, {
      method: 'PUT',
      body: { items },
    })
    // Refresh current route to get updated stop order
    if (currentRoute.value?.id === routeId) {
      await fetchRoute(routeId)
    }
  }

  return {
    routes,
    currentRoute,
    loading,
    fetchRoutes,
    fetchRoute,
    createRoute,
    updateRoute,
    deleteRoute,
    reorderStops,
  }
}
