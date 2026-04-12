/**
 * @typedef {Object} Company
 * @property {string} id
 * @property {string} name
 * @property {string} [address]
 * @property {string} [city]
 * @property {string} [postcode]
 * @property {Object} [contacts]
 * @property {Object} [workdays]
 * @property {Object} [licence]
 * @property {Object} [supportChat]
 */

/**
 * Company composable — active company data, settings, workdays via `useState`.
 * Uses `$fetch` for API calls to /api/company/* endpoints.
 *
 * Validates: Requirements 17.1, 17.2, 17.3, 17.4, 17.5
 */
export function useCompany() {
  const company = useState('company', () => null)
  const settings = useState('company-settings', () => [])
  const workdays = useState('company-workdays', () => null)
  const loading = useState('company-loading', () => false)

  /**
   * Fetch the active company profile.
   * @returns {Promise<void>}
   */
  async function fetchCompany() {
    loading.value = true
    try {
      const data = await $fetch('/api/company')
      company.value = data.company
      workdays.value = data.company?.workdays || null
    } catch (err) {
      company.value = null
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Update company profile fields.
   * @param {import('~/shared/company.js').UpdateCompanyPayload} payload
   * @returns {Promise<Object>}
   */
  async function updateCompany(payload) {
    const data = await $fetch('/api/company/update', {
      method: 'PUT',
      body: payload,
    })
    company.value = data.company
    return data.company
  }

  /**
   * Fetch company settings.
   * @returns {Promise<void>}
   */
  async function fetchSettings() {
    const data = await $fetch('/api/company/settings')
    settings.value = data.settings || []
  }

  /**
   * Update a single company setting.
   * @param {string} key
   * @param {*} value
   * @returns {Promise<Object>}
   */
  async function updateSetting(key, value) {
    const data = await $fetch('/api/company/settings', {
      method: 'PUT',
      body: { key, value },
    })
    // Refresh settings list after update
    await fetchSettings()
    return data.setting
  }

  /**
   * Fetch company workdays configuration.
   * @returns {Promise<void>}
   */
  async function fetchWorkdays() {
    const data = await $fetch('/api/company')
    workdays.value = data.company?.workdays || null
  }

  /**
   * Update workday configuration.
   * @param {import('~/shared/company.js').WorkdaysPayload} payload
   * @returns {Promise<Object>}
   */
  async function updateWorkdays(payload) {
    const data = await $fetch('/api/company/workdays', {
      method: 'PUT',
      body: payload,
    })
    workdays.value = data.workdays
    return data.workdays
  }

  /**
   * Fetch support chat configuration.
   * @returns {Promise<Object>}
   */
  async function fetchSupportChatConfig() {
    const data = await $fetch('/api/company/support-chat')
    if (company.value) {
      company.value = { ...company.value, supportChat: data.supportChat }
    }
    return data.supportChat
  }

  /**
   * Update support chat configuration.
   * @param {Object} payload
   * @returns {Promise<Object>}
   */
  async function updateSupportChatConfig(payload) {
    const data = await $fetch('/api/company/support-chat', {
      method: 'PUT',
      body: payload,
    })
    if (company.value) {
      company.value = { ...company.value, supportChat: data.supportChat }
    }
    return data.supportChat
  }

  return {
    company,
    settings,
    workdays,
    loading,
    fetchCompany,
    updateCompany,
    fetchSettings,
    updateSetting,
    fetchWorkdays,
    updateWorkdays,
    fetchSupportChatConfig,
    updateSupportChatConfig,
  }
}
