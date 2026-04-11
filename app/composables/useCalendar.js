/**
 * Calendar composable — calendar data fetching, view state via `useState`.
 * Uses `$fetch` for API calls to /api/session endpoints.
 *
 * Validates: Requirements 11.1, 11.20
 */
export function useCalendar() {
  const calendarSessions = useState('calendar-sessions', () => [])
  const selectedDate = useState('calendar-selected-date', () => new Date().toISOString().slice(0, 10))
  const viewMode = useState('calendar-view-mode', () => {
    if (import.meta.client) {
      return localStorage.getItem('calendar-view-mode') || 'default'
    }
    return 'default'
  })
  const loading = useState('calendar-loading', () => false)

  /**
   * Fetch sessions for a date range with optional filters.
   * @param {string} startDate - epoch ms or ISO string
   * @param {string} endDate - epoch ms or ISO string
   * @param {{ status?: string, serviceId?: string, staffId?: string }} [filters]
   * @returns {Promise<void>}
   */
  async function fetchCalendarData(startDate, endDate, filters = {}) {
    loading.value = true
    try {
      const params = { startDate, endDate }
      if (filters.status) params.status = filters.status
      if (filters.serviceId) params.serviceId = filters.serviceId
      if (filters.staffId) params.staffId = filters.staffId
      const data = await $fetch('/api/session', { params })
      calendarSessions.value = data.sessions || []
    } catch (err) {
      calendarSessions.value = []
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Set the calendar view mode and persist to localStorage.
   * @param {'default' | 'compact' | 'monthly' | 'monthlyList' | 'weekly'} mode
   */
  function setViewMode(mode) {
    viewMode.value = mode
    if (import.meta.client) {
      localStorage.setItem('calendar-view-mode', mode)
    }
  }

  /**
   * Set the selected date.
   * @param {string} date - ISO date string (YYYY-MM-DD)
   */
  function setSelectedDate(date) {
    selectedDate.value = date
  }

  return {
    calendarSessions,
    selectedDate,
    viewMode,
    loading,
    fetchCalendarData,
    setViewMode,
    setSelectedDate,
  }
}
