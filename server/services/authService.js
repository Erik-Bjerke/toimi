import { sql, sqlSession } from '../db/index.js'
import * as authQueries from '../db/queries/auth.js'
import * as companyQueries from '../db/queries/companies.js'
import * as membershipQueries from '../db/queries/memberships.js'
import { getGateway } from '../gateways/gatewayRegistry.js'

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
export async function login({ identifier, password, ipAddress, userAgent }) {
  // Resolve user by email or phone
  const isEmail = identifier.includes('@')
  const user = isEmail
    ? await authQueries.findUserByEmail(identifier)
    : await authQueries.findUserByPhone(identifier)

  if (!user) {
    throw createError({ statusCode: 401, message: 'Invalid credentials' })
  }

  if (!password) {
    throw createError({ statusCode: 400, message: 'Password is required' })
  }

  if (!user.password_hash) {
    throw createError({ statusCode: 401, message: 'No password set for this account. Please reset your password.' })
  }

  const valid = await authQueries.verifyPassword(user.id, password)
  if (!valid) {
    throw createError({ statusCode: 401, message: 'Invalid credentials' })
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


// ─── Signup ──────────────────────────────────────────────────────────────────

/**
 * Begin signup by sending an OTP to the phone number.
 * Unlike requestOtp (login), this does NOT require the user to already exist.
 * @param {string} phone
 * @returns {Promise<{ code: string }>}
 */
export async function signupStart(phone) {
  const code = generateOtpCode()
  await authQueries.createOtp(phone, code, OTP_EXPIRY_MINUTES)

  // TODO: Send OTP via SMS/email gateway
  return { code }
}

/**
 * Create a new company with the signing-up user as admin.
 * Verifies OTP, creates user (if new), creates company, creates admin membership,
 * and creates a Payment_Gateway customer for the company.
 *
 * @param {Object} params
 * @param {string} params.phone
 * @param {string} params.code - OTP code
 * @param {string} params.name - User's name
 * @param {string} [params.email]
 * @param {string} params.companyName
 * @param {string} [params.address]
 * @param {string} [params.city]
 * @param {string} [params.postcode]
 * @param {string} [params.businessType]
 * @returns {Promise<{ user: Object, company: Object, membership: Object }>}
 */
export async function signupCompany({ phone, code, name, email, password, companyName, address, city, postcode, businessType }) {
  // 1. Verify OTP
  await verifyOtp(phone, code)

  // 2. Find or create user
  const user = await findOrCreateUser({ phone, name, email })

  // 3. Set password for the user
  await authQueries.setPasswordHash(user.id, password)

  // 3. Create company
  const company = await companyQueries.createCompany({
    name: companyName,
    address,
    city,
    postcode,
    business_type: businessType,
  })

  // 4. Create Payment_Gateway customer for the company
  try {
    const gateway = getGateway()
    const customer = await gateway.createCustomer({
      email: email || `${phone}@placeholder.local`,
      name: companyName,
      metadata: { company_id: company.id },
    })
    await companyQueries.updateCompany(company.id, {
      gateway_customer_id: customer.id,
    })
    company.gateway_customer_id = customer.id
  } catch {
    // Payment gateway may not be configured yet — continue without it
  }

  // 5. Create admin membership
  const membership = await membershipQueries.createMembership({
    user_id: user.id,
    company_id: company.id,
    role: 'admin',
  })

  // 6. Initialize default workdays for the company
  await companyQueries.upsertCompanyWorkdays(company.id, {})

  return { user, company, membership }
}

/**
 * Accept an invitation and join an existing company.
 * Verifies OTP, creates user (if new), and creates the membership
 * from the invitation record.
 *
 * @param {Object} params
 * @param {string} params.phone
 * @param {string} params.code - OTP code
 * @param {string} params.name - User's name
 * @param {string} [params.email]
 * @param {string} params.invitationId - Membership ID of the pending invitation
 * @returns {Promise<{ user: Object, membership: Object }>}
 */
export async function signupJoin({ phone, code, name, email, password, invitationId }) {
  // 1. Verify OTP
  await verifyOtp(phone, code)

  // 2. Find the invitation membership
  const invitation = await membershipQueries.findMembershipById(invitationId)
  if (!invitation) {
    throw createError({ statusCode: 404, message: 'Invitation not found' })
  }
  if (invitation.deleted) {
    throw createError({ statusCode: 410, message: 'Invitation has been revoked' })
  }

  // 3. Find or create user
  const user = await findOrCreateUser({ phone, name, email })

  // 4. Set password for the user
  await authQueries.setPasswordHash(user.id, password)

  // 5. Check if user already has an active membership in this company
  const existing = await membershipQueries.findActiveMembership(user.id, invitation.company_id)
  if (existing) {
    throw createError({ statusCode: 409, message: 'User already has a membership in this company' })
  }

  // 6. Create membership with the role from the invitation
  const membership = await membershipQueries.createMembership({
    user_id: user.id,
    company_id: invitation.company_id,
    role: invitation.role || 'client',
  })

  return { user, membership }
}

/**
 * Set up payment for a company during signup.
 * Creates a SetupIntent via the Payment_Gateway so the client can collect
 * a payment method.
 *
 * @param {string} companyId
 * @returns {Promise<{ clientSecret: string, setupIntentId: string }>}
 */
export async function signupPaymentSetup(companyId) {
  const company = await companyQueries.findCompanyById(companyId)
  if (!company) {
    throw createError({ statusCode: 404, message: 'Company not found' })
  }

  if (!company.gateway_customer_id) {
    throw createError({ statusCode: 400, message: 'Company has no payment gateway customer. Create the company first.' })
  }

  const gateway = getGateway()
  const setupIntent = await gateway.createSetupIntent({
    customerId: company.gateway_customer_id,
  })

  return {
    clientSecret: setupIntent.clientSecret,
    setupIntentId: setupIntent.id,
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Find an existing user by phone or create a new one.
 * @param {Object} params
 * @param {string} params.phone
 * @param {string} params.name
 * @param {string} [params.email]
 * @returns {Promise<Object>}
 */
async function findOrCreateUser({ phone, name, email }) {
  const existing = await authQueries.findUserByPhone(phone)
  if (existing) {
    return existing
  }

  // Create new user
  const [user] = await sql`
    INSERT INTO auth.users (name, phone, email)
    VALUES (${name}, ${phone}, ${email || null})
    RETURNING id, name, phone, email, photo, is_super_admin, created_at, updated_at
  `
  return user
}
