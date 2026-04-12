/**
 * @typedef {Object} Mandate
 * @property {string} id
 * @property {string} company_id
 * @property {string} user_id
 * @property {string} service_id
 * @property {string[]} resource_ids
 * @property {'weekly'|'monthly_by_day'|'monthly_by_weekday'|'end_of_month'} schedule_type
 * @property {Object} schedule_config
 * @property {string[]} skip_dates
 * @property {string} start_date
 * @property {string} [end_date]
 * @property {string} [payment_method]
 * @property {'advance'|'arrears'} payment_timing
 * @property {'weekly'|'monthly'} payment_interval
 * @property {number} lead_time_months
 * @property {boolean} enabled
 * @property {string} [user_name]
 * @property {string} [service_name]
 */

/**
 * Recurring bookings composable — mandate CRUD via `useState`.
 * Uses `$fetch` for API calls to /api/recurring/* endpoints.
 *
 * Validates: Requirements 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.7, 12.8
 */
export function useRecurring() {
  const mandates = useState('recurring-mandates', () => [])
  const currentMandate = useState('recurring-current-mandate', () => null)
  const loading = useState('recurring-loading', () => false)

  /**
   * Fetch mandates with optional filters.
   * @param {Object} [filters]
   * @param {string} [filters.userId]
   * @param {boolean} [filters.enabled]
   * @returns {Promise<void>}
   */
  async function fetchMandates(filters = {}) {
    loading.value = true
    try {
      const params = {}
      if (filters.userId) params.userId = filters.userId
      if (filters.enabled !== undefined) params.enabled = String(filters.enabled)

      const data = await $fetch('/api/recurring', { params })
      mandates.value = data.mandates || []
    } catch (err) {
      mandates.value = []
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Fetch a single mandate by ID.
   * @param {string} id
   * @returns {Promise<Object>}
   */
  async function fetchMandate(id) {
    loading.value = true
    try {
      const data = await $fetch(`/api/recurring/${id}`)
      currentMandate.value = data.mandate
      return data.mandate
    } catch (err) {
      currentMandate.value = null
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Create a new mandate.
   * @param {Object} payload
   * @returns {Promise<Object>}
   */
  async function createMandate(payload) {
    loading.value = true
    try {
      const data = await $fetch('/api/recurring', {
        method: 'POST',
        body: payload,
      })
      currentMandate.value = data.mandate
      return data.mandate
    } finally {
      loading.value = false
    }
  }

  /**
   * Update an existing mandate.
   * @param {string} id
   * @param {Object} payload
   * @param {boolean} [reschedule=false]
   * @returns {Promise<Object>}
   */
  async function updateMandate(id, payload, reschedule = false) {
    loading.value = true
    try {
      const data = await $fetch(`/api/recurring/${id}`, {
        method: 'PUT',
        body: { ...payload, reschedule },
      })
      currentMandate.value = data.mandate
      return data.mandate
    } finally {
      loading.value = false
    }
  }

  /**
   * Stop (disable) a mandate.
   * @param {string} id
   * @returns {Promise<Object>}
   */
  async function stopMandate(id) {
    loading.value = true
    try {
      const data = await $fetch(`/api/recurring/${id}/stop`, {
        method: 'POST',
      })
      currentMandate.value = data.mandate
      // Update in list
      const idx = mandates.value.findIndex((m) => m.id === id)
      if (idx !== -1) {
        mandates.value[idx] = data.mandate
      }
      return data.mandate
    } finally {
      loading.value = false
    }
  }

  return {
    mandates,
    currentMandate,
    loading,
    fetchMandates,
    fetchMandate,
    createMandate,
    updateMandate,
    stopMandate,
  }
}
