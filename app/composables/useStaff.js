/**
 * @typedef {Object} StaffMember
 * @property {string} id
 * @property {string} user_id
 * @property {string} company_id
 * @property {string} role
 * @property {string[]} permissions
 * @property {string} [address]
 * @property {string} [city]
 * @property {string} [postcode]
 * @property {boolean} enabled
 * @property {string} user_name
 * @property {string} user_phone
 * @property {string} [user_email]
 * @property {string} [user_photo]
 */

/**
 * Staff composable — staff CRUD, permission assignment via `useState`.
 * Uses `$fetch` for API calls to /api/staff/* endpoints.
 *
 * Validates: Requirements 7.1, 7.2, 7.3, 7.4, 7.5, 5.5, 5.6
 */
export function useStaff() {
  const staff = useState('staff', () => [])
  const currentStaff = useState('current-staff', () => null)
  const staffTotal = useState('staff-total', () => 0)
  const loading = useState('staff-loading', () => false)

  /**
   * Fetch staff list with pagination and search.
   * @param {Object} [params]
   * @param {number} [params.limit]
   * @param {number} [params.offset]
   * @param {string} [params.search]
   * @returns {Promise<void>}
   */
  async function fetchStaff(params = {}) {
    loading.value = true
    try {
      const data = await $fetch('/api/staff', { params })
      staff.value = data.staff || []
      staffTotal.value = data.total || 0
    } catch (err) {
      staff.value = []
      staffTotal.value = 0
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Fetch a single staff member by membership ID.
   * @param {string} id
   * @returns {Promise<Object>}
   */
  async function fetchStaffMember(id) {
    loading.value = true
    try {
      const data = await $fetch(`/api/staff/${id}`)
      currentStaff.value = data.staff
      return data.staff
    } catch (err) {
      currentStaff.value = null
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Create a new staff member.
   * @param {Object} payload
   * @returns {Promise<Object>}
   */
  async function createStaffMember(payload) {
    const data = await $fetch('/api/staff', {
      method: 'POST',
      body: payload,
    })
    await fetchStaff()
    return data.staff
  }

  /**
   * Update a staff member.
   * @param {string} id
   * @param {Object} payload
   * @returns {Promise<Object>}
   */
  async function updateStaffMember(id, payload) {
    const data = await $fetch(`/api/staff/${id}`, {
      method: 'PUT',
      body: payload,
    })
    currentStaff.value = data.staff
    return data.staff
  }

  /**
   * Soft-delete a staff member.
   * @param {string} id
   * @returns {Promise<void>}
   */
  async function deleteStaffMember(id) {
    await $fetch(`/api/staff/${id}`, { method: 'DELETE' })
    staff.value = staff.value.filter((s) => s.id !== id)
  }

  /**
   * Assign permissions to a staff member.
   * @param {string} id
   * @param {string[]} permissions
   * @returns {Promise<Object>}
   */
  async function assignPermissions(id, permissions) {
    const data = await $fetch(`/api/staff/${id}`, {
      method: 'PUT',
      body: { permissions },
    })
    currentStaff.value = data.staff
    return data.staff
  }

  return {
    staff,
    currentStaff,
    staffTotal,
    loading,
    fetchStaff,
    fetchStaffMember,
    createStaffMember,
    updateStaffMember,
    deleteStaffMember,
    assignPermissions,
  }
}
