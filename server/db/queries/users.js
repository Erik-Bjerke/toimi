import { sql } from '../index.js'

// ─── User lookups ────────────────────────────────────────────────────────────

/**
 * Find a user by ID (excludes password_hash).
 * @param {string} userId
 * @returns {Promise<Object|undefined>}
 */
export async function findUserById(userId) {
  const [user] = await sql`
    SELECT id, name, phone, email, photo,
           pending_email, pending_email_expiry,
           delete_request_date, fcm_token, is_super_admin,
           created_at, updated_at
    FROM auth.users
    WHERE id = ${userId}
    LIMIT 1
  `
  return user
}

// ─── Profile updates ─────────────────────────────────────────────────────────

/**
 * Update user profile fields. Only allowed fields are updated.
 * @param {string} userId
 * @param {Object} data
 * @returns {Promise<Object|undefined>}
 */
export async function updateUserProfile(userId, data) {
  const fields = {}
  const allowed = ['name', 'phone', 'email']
  for (const key of allowed) {
    if (data[key] !== undefined) {
      fields[key] = data[key]
    }
  }
  if (Object.keys(fields).length === 0) return findUserById(userId)

  const [updated] = await sql`
    UPDATE auth.users
    SET ${sql(fields)}, updated_at = NOW()
    WHERE id = ${userId}
    RETURNING id, name, phone, email, photo, pending_email, pending_email_expiry,
              delete_request_date, fcm_token, is_super_admin, created_at, updated_at
  `
  return updated
}


// ─── Photo operations ────────────────────────────────────────────────────────

/**
 * Update user photo URL.
 * @param {string} userId
 * @param {string} photo
 * @returns {Promise<Object|undefined>}
 */
export async function updateUserPhoto(userId, photo) {
  const [updated] = await sql`
    UPDATE auth.users
    SET photo = ${photo}, updated_at = NOW()
    WHERE id = ${userId}
    RETURNING id, name, phone, email, photo, created_at, updated_at
  `
  return updated
}

/**
 * Remove user photo (set to null).
 * @param {string} userId
 * @returns {Promise<Object|undefined>}
 */
export async function removeUserPhoto(userId) {
  const [updated] = await sql`
    UPDATE auth.users
    SET photo = NULL, updated_at = NOW()
    WHERE id = ${userId}
    RETURNING id, name, phone, email, photo, created_at, updated_at
  `
  return updated
}

// ─── Email change ────────────────────────────────────────────────────────────

/**
 * Set pending email change with verification token.
 * @param {string} userId
 * @param {string} email
 * @param {string} token
 * @param {number} expiryMinutes
 * @returns {Promise<Object|undefined>}
 */
export async function setPendingEmail(userId, email, token, expiryMinutes = 30) {
  const [updated] = await sql`
    UPDATE auth.users
    SET pending_email = ${email},
        pending_email_token = ${token},
        pending_email_expiry = NOW() + ${expiryMinutes + ' minutes'}::interval,
        updated_at = NOW()
    WHERE id = ${userId}
    RETURNING id, pending_email, pending_email_expiry
  `
  return updated
}

/**
 * Verify pending email token and move pending_email to email.
 * Returns the updated user if token is valid and not expired, undefined otherwise.
 * @param {string} userId
 * @param {string} token
 * @returns {Promise<Object|undefined>}
 */
export async function verifyPendingEmail(userId, token) {
  const [updated] = await sql`
    UPDATE auth.users
    SET email = pending_email,
        pending_email = NULL,
        pending_email_token = NULL,
        pending_email_expiry = NULL,
        updated_at = NOW()
    WHERE id = ${userId}
      AND pending_email_token = ${token}
      AND pending_email_expiry > NOW()
    RETURNING id, name, phone, email, photo, created_at, updated_at
  `
  return updated
}

// ─── Account deletion ────────────────────────────────────────────────────────

/**
 * Set delete_request_date to NOW().
 * @param {string} userId
 * @returns {Promise<Object|undefined>}
 */
export async function requestAccountDeletion(userId) {
  const [updated] = await sql`
    UPDATE auth.users
    SET delete_request_date = NOW(), updated_at = NOW()
    WHERE id = ${userId}
    RETURNING id, delete_request_date
  `
  return updated
}

/**
 * Clear delete_request_date (cancel deletion).
 * @param {string} userId
 * @returns {Promise<Object|undefined>}
 */
export async function cancelAccountDeletion(userId) {
  const [updated] = await sql`
    UPDATE auth.users
    SET delete_request_date = NULL, updated_at = NOW()
    WHERE id = ${userId}
    RETURNING id, delete_request_date
  `
  return updated
}
