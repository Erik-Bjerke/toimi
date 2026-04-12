/**
 * @typedef {Object} ReportResult
 * @property {string} reportType
 * @property {string} startDate
 * @property {string} endDate
 * @property {Object[]} [rows]
 * @property {Object} [summary]
 * @property {Object} [sessions]
 * @property {Object} [invoices]
 */

/**
 * Report composable — report generation via `useState`.
 * Uses `$fetch` for API calls to /api/report endpoint.
 *
 * Validates: Requirements 23.1, 23.2, 23.3
 */
export function useReports() {
  const report = useState('report', () => null)
  const loading = useState('report-loading', () => false)
  const error = useState('report-error', () => null)

  /**
   * Generate a report.
   * @param {Object} params
   * @param {'booking_volumes' | 'revenue' | 'service_utilization'} params.reportType
   * @param {string} params.startDate - YYYY-MM-DD
   * @param {string} params.endDate - YYYY-MM-DD
   * @param {string} [params.serviceId]
   * @param {string} [params.staffId]
   * @returns {Promise<Object>}
   */
  async function generateReport(params) {
    loading.value = true
    error.value = null
    try {
      const data = await $fetch('/api/report', {
        method: 'POST',
        body: params,
      })
      report.value = data.report
      return data.report
    } catch (err) {
      error.value = err?.data?.data?.errors?.[0] || err?.data?.message || 'Failed to generate report'
      report.value = null
      throw err
    } finally {
      loading.value = false
    }
  }

  function clearReport() {
    report.value = null
    error.value = null
  }

  return {
    report,
    loading,
    error,
    generateReport,
    clearReport,
  }
}
