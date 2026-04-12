/**
 * Maintenance mode composable.
 * Periodically polls /api/utils/maintenance-status and redirects
 * to /maintenance when the instance is under maintenance.
 *
 * @param {Object} [options]
 * @param {number} [options.intervalMs=60000] - Poll interval in milliseconds
 */
export function useMaintenance(options = {}) {
  const intervalMs = options.intervalMs ?? 60_000

  const isMaintenance = useState('maintenance-active', () => false)
  const maintenanceMessage = useState('maintenance-message', () => null)

  /** @type {import('vue').Ref<ReturnType<typeof setInterval> | null>} */
  const timer = ref(null)

  /**
   * Check the maintenance status endpoint once.
   * Redirects to /maintenance if active, or back to / if maintenance ended.
   */
  async function check() {
    try {
      const data = await $fetch('/api/utils/maintenance-status')
      isMaintenance.value = !!data.maintenance
      maintenanceMessage.value = data.message || null

      const route = useRoute()

      if (data.maintenance && route.path !== '/maintenance') {
        navigateTo('/maintenance')
      } else if (!data.maintenance && route.path === '/maintenance') {
        navigateTo('/')
      }
    } catch {
      // If the check fails, don't change state
    }
  }

  /** Start periodic polling. Safe to call multiple times. */
  function startPolling() {
    stopPolling()
    if (import.meta.client) {
      timer.value = setInterval(check, intervalMs)
    }
  }

  /** Stop periodic polling. */
  function stopPolling() {
    if (timer.value) {
      clearInterval(timer.value)
      timer.value = null
    }
  }

  return {
    isMaintenance,
    maintenanceMessage,
    check,
    startPolling,
    stopPolling,
  }
}
