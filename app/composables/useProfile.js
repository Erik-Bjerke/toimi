/**
 * @typedef {Object} Profile
 * @property {string} id
 * @property {string} name
 * @property {string} phone
 * @property {string} [email]
 * @property {string} [photo]
 * @property {string} [address]
 * @property {string} [city]
 * @property {string} [postcode]
 */

/**
 * Profile composable — current user profile, photo, email change, account deletion.
 * Uses `useState` for shared reactive state and `$fetch` for API calls.
 *
 * Validates: Requirements 25.1, 25.2, 25.7, 25.8
 */
export function useProfile() {
  const profile = useState('profile', () => null)
  const loading = useState('profile-loading', () => false)

  /**
   * Fetch the current user's profile.
   * @returns {Promise<void>}
   */
  async function fetchProfile() {
    loading.value = true
    try {
      const data = await $fetch('/api/profile')
      profile.value = data.user
    } catch (err) {
      profile.value = null
      throw err
    } finally {
      loading.value = false
    }
  }

  /**
   * Update profile fields.
   * @param {import('~/shared/user.js').UpdateUserPayload} payload
   * @returns {Promise<Object>}
   */
  async function updateProfile(payload) {
    const data = await $fetch('/api/profile/update', {
      method: 'PUT',
      body: payload,
    })
    profile.value = data.user
    return data.user
  }

  /**
   * Update profile photo URL (after upload via useFiles).
   * @param {string} photoUrl
   * @returns {Promise<Object>}
   */
  async function updatePhoto(photoUrl) {
    const data = await $fetch('/api/profile/photo', {
      method: 'POST',
      body: { photo: photoUrl },
    })
    profile.value = data.user
    return data.user
  }

  /**
   * Remove profile photo.
   * @returns {Promise<Object>}
   */
  async function removePhoto() {
    const data = await $fetch('/api/profile/photo', {
      method: 'DELETE',
    })
    profile.value = data.user
    return data.user
  }

  /**
   * Request an email change — sends verification to new email.
   * @param {string} newEmail
   * @returns {Promise<{ token: string }>}
   */
  async function requestEmailChange(newEmail) {
    return await $fetch('/api/profile/email', {
      method: 'POST',
      body: { email: newEmail },
    })
  }

  /**
   * Verify email change with token.
   * @param {string} token
   * @returns {Promise<Object>}
   */
  async function verifyEmailChange(token) {
    const data = await $fetch('/api/profile/email-verify', {
      method: 'POST',
      body: { token },
    })
    profile.value = data.user
    return data.user
  }

  /**
   * Request account deletion.
   * @returns {Promise<void>}
   */
  async function requestDeletion() {
    await $fetch('/api/profile/delete', {
      method: 'POST',
    })
  }

  return {
    profile,
    loading,
    fetchProfile,
    updateProfile,
    updatePhoto,
    removePhoto,
    requestEmailChange,
    verifyEmailChange,
    requestDeletion,
  }
}
