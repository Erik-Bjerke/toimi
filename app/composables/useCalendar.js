/**
 * Calendar composable — calendar data fetching, view state via `useState`.
 * View modes: 'list', 'compact', 'calendar'
 */
export function useCalendar() {
  const calendarSessions = useState('calendar-sessions', () => [])
  const selectedDate = useState('calendar-selected-date', () => new Date().toISOString().slice(0, 10))
  const viewMode = useState('calendar-view-mode', () => {
    if (import.meta.client) {
      const saved = localStorage.getItem('calendar-view-mode')
      // Migrate old values
      if (saved === 'default') return 'list'
      if (saved === 'monthly' || saved === 'monthlyList' || saved === 'weekly') return 'calendar'
      if (saved === 'list' || saved === 'compact' || saved === 'calendar') return saved
    }
    return 'list'
  })
  const loading = useState('calendar-loading', () => false)

  /**
   * Fetch sessions for a date range with optional filters.
   * @param {string} startDate
   * @param {string} endDate
   * @param {{ status?: string, serviceId?: string, staffId?: string }} [filters]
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
   * @param {'list' | 'compact' | 'calendar'} mode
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
