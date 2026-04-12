import { describe, it, expect, vi, beforeEach } from 'vitest'
import fc from 'fast-check'

/**
 * Property 25: Subscription access control
 * Validates: Requirements 16.4
 *
 * For any subscription status, application access should be granted if and
 * only if the status is `active`, `trialing`, or `past_due`. All other
 * statuses should result in restricted access.
 */

// ─── Mocks ───────────────────────────────────────────────────────────────────

vi.mock('../db/queries/subscriptions.js', () => ({
  findSubscriptionByCompany: vi.fn(),
}))

// Stub Nuxt's createError as a global (used by enforceActiveSubscription)
vi.stubGlobal('createError', (opts) => {
  const err = new Error(opts.message)
  err.statusCode = opts.statusCode
  err.data = opts.data
  return err
})

const { findSubscriptionByCompany } = await import('../db/queries/subscriptions.js')
const { hasActiveSubscription, enforceActiveSubscription } = await import('./subscriptionService.js')

// ─── Arbitraries ─────────────────────────────────────────────────────────────

const ACTIVE_STATUSES = ['active', 'trialing', 'past_due']

const activeStatusArb = fc.constantFrom('active', 'trialing', 'past_due')
const inactiveStatusArb = fc.constantFrom('cancelled', 'expired', 'incomplete', 'unpaid')

// Random strings that are NOT in the active set
const randomNonActiveStatusArb = fc
  .string({ minLength: 1, maxLength: 30 })
  .filter((s) => !ACTIVE_STATUSES.includes(s))

const companyIdArb = fc.uuid()

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('Property 25: Subscription access control', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('active statuses (active, trialing, past_due) always grant access', async () => {
    await fc.assert(
      fc.asyncProperty(activeStatusArb, companyIdArb, async (status, companyId) => {
        findSubscriptionByCompany.mockResolvedValue({ status })
        const result = await hasActiveSubscription(companyId)
        expect(result).toBe(true)
      }),
      { numRuns: 200 },
    )
  })

  it('known inactive statuses (cancelled, expired, incomplete, unpaid) always deny access', async () => {
    await fc.assert(
      fc.asyncProperty(inactiveStatusArb, companyIdArb, async (status, companyId) => {
        findSubscriptionByCompany.mockResolvedValue({ status })
        const result = await hasActiveSubscription(companyId)
        expect(result).toBe(false)
      }),
      { numRuns: 200 },
    )
  })

  it('arbitrary string statuses NOT in the active set always deny access', async () => {
    await fc.assert(
      fc.asyncProperty(randomNonActiveStatusArb, companyIdArb, async (status, companyId) => {
        findSubscriptionByCompany.mockResolvedValue({ status })
        const result = await hasActiveSubscription(companyId)
        expect(result).toBe(false)
      }),
      { numRuns: 200 },
    )
  })

  it('null subscription (no subscription) always denies access', async () => {
    await fc.assert(
      fc.asyncProperty(companyIdArb, async (companyId) => {
        findSubscriptionByCompany.mockResolvedValue(null)
        const result = await hasActiveSubscription(companyId)
        expect(result).toBe(false)
      }),
      { numRuns: 50 },
    )
  })

  it('enforceActiveSubscription does NOT throw for active statuses', async () => {
    await fc.assert(
      fc.asyncProperty(activeStatusArb, companyIdArb, async (status, companyId) => {
        findSubscriptionByCompany.mockResolvedValue({ status })
        await expect(enforceActiveSubscription(companyId)).resolves.toBeUndefined()
      }),
      { numRuns: 200 },
    )
  })

  it('enforceActiveSubscription throws 403 for inactive statuses', async () => {
    await fc.assert(
      fc.asyncProperty(inactiveStatusArb, companyIdArb, async (status, companyId) => {
        findSubscriptionByCompany.mockResolvedValue({ status })
        try {
          await enforceActiveSubscription(companyId)
          expect.unreachable('Expected enforceActiveSubscription to throw')
        } catch (err) {
          expect(err.statusCode).toBe(403)
          expect(err.data.redirect).toBe('/settings/subscription')
        }
      }),
      { numRuns: 200 },
    )
  })

  it('same status always produces the same access result (deterministic)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.oneof(activeStatusArb, inactiveStatusArb, randomNonActiveStatusArb),
        companyIdArb,
        async (status, companyId) => {
          findSubscriptionByCompany.mockResolvedValue({ status })
          const result1 = await hasActiveSubscription(companyId)

          findSubscriptionByCompany.mockResolvedValue({ status })
          const result2 = await hasActiveSubscription(companyId)

          expect(result1).toBe(result2)
        },
      ),
      { numRuns: 200 },
    )
  })
})
