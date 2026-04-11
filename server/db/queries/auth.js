import { sql, sqlSession } from '../index.js'

// ─── User lookups ────────────────────────────────────────────────────────────

/**
 * Find a user by phone number.
 * @param {string} phone
 * @returns {Promise<Object|undefined>}
 */
export async function findUserByPhone(phone) {
  const [user] = await sql`
    SELECT id, name, phone, email, photo, password_hash, is_super_admin,
           created_at, updated_at
    FROM auth.users
    WHERE phone = ${phone}
    LIMIT 1
  `
  return user
}

/**
 * Find a user by email.
 * @param {string} email
 * @returns {Promise<Object|undefined>}
 */
export async function findUserByEmail(email) {
  const [user] = await sql`
    SELECT id, name, phone, email, photo, password_hash, is_super_admin,
           created_at, updated_at
    FROM auth.users
    WHERE email = ${email}
    LIMIT 1
  `
  return user
}

/**
 * Find a user by ID.
 * @param {string} userId
 * @returns {Promise<Object|undefined>}
 */
export async function findUserById(userId) {
  const [user] = await sql`
    SELECT id, name, phone, email, photo, is_super_admin,
           created_at, updated_at
    FROM auth.users
    WHERE id = ${userId}
    LIMIT 1
  `
  return user
}

// ─── Password operations (pgcrypto) ─────────────────────────────────────────

/**
 * Set or update a user's password hash using pgcrypto crypt + gen_salt.
 * @param {string} userId
 * @param {string} plainPassword
 */
export async function setPasswordHash(userId, plainPassword) {
  await sql`
    UPDATE auth.users
    SET password_hash = crypt(${plainPassword}, gen_salt('bf')),
        updated_at = NOW()
    WHERE id = ${userId}
  `
}

/**
 * Verify a password against the stored hash using pgcrypto crypt().
 * Returns true if the password matches.
 * @param {string} userId
 * @param {string} plainPassword
 * @returns {Promise<boolean>}
 */
export async function verifyPassword(userId, plainPassword) {
  const [result] = await sql`
    SELECT (password_hash = crypt(${plainPassword}, password_hash)) AS valid
    FROM auth.users
    WHERE id = ${userId}
      AND password_hash IS NOT NULL
  `
  return result?.valid === true
}


// ─── OTP CRUD ────────────────────────────────────────────────────────────────

/**
 * Create an OTP record. Deletes any existing unused OTPs for the same phone first.
 * @param {string} phone
 * @param {string} code
 * @param {number} expiryMinutes
 * @returns {Promise<Object>}
 */
export async function createOtp(phone, code, expiryMinutes = 5) {
  // Remove previous unused OTPs for this phone
  await sql`
    DELETE FROM auth.otps
    WHERE phone = ${phone} AND used = FALSE
  `

  const [otp] = await sql`
    INSERT INTO auth.otps (phone, code, expires_at)
    VALUES (${phone}, ${code}, NOW() + ${expiryMinutes + ' minutes'}::interval)
    RETURNING id, phone, code, expires_at, used, created_at
  `
  return otp
}

/**
 * Find the latest valid (unused, not expired) OTP for a phone number.
 * @param {string} phone
 * @param {string} code
 * @returns {Promise<Object|undefined>}
 */
export async function findValidOtp(phone, code) {
  const [otp] = await sql`
    SELECT id, phone, code, expires_at, used
    FROM auth.otps
    WHERE phone = ${phone}
      AND code = ${code}
      AND used = FALSE
      AND expires_at > NOW()
    ORDER BY created_at DESC
    LIMIT 1
  `
  return otp
}

/**
 * Mark an OTP as used.
 * @param {string} otpId
 */
export async function markOtpUsed(otpId) {
  await sql`
    UPDATE auth.otps SET used = TRUE WHERE id = ${otpId}
  `
}

// ─── Session CRUD ────────────────────────────────────────────────────────────

/**
 * Create a new session record.
 * @param {Object} params
 * @param {string} params.userId
 * @param {string} params.token
 * @param {string} [params.ipAddress]
 * @param {string} [params.userAgent]
 * @param {boolean} [params.isShadow]
 * @param {string} [params.shadowAdminId]
 * @param {number} [params.expiryDays]
 * @returns {Promise<Object>}
 */
export async function createSession({ userId, token, ipAddress, userAgent, isShadow = false, shadowAdminId = null, expiryDays = 30 }) {
  const [session] = await sql`
    INSERT INTO auth.sessions (user_id, token, ip_address, user_agent, is_shadow, shadow_admin_id, expires_at)
    VALUES (
      ${userId},
      ${token},
      ${ipAddress || null},
      ${userAgent || null},
      ${isShadow},
      ${shadowAdminId},
      NOW() + ${expiryDays + ' days'}::interval
    )
    RETURNING id, user_id, token, is_shadow, shadow_admin_id, expires_at, last_seen, created_at
  `
  return session
}

/**
 * Find a session by token (not expired).
 * @param {string} token
 * @returns {Promise<Object|undefined>}
 */
export async function findSessionByToken(token) {
  const [session] = await sql`
    SELECT id, user_id, token, is_shadow, shadow_admin_id, expires_at, last_seen
    FROM auth.sessions
    WHERE token = ${token}
      AND expires_at > NOW()
    LIMIT 1
  `
  return session
}

/**
 * Invalidate (delete) a session by token.
 * @param {string} token
 */
export async function deleteSessionByToken(token) {
  await sql`
    DELETE FROM auth.sessions WHERE token = ${token}
  `
}

/**
 * Update lastSeen on a session.
 * @param {string} sessionId
 */
export async function updateSessionLastSeen(sessionId) {
  await sql`
    UPDATE auth.sessions SET last_seen = NOW() WHERE id = ${sessionId}
  `
}

/**
 * Delete expired sessions (for pg_cron sweep).
 * @returns {Promise<number>} number of deleted rows
 */
export async function sweepExpiredSessions() {
  const result = await sql`
    DELETE FROM auth.sessions WHERE expires_at <= NOW()
  `
  return result.count
}

// ─── Membership lookups ──────────────────────────────────────────────────────

/**
 * Find the active membership for a user in a specific company.
 * @param {string} userId
 * @param {string} companyId
 * @returns {Promise<Object|undefined>}
 */
export async function findMembership(userId, companyId) {
  const [membership] = await sql`
    SELECT id, user_id, company_id, role, permissions, enabled, deleted
    FROM auth.company_memberships
    WHERE user_id = ${userId}
      AND company_id = ${companyId}
      AND deleted = FALSE
    LIMIT 1
  `
  return membership
}

/**
 * Find all active memberships for a user.
 * @param {string} userId
 * @returns {Promise<Object[]>}
 */
export async function findUserMemberships(userId) {
  return sql`
    SELECT m.id, m.user_id, m.company_id, m.role, m.permissions, m.enabled,
           m.consents, c.name AS company_name
    FROM auth.company_memberships m
    JOIN app.companies c ON c.id = m.company_id
    WHERE m.user_id = ${userId}
      AND m.deleted = FALSE
      AND m.enabled = TRUE
  `
}

/**
 * Update the consents JSONB field on a membership.
 * Merges the new consent keys with existing ones.
 * @param {string} membershipId
 * @param {Object} consents — e.g. { client_terms: '2024-01-15T10:00:00Z' }
 * @returns {Promise<Object>}
 */
export async function updateMembershipConsents(membershipId, consents) {
  const [updated] = await sql`
    UPDATE auth.company_memberships
    SET consents = consents || ${sql.json(consents)},
        updated_at = NOW()
    WHERE id = ${membershipId}
      AND deleted = FALSE
    RETURNING id, consents
  `
  return updated
}
