/**
 * Composable that provides terminology overrides from Instance_Config.
 * When the Super Admin configures custom terminology (e.g., "Walk" instead of "Session"),
 * this composable returns the overridden label instead of the default i18n translation.
 *
 * No generic "start time"/"end time" labels when flow-type-specific labels are configured.
 */
export function useTerminology() {
  const { t } = useI18n()
  const overrides = useState('terminology-overrides', () => ({}))

  /**
   * Get a terminology label, checking overrides first, then falling back to i18n.
   * @param {string} key — the internal concept name (e.g., 'service_session', 'resource')
   * @param {string} [fallbackI18nKey] — the i18n key to use if no override exists
   * @returns {string}
   */
  function term(key, fallbackI18nKey) {
    if (overrides.value[key]) return overrides.value[key]
    if (fallbackI18nKey) return t(fallbackI18nKey)
    return t(key)
  }

  /**
   * Get flow-type-specific time label (never returns generic "start time"/"end time").
   * @param {string} flowType
   * @param {'start'|'end'} timeType
   * @returns {string}
   */
  function flowTimeLabel(flowType, timeType) {
    const key = timeType === 'start' ? 'startTime' : 'endTime'
    const overrideKey = `${flowType}_${key}`
    if (overrides.value[overrideKey]) return overrides.value[overrideKey]
    return t(`flowType.${flowType}.${key}`)
  }

  /**
   * Get flow-type-specific status label.
   * @param {string} flowType
   * @param {string} status
   * @returns {string}
   */
  function flowStatusLabel(flowType, status) {
    const overrideKey = `${flowType}_status_${status}`
    if (overrides.value[overrideKey]) return overrides.value[overrideKey]
    return t(`flowType.${flowType}.statuses.${status}`)
  }

  /**
   * Load terminology overrides from the API.
   */
  async function loadOverrides() {
    try {
      const config = await $fetch('/api/super-admin/config')
      if (config?.terminology) {
        overrides.value = config.terminology
      }
    } catch {
      // Silently fail — use defaults
    }
  }

  return { term, flowTimeLabel, flowStatusLabel, overrides, loadOverrides }
}
