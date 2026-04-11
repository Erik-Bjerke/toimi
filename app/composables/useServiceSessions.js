/**
 * @typedef {Object} ServiceSession
 * @property {string} id
 * @property {string} booking_id
 * @property {string} user_id
 * @property {string} company_id
 * @property {string} service_id
 * @property {string} service_name
 * @property {number} [price]
 * @property {string} status
 * @property {string} [start_time]
 * @property {string} [end_time]
 * @property {string} [assigned_staff]
 * @property {string} [comment]
 * @property {Object} [pickup_address]
 * @property {Object} [dropoff_address]
 * @property {Object[]} [resources]
 * @property {string} created_at
 * @property {string} updated_at
 */

/**
 * Service sessions composable — session management, status transitions via `useState`.
 * Uses `$fetch` for API calls to /api/session/* endpoints.
 *
 * Validates: Requirements 10.1, 11.1, 11.2, 11.3, 11.4, 11.5, 11.20
 */
export function useServiceSessions() {
  const sessions = useState('sessions', () => [])
  const currentSession = useState('current-session', () => null)
  const loading = useState('sessions-loading', () => false)

  /**
   * Fetch sessions with optional filters.
   * @param {{ startDate?: string, endDate?: string, status?: string, serviceId?: string, staffId?: string, userId?: string }} [filters]
   * @returns {Promise<void>}
   */
  async function fetchSessions(filters = {}) {
    loading.value = true
    try {
      const params = {}
      if (filters.startDate) params.startDate = filters.startDate
      if (filters.endDate) params.endDate = filters.endDate
      if (filters.status) params.status = filters.status
      if (filters.serviceId) params.serviceId = filters.serviceId
      if (filters.staffId) params.staffId = filters.staffId
      if (filters.userId) params.userId = filters.userId
      const data = await $fetch('/api/session', { params })
      sessions.value = data.sessions || []
    } catch (err) {
      sessions.value = []
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Fetch a single session by ID.
   * @param {string} sessionId
   * @returns {Promise<Object>}
   */
  async function fetchSession(sessionId) {
    loading.value = true
    try {
      const data = await $fetch(`/api/session/${sessionId}`)
      currentSession.value = data.session
      return data.session
    } catch (err) {
      currentSession.value = null
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Update a session.
   * @param {string} sessionId
   * @param {{ startTime?: string, endTime?: string, assignedStaff?: string, comment?: string, displayOrder?: number, pickupAddress?: Object, dropoffAddress?: Object, doNotInvoice?: boolean, paymentMethod?: string }} payload
   * @returns {Promise<Object>}
   */
  async function updateSession(sessionId, payload) {
    const data = await $fetch(`/api/session/${sessionId}`, {
      method: 'PUT',
      body: payload,
    })
    currentSession.value = data.session
    return data.session
  }

  /**
   * Transition a session to a new status.
   * @param {string} sessionId
   * @param {string} newStatus
   * @param {string} [notes]
   * @returns {Promise<Object>}
   */
  async function transitionStatus(sessionId, newStatus, notes) {
    const body = { newStatus }
    if (notes) body.notes = notes
    const data = await $fetch(`/api/session/${sessionId}/status`, {
      method: 'POST',
      body,
    })
    currentSession.value = data.session
    return data.session
  }

  /**
   * Cancel a session.
   * @param {string} sessionId
   * @param {string} [reason]
   * @returns {Promise<Object>}
   */
  async function cancelSession(sessionId, reason) {
    const body = {}
    if (reason) body.reason = reason
    const data = await $fetch(`/api/session/${sessionId}/cancel`, {
      method: 'POST',
      body,
    })
    currentSession.value = data.session
    return data.session
  }

  /**
   * Reschedule a session.
   * @param {string} sessionId
   * @param {{ newDate: string, newStartTime?: string, newEndTime?: string }} payload
   * @returns {Promise<Object>}
   */
  async function rescheduleSession(sessionId, payload) {
    const data = await $fetch(`/api/session/${sessionId}/reschedule`, {
      method: 'POST',
      body: payload,
    })
    currentSession.value = data.session
    return data.session
  }

  /**
   * Bulk cancel multiple sessions.
   * @param {string[]} sessionIds
   * @returns {Promise<Object[]>}
   */
  async function bulkCancel(sessionIds) {
    const data = await $fetch('/api/session/bulk-cancel', {
      method: 'POST',
      body: { sessionIds },
    })
    return data.sessions
  }

  /**
   * Submit a report for a session.
   * @param {string} sessionId
   * @param {{ checkInTime?: string, checkOutTime?: string, notes?: string, resourceNotes?: Object[] }} reportData
   * @returns {Promise<Object>}
   */
  async function submitReport(sessionId, reportData) {
    const data = await $fetch(`/api/session/${sessionId}/report`, {
      method: 'POST',
      body: reportData,
    })
    currentSession.value = data.session
    return data.session
  }

  return {
    sessions,
    currentSession,
    loading,
    fetchSessions,
    fetchSession,
    updateSession,
    transitionStatus,
    cancelSession,
    rescheduleSession,
    bulkCancel,
    submitReport,
  }
}
