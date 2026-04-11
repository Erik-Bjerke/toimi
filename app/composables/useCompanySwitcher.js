/**
 * Company switcher composable — manages multi-company membership switching.
 * Uses memberships from useAuth and setActiveMembership from usePermissions.
 *
 * Validates: Requirements 4.8, 4.9
 */
export function useCompanySwitcher() {
  const { memberships, fetchMe } = useAuth()
  const { activeMembership, setActiveMembership } = usePermissions()

  /** Whether the company switcher modal/dropdown is open */
  const showSwitcher = useState('company-switcher-open', () => false)

  /** Whether the user has multiple memberships */
  const hasMultipleMemberships = computed(() => memberships.value.length > 1)

  /** Whether the user has exactly one membership */
  const hasSingleMembership = computed(() => memberships.value.length === 1)

  /**
   * Select a company membership as the active one.
   * Updates the active membership and stores the company ID for API headers.
   * @param {Object} membership
   */
  function selectCompany(membership) {
    setActiveMembership(membership)
    showSwitcher.value = false
  }

  /**
   * Auto-select the only membership if user has exactly one.
   * Returns true if auto-selected, false if user needs to choose.
   * @returns {boolean}
   */
  function autoSelectIfSingle() {
    if (hasSingleMembership.value && !activeMembership.value) {
      setActiveMembership(memberships.value[0])
      return true
    }
    return false
  }

  function openSwitcher() {
    showSwitcher.value = true
  }

  function closeSwitcher() {
    showSwitcher.value = false
  }

  return {
    showSwitcher,
    hasMultipleMemberships,
    hasSingleMembership,
    selectCompany,
    autoSelectIfSingle,
    openSwitcher,
    closeSwitcher,
  }
}
