import crypto from 'node:crypto'
import * as userQueries from '../db/queries/users.js'
import { validateUpdateUser, isValidEmail } from '~~/shared/user.js'

const EMAIL_TOKEN_EXPIRY_MINUTES = 30

// ─── Profile ─────────────────────────────────────────────────────────────────

/**
 * Get user profile by ID.
 * @param {string} userId
 * @returns {Promise<Object>}
 */
export async function getProfile(userId) {
  const user = await userQueries.findUserById(userId)
  if (!user) {
    throw createError({ statusCode: 404, message: 'User not found' })
  }
  return user
}

/**
 * Update user profile fields.
 * @param {string} userId
 * @param {Object} data
 * @returns {Promise<Object>}
 */
export async function updateProfile(userId, data) {
  const errors = validateUpdateUser(data)
  if (errors.length) {
    throw createError({ statusCode: 400, message: 'Validation failed', data: { errors } })
  }

  const updated = await userQueries.updateUserProfile(userId, data)
  if (!updated) {
    throw createError({ statusCode: 404, message: 'User not found' })
  }
  return updated
}

// ─── Photo ───────────────────────────────────────────────────────────────────

/**
 * Update user photo URL.
 * @param {string} userId
 * @param {string} photo
 * @returns {Promise<Object>}
 */
export async function updatePhoto(userId, photo) {
  if (!photo || typeof photo !== 'string') {
    throw createError({ statusCode: 400, message: 'Photo URL is required' })
  }
  const updated = await userQueries.updateUserPhoto(userId, photo)
  if (!updated) {
    throw createError({ statusCode: 404, message: 'User not found' })
  }
  return updated
}

/**
 * Remove user photo.
 * @param {string} userId
 * @returns {Promise<Object>}
 */
export async function removePhoto(userId) {
  const updated = await userQueries.removeUserPhoto(userId)
  if (!updated) {
    throw createError({ statusCode: 404, message: 'User not found' })
  }
  return updated
}

// ─── Email change ────────────────────────────────────────────────────────────

/**
 * Request an email change. Generates a verification token and sets pending email.
 * @param {string} userId
 * @param {string} newEmail
 * @returns {Promise<{ token: string }>}
 */
export async function requestEmailChange(userId, newEmail) {
  if (!isValidEmail(newEmail)) {
    throw createError({ statusCode: 400, message: 'Invalid email format' })
  }

  const token = crypto.randomUUID()
  const result = await userQueries.setPendingEmail(userId, newEmail, token, EMAIL_TOKEN_EXPIRY_MINUTES)
  if (!result) {
    throw createError({ statusCode: 404, message: 'User not found' })
  }

  // TODO: Send verification email with token/OTP
  return { token }
}

/**
 * Verify email change token and complete the email update.
 * @param {string} userId
 * @param {string} token
 * @returns {Promise<Object>}
 */
export async function verifyEmailChange(userId, token) {
  if (!token || typeof token !== 'string') {
    throw createError({ statusCode: 400, message: 'Token is required' })
  }

  const updated = await userQueries.verifyPendingEmail(userId, token)
  if (!updated) {
    throw createError({ statusCode: 400, message: 'Invalid or expired email verification token' })
  }
  return updated
}

// ─── Account deletion ────────────────────────────────────────────────────────

/**
 * Request account deletion (sets delete_request_date).
 * @param {string} userId
 * @returns {Promise<Object>}
 */
export async function requestAccountDeletion(userId) {
  const result = await userQueries.requestAccountDeletion(userId)
  if (!result) {
    throw createError({ statusCode: 404, message: 'User not found' })
  }
  return result
}

/**
 * Cancel account deletion request.
 * @param {string} userId
 * @returns {Promise<Object>}
 */
export async function cancelAccountDeletion(userId) {
  const result = await userQueries.cancelAccountDeletion(userId)
  if (!result) {
    throw createError({ statusCode: 404, message: 'User not found' })
  }
  return result
}
