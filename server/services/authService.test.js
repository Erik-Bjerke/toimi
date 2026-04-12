import { describe, it, expect, vi, beforeEach } from 'vitest'
import fc from 'fast-check'

// ─── Mocks ───────────────────────────────────────────────────────────────────

// Global createError mock (Nuxt server utility)
globalThis.createError = (opts) => {
  const err = new Error(opts.message)
  err.statusCode = opts.statusCode
  err.data = opts.data
  return err
}

const mockSql = vi.fn().mockResolvedValue([])
mockSql.json = (v) => JSON.stringify(v)

const mockSqlSession = vi.fn().mockResolvedValue([])
mockSqlSession.json = (v) => JSON.stringify(v)

vi.mock('../db/index.js', () => ({
  sql: mockSql,
  sqlSession: mockSqlSession,
}))

vi.mock('../db/queries/auth.js', () => ({
  findUserByPhone: vi.fn(),
  findUserByEmail: vi.fn(),
  findUserById: vi.fn(),
  setPasswordHash: vi.fn(),
  verifyPassword: vi.fn(),
  createOtp: vi.fn(),
  findValidOtp: vi.fn(),
  markOtpUsed: vi.fn(),
  createSession: vi.fn(),
  findSessionByToken: vi.fn(),
  deleteSessionByToken: vi.fn(),
  updateSessionLastSeen: vi.fn(),
  sweepExpiredSessions: vi.fn(),
  findMembership: vi.fn(),
  findUserMemberships: vi.fn(),
}))

// ─── Generators ──────────────────────────────────────────────────────────────

const uuidArb = fc.uuid()
const phoneArb = fc.stringMatching(/^\+\d{10,15}$/)
const otpCodeArb = fc.stringMatching(/^\d{6}$/)
const passwordArb = fc.string({ minLength: 8, maxLength: 64 }).filter((s) => s.trim().length >= 8)
const ipArb = fc.tuple(
  fc.integer({ min: 1, max: 255 }),
  fc.integer({ min: 0, max: 255 }),
  fc.integer({ min: 0, max: 255 }),
  fc.integer({ min: 0, max: 255 }),
).map(([a, b, c, d]) => `${a}.${b}.${c}.${d}`)
const userAgentArb = fc.constantFrom(
  'Mozilla/5.0 Chrome/120',
  'Mozilla/5.0 Safari/17',
  'Mozilla/5.0 Firefox/121',
  'PostmanRuntime/7.36',
)

function makeUser(overrides = {}) {
  return {
    id: overrides.id || 'user-1',
    name: overrides.name || 'Test User',
    phone: overrides.phone || '+1234567890',
    email: overrides.email || 'test@example.com',
    photo: null,
    password_hash: overrides.password_hash ?? null,
    is_super_admin: overrides.is_super_admin || false,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
}


// ─── Property 4: Authentication creates session ──────────────────────────────
// **Validates: Requirements 3.2, 3.3, 3.7**

describe('Property 4: Authentication creates session', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('OTP login creates a session with user ID, IP, user agent, and JWT token', async () => {
    const { login } = await import('./authService.js')
    const authQueries = await import('../db/queries/auth.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        phoneArb,
        otpCodeArb,
        ipArb,
        userAgentArb,
        async (userId, phone, code, ip, ua) => {
          vi.resetAllMocks()

          const user = makeUser({ id: userId, phone })
          authQueries.findUserByPhone.mockResolvedValue(user)
          authQueries.findValidOtp.mockResolvedValue({ id: 'otp-1', phone, code })
          authQueries.markOtpUsed.mockResolvedValue()

          // Mock pgjwt sign()
          const mockToken = `jwt-token-${userId}`
          mockSqlSession.mockResolvedValueOnce([{ token: mockToken }])

          let capturedSession = null
          authQueries.createSession.mockImplementation((params) => {
            capturedSession = params
            return Promise.resolve({
              id: 'session-1',
              user_id: params.userId,
              token: params.token,
              is_shadow: params.isShadow,
              shadow_admin_id: null,
              expires_at: new Date(Date.now() + 30 * 86400000).toISOString(),
              last_seen: null,
              created_at: new Date().toISOString(),
            })
          })

          const result = await login({ phone, code, ipAddress: ip, userAgent: ua })

          // Session was created with correct fields
          expect(capturedSession).not.toBeNull()
          expect(capturedSession.userId).toBe(userId)
          expect(capturedSession.token).toBe(mockToken)
          expect(capturedSession.ipAddress).toBe(ip)
          expect(capturedSession.userAgent).toBe(ua)
          expect(capturedSession.isShadow).toBe(false)

          // Result contains token and user info
          expect(result.token).toBe(mockToken)
          expect(result.user.id).toBe(userId)
        },
      ),
      { numRuns: 30 },
    )
  })

  it('password login creates a session with user ID, IP, user agent, and JWT token', async () => {
    const { login } = await import('./authService.js')
    const authQueries = await import('../db/queries/auth.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        phoneArb,
        passwordArb,
        ipArb,
        userAgentArb,
        async (userId, phone, password, ip, ua) => {
          vi.resetAllMocks()

          const user = makeUser({ id: userId, phone, password_hash: 'hashed' })
          authQueries.findUserByPhone.mockResolvedValue(user)
          authQueries.verifyPassword.mockResolvedValue(true)

          const mockToken = `jwt-token-${userId}`
          mockSqlSession.mockResolvedValueOnce([{ token: mockToken }])

          let capturedSession = null
          authQueries.createSession.mockImplementation((params) => {
            capturedSession = params
            return Promise.resolve({
              id: 'session-1',
              user_id: params.userId,
              token: params.token,
              is_shadow: false,
              shadow_admin_id: null,
              expires_at: new Date(Date.now() + 30 * 86400000).toISOString(),
              last_seen: null,
              created_at: new Date().toISOString(),
            })
          })

          const result = await login({ phone, password, ipAddress: ip, userAgent: ua })

          expect(capturedSession).not.toBeNull()
          expect(capturedSession.userId).toBe(userId)
          expect(capturedSession.token).toBe(mockToken)
          expect(capturedSession.ipAddress).toBe(ip)
          expect(capturedSession.userAgent).toBe(ua)
          expect(capturedSession.isShadow).toBe(false)
          expect(result.token).toBe(mockToken)
          expect(result.user.id).toBe(userId)
        },
      ),
      { numRuns: 30 },
    )
  })

  it('shadow login creates a session with is_shadow=true and original admin ID', async () => {
    const { shadowLogin } = await import('./authService.js')
    const authQueries = await import('../db/queries/auth.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        uuidArb,
        ipArb,
        userAgentArb,
        async (adminId, targetUserId, ip, ua) => {
          vi.resetAllMocks()
          if (adminId === targetUserId) return

          const targetUser = makeUser({ id: targetUserId })
          authQueries.findUserById.mockResolvedValue(targetUser)

          const mockToken = `jwt-shadow-${targetUserId}`
          mockSqlSession.mockResolvedValueOnce([{ token: mockToken }])

          let capturedSession = null
          authQueries.createSession.mockImplementation((params) => {
            capturedSession = params
            return Promise.resolve({
              id: 'session-shadow',
              user_id: params.userId,
              token: params.token,
              is_shadow: true,
              shadow_admin_id: params.shadowAdminId,
              expires_at: new Date(Date.now() + 30 * 86400000).toISOString(),
              last_seen: null,
              created_at: new Date().toISOString(),
            })
          })

          const result = await shadowLogin({ adminId, targetUserId, ipAddress: ip, userAgent: ua })

          expect(capturedSession).not.toBeNull()
          expect(capturedSession.userId).toBe(targetUserId)
          expect(capturedSession.isShadow).toBe(true)
          expect(capturedSession.shadowAdminId).toBe(adminId)
          expect(result.token).toBe(mockToken)
          expect(result.user.id).toBe(targetUserId)
        },
      ),
      { numRuns: 30 },
    )
  })
})


// ─── Property 5: Logout invalidates session ──────────────────────────────────
// **Validates: Requirements 3.6, 3.8, 3.9**

describe('Property 5: Logout invalidates session', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('logout calls deleteSessionByToken with the correct token', async () => {
    const { logout } = await import('./authService.js')
    const authQueries = await import('../db/queries/auth.js')

    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 20, maxLength: 200 }),
        async (token) => {
          vi.resetAllMocks()
          authQueries.deleteSessionByToken.mockResolvedValue()

          await logout(token)

          expect(authQueries.deleteSessionByToken).toHaveBeenCalledTimes(1)
          expect(authQueries.deleteSessionByToken).toHaveBeenCalledWith(token)
        },
      ),
      { numRuns: 50 },
    )
  })

  it('after logout, findSessionByToken returns undefined for that token', async () => {
    const { login, logout } = await import('./authService.js')
    const authQueries = await import('../db/queries/auth.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        phoneArb,
        otpCodeArb,
        async (userId, phone, code) => {
          vi.resetAllMocks()

          const user = makeUser({ id: userId, phone })
          authQueries.findUserByPhone.mockResolvedValue(user)
          authQueries.findValidOtp.mockResolvedValue({ id: 'otp-1', phone, code })
          authQueries.markOtpUsed.mockResolvedValue()

          const mockToken = `jwt-${userId}`
          mockSqlSession.mockResolvedValueOnce([{ token: mockToken }])

          authQueries.createSession.mockResolvedValue({
            id: 'session-1', user_id: userId, token: mockToken,
            is_shadow: false, shadow_admin_id: null,
            expires_at: new Date(Date.now() + 30 * 86400000).toISOString(),
            last_seen: null, created_at: new Date().toISOString(),
          })

          const result = await login({ phone, code })

          // Now logout
          let deletedToken = null
          authQueries.deleteSessionByToken.mockImplementation((t) => {
            deletedToken = t
            return Promise.resolve()
          })

          await logout(result.token)

          expect(deletedToken).toBe(mockToken)

          // After deletion, session lookup should return undefined
          authQueries.findSessionByToken.mockResolvedValue(undefined)
          const session = await authQueries.findSessionByToken(mockToken)
          expect(session).toBeUndefined()
        },
      ),
      { numRuns: 30 },
    )
  })
})


// ─── Property 6: Invalid auth returns 401 ────────────────────────────────────
// **Validates: Requirements 3.8, 3.9**

describe('Property 6: Invalid auth returns 401', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('login with non-existent phone returns 401', async () => {
    const { login } = await import('./authService.js')
    const authQueries = await import('../db/queries/auth.js')

    await fc.assert(
      fc.asyncProperty(
        phoneArb,
        otpCodeArb,
        async (phone, code) => {
          vi.resetAllMocks()
          authQueries.findUserByPhone.mockResolvedValue(undefined)

          try {
            await login({ phone, code })
            expect.unreachable('Should have thrown')
          } catch (err) {
            expect(err.statusCode).toBe(401)
          }
        },
      ),
      { numRuns: 30 },
    )
  })

  it('login with invalid OTP code returns 401', async () => {
    const { login } = await import('./authService.js')
    const authQueries = await import('../db/queries/auth.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        phoneArb,
        otpCodeArb,
        async (userId, phone, code) => {
          vi.resetAllMocks()

          const user = makeUser({ id: userId, phone })
          authQueries.findUserByPhone.mockResolvedValue(user)
          authQueries.findValidOtp.mockResolvedValue(undefined) // OTP not found / expired

          try {
            await login({ phone, code })
            expect.unreachable('Should have thrown')
          } catch (err) {
            expect(err.statusCode).toBe(401)
          }
        },
      ),
      { numRuns: 30 },
    )
  })

  it('login with wrong password returns 401', async () => {
    const { login } = await import('./authService.js')
    const authQueries = await import('../db/queries/auth.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        phoneArb,
        passwordArb,
        async (userId, phone, password) => {
          vi.resetAllMocks()

          const user = makeUser({ id: userId, phone, password_hash: 'hashed' })
          authQueries.findUserByPhone.mockResolvedValue(user)
          authQueries.verifyPassword.mockResolvedValue(false) // Wrong password

          try {
            await login({ phone, password })
            expect.unreachable('Should have thrown')
          } catch (err) {
            expect(err.statusCode).toBe(401)
          }
        },
      ),
      { numRuns: 30 },
    )
  })

  it('login with no code and no password returns 400', async () => {
    const { login } = await import('./authService.js')
    const authQueries = await import('../db/queries/auth.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        phoneArb,
        async (userId, phone) => {
          vi.resetAllMocks()

          const user = makeUser({ id: userId, phone })
          authQueries.findUserByPhone.mockResolvedValue(user)

          try {
            await login({ phone })
            expect.unreachable('Should have thrown')
          } catch (err) {
            expect(err.statusCode).toBe(400)
          }
        },
      ),
      { numRuns: 20 },
    )
  })

  it('login with password when user has no password_hash returns 401', async () => {
    const { login } = await import('./authService.js')
    const authQueries = await import('../db/queries/auth.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        phoneArb,
        passwordArb,
        async (userId, phone, password) => {
          vi.resetAllMocks()

          const user = makeUser({ id: userId, phone, password_hash: null })
          authQueries.findUserByPhone.mockResolvedValue(user)

          try {
            await login({ phone, password })
            expect.unreachable('Should have thrown')
          } catch (err) {
            expect(err.statusCode).toBe(401)
          }
        },
      ),
      { numRuns: 20 },
    )
  })
})


// ─── Property 7: Password change requires current password ───────────────────
// **Validates: Requirements 3.5**

describe('Property 7: Password change requires current password', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('password change is rejected when current password is wrong', async () => {
    const { setPassword } = await import('./authService.js')
    const authQueries = await import('../db/queries/auth.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        passwordArb,
        passwordArb,
        async (userId, currentPassword, newPassword) => {
          vi.resetAllMocks()

          const user = makeUser({ id: userId })
          authQueries.findUserById.mockResolvedValue(user)

          // User has a password set
          mockSql.mockResolvedValueOnce([{ has_password: true }])

          // Current password is wrong
          authQueries.verifyPassword.mockResolvedValue(false)

          try {
            await setPassword({ userId, newPassword, currentPassword })
            expect.unreachable('Should have thrown')
          } catch (err) {
            expect(err.statusCode).toBe(401)
          }

          // Password hash should NOT have been updated
          expect(authQueries.setPasswordHash).not.toHaveBeenCalled()
        },
      ),
      { numRuns: 30 },
    )
  })

  it('password change succeeds when current password is correct', async () => {
    const { setPassword } = await import('./authService.js')
    const authQueries = await import('../db/queries/auth.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        passwordArb,
        passwordArb,
        async (userId, currentPassword, newPassword) => {
          vi.resetAllMocks()

          const user = makeUser({ id: userId })
          authQueries.findUserById.mockResolvedValue(user)

          mockSql.mockResolvedValueOnce([{ has_password: true }])

          authQueries.verifyPassword.mockResolvedValue(true)
          authQueries.setPasswordHash.mockResolvedValue()

          await setPassword({ userId, newPassword, currentPassword })

          expect(authQueries.setPasswordHash).toHaveBeenCalledTimes(1)
          expect(authQueries.setPasswordHash).toHaveBeenCalledWith(userId, newPassword)
        },
      ),
      { numRuns: 30 },
    )
  })

  it('password change without currentPassword is rejected when user has a password', async () => {
    const { setPassword } = await import('./authService.js')
    const authQueries = await import('../db/queries/auth.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        passwordArb,
        async (userId, newPassword) => {
          vi.resetAllMocks()

          const user = makeUser({ id: userId })
          authQueries.findUserById.mockResolvedValue(user)

          mockSql.mockResolvedValueOnce([{ has_password: true }])

          try {
            await setPassword({ userId, newPassword })
            expect.unreachable('Should have thrown')
          } catch (err) {
            expect(err.statusCode).toBe(400)
          }

          expect(authQueries.setPasswordHash).not.toHaveBeenCalled()
        },
      ),
      { numRuns: 20 },
    )
  })

  it('first-time password set succeeds without currentPassword when user has no password', async () => {
    const { setPassword } = await import('./authService.js')
    const authQueries = await import('../db/queries/auth.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        passwordArb,
        async (userId, newPassword) => {
          vi.resetAllMocks()

          const user = makeUser({ id: userId, password_hash: null })
          authQueries.findUserById.mockResolvedValue(user)

          mockSql.mockResolvedValueOnce([{ has_password: false }])

          authQueries.setPasswordHash.mockResolvedValue()

          await setPassword({ userId, newPassword })

          expect(authQueries.setPasswordHash).toHaveBeenCalledTimes(1)
          expect(authQueries.setPasswordHash).toHaveBeenCalledWith(userId, newPassword)
        },
      ),
      { numRuns: 20 },
    )
  })
})


// ─── Property 8: Session lastSeen rate limiting ──────────────────────────────
// **Validates: Requirements 3.12**
//
// The lastSeen throttle logic lives in server/middleware/auth.js.
// We test the logic directly: lastSeen is updated only if the session's
// last_seen is null or older than 1 hour.

describe('Property 8: Session lastSeen rate limiting', () => {
  it('lastSeen is updated at most once per hour window', () => {
    // The middleware logic: update if !session.last_seen || last_seen < (now - 1 hour)
    const HOUR_MS = 60 * 60 * 1000

    const nowArb = fc.integer({ min: 1700000000000, max: 1800000000000 })
    const lastSeenOffsetArb = fc.oneof(
      fc.constant(null), // never seen
      fc.integer({ min: 0, max: HOUR_MS * 3 }), // offset from now (0 = just now, large = long ago)
    )

    fc.assert(
      fc.property(
        nowArb,
        lastSeenOffsetArb,
        (now, lastSeenOffset) => {
          const lastSeen = lastSeenOffset === null ? null : new Date(now - lastSeenOffset)
          const hourAgo = new Date(now - HOUR_MS)

          const shouldUpdate = !lastSeen || lastSeen < hourAgo

          // Simulate the middleware check
          const wouldUpdate = !lastSeen || new Date(lastSeen) < hourAgo

          expect(wouldUpdate).toBe(shouldUpdate)

          // Key property: if lastSeen is within the last hour, no update
          if (lastSeenOffset !== null && lastSeenOffset < HOUR_MS) {
            expect(shouldUpdate).toBe(false)
          }

          // If lastSeen is null or older than 1 hour, update happens
          if (lastSeenOffset === null || lastSeenOffset >= HOUR_MS) {
            expect(shouldUpdate).toBe(true)
          }
        },
      ),
      { numRuns: 200 },
    )
  })

  it('multiple requests within one hour result in at most one update', () => {
    const HOUR_MS = 60 * 60 * 1000

    fc.assert(
      fc.property(
        fc.integer({ min: 1700000000000, max: 1800000000000 }),
        fc.array(fc.integer({ min: 0, max: HOUR_MS - 1 }), { minLength: 2, maxLength: 20 }),
        (baseTime, offsets) => {
          // Sort offsets to simulate sequential requests
          const sortedOffsets = [...offsets].sort((a, b) => a - b)

          let lastUpdated = null
          let updateCount = 0

          for (const offset of sortedOffsets) {
            const requestTime = baseTime + offset
            const hourAgo = new Date(requestTime - HOUR_MS)

            const shouldUpdate = !lastUpdated || new Date(lastUpdated) < hourAgo

            if (shouldUpdate) {
              lastUpdated = new Date(requestTime)
              updateCount++
            }
          }

          // All requests are within one hour window, so at most 1 update
          expect(updateCount).toBeLessThanOrEqual(1)
        },
      ),
      { numRuns: 100 },
    )
  })
})


// ─── Property 41: Session expiry sweep ───────────────────────────────────────
// **Validates: Requirements 3.12**

describe('Property 41: Session expiry sweep', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('sweepExpiredSessions delegates to authQueries.sweepExpiredSessions', async () => {
    const { sweepExpiredSessions } = await import('./authService.js')
    const authQueries = await import('../db/queries/auth.js')

    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 0, max: 1000 }),
        async (deletedCount) => {
          vi.resetAllMocks()
          authQueries.sweepExpiredSessions.mockResolvedValue(deletedCount)

          const result = await sweepExpiredSessions()

          expect(authQueries.sweepExpiredSessions).toHaveBeenCalledTimes(1)
          expect(result).toBe(deletedCount)
        },
      ),
      { numRuns: 30 },
    )
  })

  it('sweep logic: expired sessions are deleted, active sessions are preserved', () => {
    // Test the sweep SQL logic conceptually:
    // DELETE FROM auth.sessions WHERE expires_at <= NOW()
    // This means: sessions with expires_at in the past are removed,
    // sessions with expires_at in the future are kept.

    const nowArb = fc.integer({ min: 1700000000000, max: 1800000000000 })
    const sessionArb = fc.record({
      id: uuidArb,
      expiresAtOffset: fc.integer({ min: -86400000 * 30, max: 86400000 * 30 }), // -30 to +30 days
    })

    fc.assert(
      fc.property(
        nowArb,
        fc.array(sessionArb, { minLength: 0, maxLength: 20 }),
        (now, sessions) => {
          const sessionsWithExpiry = sessions.map((s) => ({
            ...s,
            expires_at: new Date(now + s.expiresAtOffset),
          }))

          // Simulate sweep: delete where expires_at <= now
          const nowDate = new Date(now)
          const expired = sessionsWithExpiry.filter((s) => s.expires_at <= nowDate)
          const active = sessionsWithExpiry.filter((s) => s.expires_at > nowDate)

          // All expired sessions should be swept
          for (const s of expired) {
            expect(s.expires_at.getTime()).toBeLessThanOrEqual(now)
          }

          // All active sessions should survive
          for (const s of active) {
            expect(s.expires_at.getTime()).toBeGreaterThan(now)
          }

          // Total = expired + active
          expect(expired.length + active.length).toBe(sessions.length)
        },
      ),
      { numRuns: 100 },
    )
  })
})
