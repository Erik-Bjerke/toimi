/**
 * @typedef {Object} DateRange
 * @property {string} start - ISO date string (YYYY-MM-DD)
 * @property {string} end - ISO date string (YYYY-MM-DD)
 */

/** Max months of cached count data to keep */
const MAX_CACHE_MONTHS = 12

/**
 * Line calendar composable — navigation, counts cache, date picker.
 * Merged from 3 old hooks: useCalendarFetcher, useCalendarNavigation, useDatePicker.
 * Uses `$fetch` for API calls to /api/calendar/counts endpoint.
 *
 * Validates: Requirements 11.2, 11.3, 11.4, 11.5
 */
export function useLineDayPicker() {
  const dayCounts = useState('line-calendar-day-counts', () => new Map())
  const currentDate = useState('line-calendar-current-date', () => new Date().toISOString().slice(0, 10))
  const dateRange = useState('line-calendar-date-range', () => {
    const now = new Date()
    const start = new Date(now)
    start.setMonth(start.getMonth() - 1)
    const end = new Date(now)
    end.setMonth(end.getMonth() + 1)
    return {
      start: start.toISOString().slice(0, 10),
      end: end.toISOString().slice(0, 10),
    }
  })
  const loading = useState('line-calendar-loading', () => false)

  /**
   * Convert an ISO date string to epoch ms (start of day UTC).
   * @param {string} dateStr - YYYY-MM-DD
   * @returns {number}
   */
  function toEpochMs(dateStr) {
    return new Date(dateStr + 'T00:00:00Z').getTime()
  }

  /**
   * Fetch day counts for a date range from the server.
   * @param {string} startDate - ISO date string (YYYY-MM-DD)
   * @param {string} endDate - ISO date string (YYYY-MM-DD)
   * @returns {Promise<void>}
   */
  async function fetchDayCounts(startDate, endDate) {
    loading.value = true
    try {
      const data = await $fetch('/api/calendar/counts', {
        params: {
          startDate: toEpochMs(startDate),
          endDate: toEpochMs(endDate),
        },
      })
      const newCounts = data.counts || []
      mergeCounts(newCounts)
    } catch (err) {
      // Silently fail — counts are non-critical
      console.warn('Failed to fetch day counts:', err)
    } finally {
      loading.value = false
    }
  }

  /**
   * Merge new count data into the cache and prune old entries.
   * @param {Array<{ day: string, count: number }>} newCounts
   */
  function mergeCounts(newCounts) {
    const updated = new Map(dayCounts.value)
    for (const entry of newCounts) {
      updated.set(entry.day, entry.count)
    }
    // Prune entries outside the max cache range
    const now = new Date()
    const minDate = new Date(now)
    minDate.setMonth(minDate.getMonth() - MAX_CACHE_MONTHS / 2)
    const maxDate = new Date(now)
    maxDate.setMonth(maxDate.getMonth() + MAX_CACHE_MONTHS / 2)
    const minStr = minDate.toISOString().slice(0, 10)
    const maxStr = maxDate.toISOString().slice(0, 10)

    for (const key of updated.keys()) {
      if (key < minStr || key > maxStr) {
        updated.delete(key)
      }
    }
    dayCounts.value = updated
  }

  /**
   * Navigate to a specific date and fetch counts for the surrounding range.
   * @param {string} date - ISO date string (YYYY-MM-DD)
   * @returns {Promise<void>}
   */
  async function navigateToDate(date) {
    currentDate.value = date
    const d = new Date(date)
    const start = new Date(d)
    start.setMonth(start.getMonth() - 1)
    const end = new Date(d)
    end.setMonth(end.getMonth() + 1)
    dateRange.value = {
      start: start.toISOString().slice(0, 10),
      end: end.toISOString().slice(0, 10),
    }
    await fetchDayCounts(dateRange.value.start, dateRange.value.end)
  }

  /**
   * Navigate forward by shifting the date range by one month.
   * @returns {Promise<void>}
   */
  async function navigateForward() {
    const end = new Date(dateRange.value.end)
    const newStart = new Date(dateRange.value.end)
    const newEnd = new Date(end)
    newEnd.setMonth(newEnd.getMonth() + 1)
    dateRange.value = {
      start: newStart.toISOString().slice(0, 10),
      end: newEnd.toISOString().slice(0, 10),
    }
    await fetchDayCounts(dateRange.value.start, dateRange.value.end)
  }

  /**
   * Navigate backward by shifting the date range by one month.
   * @returns {Promise<void>}
   */
  async function navigateBackward() {
    const start = new Date(dateRange.value.start)
    const newStart = new Date(start)
    newStart.setMonth(newStart.getMonth() - 1)
    const newEnd = new Date(dateRange.value.start)
    dateRange.value = {
      start: newStart.toISOString().slice(0, 10),
      end: newEnd.toISOString().slice(0, 10),
    }
    await fetchDayCounts(dateRange.value.start, dateRange.value.end)
  }

  return {
    dayCounts,
    currentDate,
    dateRange,
    loading,
    fetchDayCounts,
    navigateToDate,
    navigateForward,
    navigateBackward,
    mergeCounts,
  }
}
