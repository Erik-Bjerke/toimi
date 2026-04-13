/**
 * Company-reactive data fetching helper.
 * Watches the active membership and triggers a callback when the company changes.
 * Use this in pages that fetch company-scoped data to ensure data refreshes on switch.
 *
 * @param {() => Promise<void>} fetchFn - The function to call when company changes
 * @param {{ immediate?: boolean }} [opts]
 */
export function useCompanyReactive(fetchFn, opts = {}) {
  const { activeMembership } = usePermissions()

  const companyId = computed(() => activeMembership.value?.company_id || null)

  // Track the previous company ID to detect actual changes (not initial load)
  const prevCompanyId = ref(null)

  watch(companyId, (newId, oldId) => {
    // Skip if this is the initial value (handled by onMounted in the page)
    if (oldId === null && prevCompanyId.value === null && !opts.immediate) {
      prevCompanyId.value = newId
      return
    }
    // Only refetch if the company actually changed
    if (newId && newId !== prevCompanyId.value) {
      prevCompanyId.value = newId
      fetchFn()
    }
  })

  // Set initial value
  if (companyId.value) {
    prevCompanyId.value = companyId.value
  }
}
