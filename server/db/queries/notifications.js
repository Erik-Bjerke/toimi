import { sql } from '../index.js'

// ─── FCM Token Management ────────────────────────────────────────────────────

/**
 * Store or update an FCM token for a user.
 * Uses upsert to handle re-registration with the same token.
 * @param {Object} params
 * @param {string} params.userId
 * @param {string} params.token
 * @param {string} [params.deviceInfo]
 * @returns {Promise<Object>}
 */
export async function upsertFcmToken({ userId, token, deviceInfo }) {
  const [row] = await sql`
    INSERT INTO app.fcm_tokens (user_id, token, device_info)
    VALUES (${userId}, ${token}, ${deviceInfo || null})
    ON CONFLICT (token) DO UPDATE
      SET user_id = EXCLUDED.user_id,
          device_info = EXCLUDED.device_info,
          updated_at = NOW()
    RETURNING *
  `
  return row
}

/**
 * Find all active FCM tokens for a user.
 * @param {string} userId
 * @returns {Promise<Object[]>}
 */
export async function findTokensByUser(userId) {
  return sql`
    SELECT id, user_id, token, device_info, created_at, updated_at
    FROM app.fcm_tokens
    WHERE user_id = ${userId}
    ORDER BY updated_at DESC
  `
}

/**
 * Remove a specific FCM token.
 * @param {string} token
 * @returns {Promise<Object|undefined>}
 */
export async function removeFcmToken(token) {
  const [row] = await sql`
    DELETE FROM app.fcm_tokens
    WHERE token = ${token}
    RETURNING *
  `
  return row
}

/**
 * Remove all FCM tokens for a user.
 * @param {string} userId
 * @returns {Promise<number>}
 */
export async function removeAllTokensForUser(userId) {
  const result = await sql`
    DELETE FROM app.fcm_tokens
    WHERE user_id = ${userId}
  `
  return result.count
}

// ─── Notification Preferences ────────────────────────────────────────────────

/**
 * Get notification preferences for a user within a company.
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object|undefined>}
 */
export async function findPreferences(userId, companyId) {
  const [row] = await sql`
    SELECT id, user_id, company_id, preferences, created_at, updated_at
    FROM app.notification_preferences
    WHERE user_id = ${userId} AND company_id = ${companyId}
    LIMIT 1
  `
  return row
}

/**
 * Upsert notification preferences for a user within a company.
 * @param {string} userId
 * @param {string} companyId
 * @param {Object} preferences — JSONB preferences object
 * @returns {Promise<Object>}
 */
export async function upsertPreferences(userId, companyId, preferences) {
  const [row] = await sql`
    INSERT INTO app.notification_preferences (user_id, company_id, preferences)
    VALUES (${userId}, ${companyId}, ${sql.json(preferences)})
    ON CONFLICT (user_id, company_id) DO UPDATE
      SET preferences = EXCLUDED.preferences,
          updated_at = NOW()
    RETURNING *
  `
  return row
}
