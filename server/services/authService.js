import { sql, sqlSession } from '../db/index.js'
import * as authQueries from '../db/queries/auth.js'

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret'
const OTP_EXPIRY_MINUTES = 5
const SESSION_EXPIRY_DAYS = 30

// ─── OTP ─────────────────────────────────────────────────────────────────────

/**
 * Generate a 6-digit OTP code.
 * @returns {string}
 */
function generateOtpCode() {
  return String(Math.floor(Math.random() * 1_000_000)).padStart(6, '0')
}

/**
 * Request an OTP for a phone number. The user must exist.
 * @param {string} phone
 * @returns {Promise<{ code: string }>}
 */
export async function requestOtp(phone) {
  const user = await authQueries.findUserByPhone(phone)
  if (!user) {
    throw createError({ statusCode: 404, message: 'No user found for this phone number' })
  }

  const code = generateOtpCode()
  await authQueries.createOtp(phone, code, OTP_EXPIRY_MINUTES)

  // TODO: Send OTP via SMS/email gateway
  // For dev, return code in response if SEND_OTP_IN_RESPONSE is set
  return { code }
}

/**
 * Verify an OTP code for a phone number.
 * @param {string} phone
 * @param {string} code
 * @returns {Promise<Object>} the OTP record
 */
export async function verifyOtp(phone, code) {
  const otp = await authQueries.findValidOtp(phone, code)
  if (!otp) {
    throw createError({ statusCode: 401, message: 'Invalid or expired OTP code' })
  }
  await authQueries.markOtpUsed(otp.id)
  return otp
}


// ─── JWT creation via pgjwt ──────────────────────────────────────────────────

/**
 * Create a signed JWT token using pgjwt sign() in PostgreSQL.
 * @param {Object} payload
 * @returns {Promise<string>} signed JWT token
 */
export async function createJwt(payload) {
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_EXPIRY_DAYS * 24 * 60 * 60
  const fullPayload = JSON.stringify({ ...payload, exp: expiresAt })

  const [result] = await sqlSession`
    SELECT sign(${fullPayload}::json, ${JWT_SECRET}) AS token
  `
  return result.token
}

// ─── Login (OTP or password) ─────────────────────────────────────────────────

/**
 * Authenticate a user via OTP code or password, create a session with JWT.
 * @param {Object} params
 * @param {string} params.phone
 * @param {string} [params.code] — OTP code
 * @param {string} [params.password] — password
 * @param {string} [params.ipAddress]
 * @param {string} [params.userAgent]
 * @returns {Promise<{ token: string, user: Object }>}
 */
export async function login({ phone, code, password, ipAddress, userAgent }) {
  const user = await authQueries.findUserByPhone(phone)
  if (!user) {
    throw createError({ statusCode: 401, message: 'Invalid credentials' })
  }

  if (code) {
    // OTP-based login
    await verifyOtp(phone, code)
  } else if (password) {
    // Password-based login
    if (!user.password_hash) {
      throw createError({ statusCode: 401, message: 'No password set for this account. Use OTP to log in.' })
    }
    const valid = await authQueries.verifyPassword(user.id, password)
    if (!valid) {
      throw createError({ statusCode: 401, message: 'Invalid credentials' })
    }
  } else {
    throw createError({ statusCode: 400, message: 'Either code or password is required' })
  }

  // Create JWT via pgjwt
  const token = await createJwt({ user_id: user.id })

  // Create session record
  await authQueries.createSession({
    userId: user.id,
    token,
    ipAddress,
    userAgent,
    isShadow: false,
    expiryDays: SESSION_EXPIRY_DAYS,
  })

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      photo: user.photo,
      is_super_admin: user.is_super_admin,
    },
  }
}

// ─── Logout ──────────────────────────────────────────────────────────────────

/**
 * Invalidate a session by token.
 * @param {string} token
 */
export async function logout(token) {
  await authQueries.deleteSessionByToken(token)
}

// ─── Password management ────────────────────────────────────────────────────

/**
 * Set or change a user's password. If the user already has a password,
 * the current password must be verified first.
 * @param {Object} params
 * @param {string} params.userId
 * @param {string} params.newPassword
 * @param {string} [params.currentPassword]
 * @returns {Promise<void>}
 */
export async function setPassword({ userId, newPassword, currentPassword }) {
  const user = await authQueries.findUserById(userId)
  if (!user) {
    throw createError({ statusCode: 404, message: 'User not found' })
  }

  // Check if user already has a password — if so, require current password
  const [pwCheck] = await sql`
    SELECT password_hash IS NOT NULL AS has_password
    FROM auth.users WHERE id = ${userId}
  `

  if (pwCheck?.has_password) {
    if (!currentPassword) {
      throw createError({ statusCode: 400, message: 'Current password is required' })
    }
    const valid = await authQueries.verifyPassword(userId, currentPassword)
    if (!valid) {
      throw createError({ statusCode: 401, message: 'Current password is incorrect' })
    }
  }

  await authQueries.setPasswordHash(userId, newPassword)
}

// ─── Shadow login ────────────────────────────────────────────────────────────

/**
 * Create a shadow login session for an admin to impersonate a user.
 * Preserves the original admin ID in the session.
 * @param {Object} params
 * @param {string} params.adminId — the admin performing the shadow login
 * @param {string} params.targetUserId — the user to impersonate
 * @param {string} [params.ipAddress]
 * @param {string} [params.userAgent]
 * @returns {Promise<{ token: string, user: Object }>}
 */
export async function shadowLogin({ adminId, targetUserId, ipAddress, userAgent }) {
  const targetUser = await authQueries.findUserById(targetUserId)
  if (!targetUser) {
    throw createError({ statusCode: 404, message: 'Target user not found' })
  }

  // Create JWT with the target user's ID
  const token = await createJwt({ user_id: targetUserId })

  // Create shadow session preserving admin ID
  await authQueries.createSession({
    userId: targetUserId,
    token,
    ipAddress,
    userAgent,
    isShadow: true,
    shadowAdminId: adminId,
    expiryDays: SESSION_EXPIRY_DAYS,
  })

  return {
    token,
    user: {
      id: targetUser.id,
      name: targetUser.name,
      phone: targetUser.phone,
      email: targetUser.email,
      photo: targetUser.photo,
      is_super_admin: targetUser.is_super_admin,
    },
  }
}

// ─── Get current user + membership ───────────────────────────────────────────

/**
 * Get the current authenticated user and their memberships.
 * @param {string} userId
 * @returns {Promise<Object>}
 */
export async function getCurrentUser(userId) {
  const user = await authQueries.findUserById(userId)
  if (!user) {
    throw createError({ statusCode: 404, message: 'User not found' })
  }

  const memberships = await authQueries.findUserMemberships(userId)

  return { user, memberships }
}

// ─── Session expiry sweep (for pg_cron) ──────────────────────────────────────

/**
 * Delete all expired sessions. Intended to be called by pg_cron.
 * @returns {Promise<number>} number of deleted sessions
 */
export async function sweepExpiredSessions() {
  return authQueries.sweepExpiredSessions()
}
