import { describe, it, expect } from 'vitest'
import fc from 'fast-check'

/**
 * Property tests for multi-company membership and consent.
 *
 * Property 9 — Multi-company membership uniqueness
 * Property 35 — Consent round-trip
 *
 * Validates: Requirements 4.8, 24.3
 */

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const VALID_ROLES = ['admin', 'staff', 'client', 'guest']
const VALID_CONSENT_TYPES = ['client_terms', 'staff_terms']
const CONSENT_SKIP_ROLES = ['admin', 'super_admin']
const CONSENT_REDIRECT_PATHS = ['/sign-in', '/agree-terms', '/agree-staff-terms', '/sign-up']

// ---------------------------------------------------------------------------
// fast-check arbitraries
// ---------------------------------------------------------------------------
const roleArb = fc.constantFrom(...VALID_ROLES)
const consentTypeArb = fc.constantFrom(...VALID_CONSENT_TYPES)
const userIdArb = fc.uuid()
const companyIdArb = fc.uuid()
const timestampArb = fc.integer({ min: 1577836800000, max: 1924991999000 })
  .map((ms) => new Date(ms).toISOString())

/**
 * Arbitrary for a single membership record.
 */
const membershipArb = fc.record({
  id: fc.uuid(),
  user_id: userIdArb,
  company_id: companyIdArb,
  role: roleArb,
  consents: fc.constantFrom({}, { client_terms: '2024-01-01T00:00:00Z' }, { staff_terms: '2024-01-01T00:00:00Z' }),
  enabled: fc.boolean(),
  deleted: fc.constant(false),
})

// ---------------------------------------------------------------------------
// Pure logic: Membership uniqueness validation
// ---------------------------------------------------------------------------

/**
 * Validate that a list of memberships has at most one entry per (user_id, company_id) pair.
 * Mirrors the UNIQUE(user_id, company_id) constraint on auth.company_memberships.
 * @param {Array<{ user_id: string, company_id: string }>} memberships
 * @returns {{ valid: boolean, duplicates: string[] }}
 */
function validateMembershipUniqueness(memberships) {
  const seen = new Set()
  const duplicates = []
  for (const m of memberships) {
    const key = `${m.user_id}::${m.company_id}`
    if (seen.has(key)) {
      duplicates.push(key)
    }
    seen.add(key)
  }
  return { valid: duplicates.length === 0, duplicates }
}

/**
 * Validate that each membership has exactly one role from the valid set.
 * @param {{ role: string }} membership
 * @returns {boolean}
 */
function isValidRole(membership) {
  return VALID_ROLES.includes(membership.role)
}

// ---------------------------------------------------------------------------
// Pure logic: Consent round-trip
// ---------------------------------------------------------------------------

/**
 * Merge new consents into existing consents (mirrors PostgreSQL `consents || new_consents`).
 * @param {Object} existing — current consents JSONB
 * @param {Object} incoming — new consent entries to merge
 * @returns {Object} merged consents
 */
function mergeConsents(existing, incoming) {
  return { ...existing, ...incoming }
}

/**
 * Accept a consent type — creates the consent entry with a timestamp.
 * Mirrors the server/api/auth/consent.post.js logic.
 * @param {string} consentType
 * @returns {{ valid: boolean, consents: Object | null, error?: string }}
 */
function acceptConsent(consentType) {
  if (!VALID_CONSENT_TYPES.includes(consentType)) {
    return { valid: false, consents: null, error: 'Invalid consent type' }
  }
  return { valid: true, consents: { [consentType]: new Date().toISOString() } }
}

/**
 * Check if a user needs consent redirect based on role and consents.
 * Mirrors app/middleware/consent.js logic.
 * @param {{ role: string, consents: Object }} membership
 * @param {string} path — current route path
 * @returns {{ redirect: boolean, to?: string }}
 */
function checkConsentRedirect(membership, path) {
  // Skip for consent/auth pages
  if (CONSENT_REDIRECT_PATHS.includes(path)) {
    return { redirect: false }
  }

  // Admins and super_admins skip consent
  if (CONSENT_SKIP_ROLES.includes(membership.role)) {
    return { redirect: false }
  }

  const consents = membership.consents || {}

  // Client or guest: check client_terms
  if ((membership.role === 'client' || membership.role === 'guest') && !consents.client_terms) {
    return { redirect: true, to: '/agree-terms' }
  }

  // Staff: check staff_terms
  if (membership.role === 'staff' && !consents.staff_terms) {
    return { redirect: true, to: '/agree-staff-terms' }
  }

  return { redirect: false }
}

// ===========================================================================
// Property 9: Multi-company membership uniqueness
// Validates: Requirement 4.8
// ===========================================================================
describe('Property 9: Multi-company membership uniqueness', () => {
  it('a user can hold memberships in multiple different companies', () => {
    /**
     * **Validates: Requirements 4.8**
     * For any user and N distinct companies, creating one membership per company
     * should produce N valid, unique memberships.
     */
    fc.assert(
      fc.property(
        userIdArb,
        fc.uniqueArray(companyIdArb, { minLength: 1, maxLength: 10 }),
        roleArb,
        (userId, companyIds, role) => {
          const memberships = companyIds.map((companyId) => ({
            user_id: userId,
            company_id: companyId,
            role,
          }))

          const result = validateMembershipUniqueness(memberships)
          expect(result.valid).toBe(true)
          expect(memberships.length).toBe(companyIds.length)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('a user cannot have more than one membership in the same company', () => {
    /**
     * **Validates: Requirements 4.8**
     * For any user and company, inserting two memberships for the same pair
     * should be detected as a uniqueness violation.
     */
    fc.assert(
      fc.property(userIdArb, companyIdArb, roleArb, roleArb, (userId, companyId, role1, role2) => {
        const memberships = [
          { user_id: userId, company_id: companyId, role: role1 },
          { user_id: userId, company_id: companyId, role: role2 },
        ]

        const result = validateMembershipUniqueness(memberships)
        expect(result.valid).toBe(false)
        expect(result.duplicates.length).toBe(1)
      }),
      { numRuns: 200 },
    )
  })

  it('each membership has exactly one role from the valid set', () => {
    /**
     * **Validates: Requirements 4.8**
     * For any membership, the role must be one of: admin, staff, client, guest.
     */
    fc.assert(
      fc.property(membershipArb, (membership) => {
        expect(isValidRole(membership)).toBe(true)
        expect(typeof membership.role).toBe('string')
        // Exactly one role — the role field is a single string, not an array
        expect(VALID_ROLES.filter((r) => r === membership.role).length).toBe(1)
      }),
      { numRuns: 200 },
    )
  })

  it('different users can hold memberships in the same company without conflict', () => {
    /**
     * **Validates: Requirements 4.8**
     * For any N distinct users and a single company, each user having one membership
     * should not violate uniqueness.
     */
    fc.assert(
      fc.property(
        fc.uniqueArray(userIdArb, { minLength: 1, maxLength: 10 }),
        companyIdArb,
        (userIds, companyId) => {
          const memberships = userIds.map((userId) => ({
            user_id: userId,
            company_id: companyId,
            role: VALID_ROLES[Math.floor(Math.random() * VALID_ROLES.length)],
          }))

          const result = validateMembershipUniqueness(memberships)
          expect(result.valid).toBe(true)
        },
      ),
      { numRuns: 200 },
    )
  })
})

// ===========================================================================
// Property 35: Consent round-trip
// Validates: Requirement 24.3
// ===========================================================================
describe('Property 35: Consent round-trip', () => {
  it('accepting a consent type updates the consents object with a timestamp', () => {
    /**
     * **Validates: Requirements 24.3**
     * For any valid consent type, accepting it should produce a consents object
     * with that type as a key and an ISO timestamp as the value.
     */
    fc.assert(
      fc.property(consentTypeArb, (consentType) => {
        const result = acceptConsent(consentType)
        expect(result.valid).toBe(true)
        expect(result.consents).not.toBeNull()
        expect(result.consents[consentType]).toBeDefined()
        // Value should be a valid ISO date string
        expect(new Date(result.consents[consentType]).toISOString()).toBe(result.consents[consentType])
      }),
      { numRuns: 100 },
    )
  })

  it('consent middleware correctly redirects based on missing consents', () => {
    /**
     * **Validates: Requirements 24.3**
     * For any role and consent state, the middleware should redirect
     * client/guest without client_terms and staff without staff_terms.
     */
    fc.assert(
      fc.property(
        roleArb,
        fc.record({
          client_terms: fc.option(timestampArb, { nil: undefined }),
          staff_terms: fc.option(timestampArb, { nil: undefined }),
        }),
        (role, consents) => {
          // Clean undefined values to match real JSONB behavior
          const cleanConsents = {}
          if (consents.client_terms) cleanConsents.client_terms = consents.client_terms
          if (consents.staff_terms) cleanConsents.staff_terms = consents.staff_terms

          const membership = { role, consents: cleanConsents }
          const result = checkConsentRedirect(membership, '/bookings')

          if (role === 'admin') {
            // Admin skips consent
            expect(result.redirect).toBe(false)
          } else if ((role === 'client' || role === 'guest') && !cleanConsents.client_terms) {
            expect(result.redirect).toBe(true)
            expect(result.to).toBe('/agree-terms')
          } else if (role === 'staff' && !cleanConsents.staff_terms) {
            expect(result.redirect).toBe(true)
            expect(result.to).toBe('/agree-staff-terms')
          } else {
            expect(result.redirect).toBe(false)
          }
        },
      ),
      { numRuns: 200 },
    )
  })

  it('consent merging preserves existing consents', () => {
    /**
     * **Validates: Requirements 24.3**
     * For any existing consents and new consent entry, merging should
     * preserve all existing keys and add/overwrite the new ones.
     */
    fc.assert(
      fc.property(
        fc.dictionary(consentTypeArb, timestampArb, { minKeys: 0, maxKeys: 2 }),
        consentTypeArb,
        timestampArb,
        (existing, newType, newTimestamp) => {
          const incoming = { [newType]: newTimestamp }
          const merged = mergeConsents(existing, incoming)

          // New consent is present
          expect(merged[newType]).toBe(newTimestamp)

          // All existing keys that weren't overwritten are preserved
          for (const [key, value] of Object.entries(existing)) {
            if (key !== newType) {
              expect(merged[key]).toBe(value)
            }
          }

          // Merged has at least as many keys as existing
          expect(Object.keys(merged).length).toBeGreaterThanOrEqual(Object.keys(existing).length)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('only valid consent types are accepted', () => {
    /**
     * **Validates: Requirements 24.3**
     * For any arbitrary string, acceptConsent should reject strings
     * that are not in the valid consent types set.
     */
    fc.assert(
      fc.property(
        fc.string({ minLength: 1, maxLength: 30 }).filter((s) => !VALID_CONSENT_TYPES.includes(s)),
        (invalidType) => {
          const result = acceptConsent(invalidType)
          expect(result.valid).toBe(false)
          expect(result.consents).toBeNull()
          expect(result.error).toBeDefined()
        },
      ),
      { numRuns: 100 },
    )
  })

  it('admin and super_admin roles skip consent checks', () => {
    /**
     * **Validates: Requirements 24.3**
     * For any consent state and any non-skip path, admin and super_admin
     * should never be redirected for consent.
     */
    fc.assert(
      fc.property(
        fc.constantFrom('admin', 'super_admin'),
        fc.record({
          client_terms: fc.option(timestampArb, { nil: undefined }),
          staff_terms: fc.option(timestampArb, { nil: undefined }),
        }),
        fc.constantFrom('/bookings', '/clients', '/staff', '/settings/company', '/profile'),
        (role, consents, path) => {
          const cleanConsents = {}
          if (consents.client_terms) cleanConsents.client_terms = consents.client_terms
          if (consents.staff_terms) cleanConsents.staff_terms = consents.staff_terms

          const membership = { role, consents: cleanConsents }
          const result = checkConsentRedirect(membership, path)
          expect(result.redirect).toBe(false)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('consent pages themselves are never redirected', () => {
    /**
     * **Validates: Requirements 24.3**
     * For any role and consent state, navigating to consent/auth pages
     * should never trigger a redirect (avoids infinite redirect loops).
     */
    fc.assert(
      fc.property(
        fc.constantFrom(...VALID_ROLES, 'super_admin'),
        fc.constantFrom(...CONSENT_REDIRECT_PATHS),
        (role, path) => {
          const membership = { role, consents: {} }
          const result = checkConsentRedirect(membership, path)
          expect(result.redirect).toBe(false)
        },
      ),
      { numRuns: 100 },
    )
  })
})
