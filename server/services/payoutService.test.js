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

vi.mock('../db/queries/payouts.js', () => ({
  findEligibleSessions: vi.fn(),
  createPayout: vi.fn(),
  createPayoutItem: vi.fn(),
  updatePayoutStatus: vi.fn(),
}))

vi.mock('../db/queries/companies.js', () => ({
  findCompanyById: vi.fn(),
}))

vi.mock('../gateways/gatewayRegistry.js', () => ({
  getGateway: vi.fn(),
}))

vi.mock('../db/index.js', () => ({
  sql: vi.fn(),
}))

// ─── Generators ──────────────────────────────────────────────────────────────

const sessionArb = fc.record({
  id: fc.uuid(),
  service_name: fc.string({ minLength: 1, maxLength: 30 }),
  price: fc.integer({ min: 1, max: 100000 }),
  fee: fc.integer({ min: 0, max: 10000 }),
  app_fee: fc.integer({ min: 0, max: 10000 }),
  gateway_fee: fc.integer({ min: 0, max: 10000 }),
})

const sessionsArb = fc.array(sessionArb, { minLength: 1, maxLength: 20 })

// ─── Property 24: Payout amount invariant ────────────────────────────────────
// **Validates: Requirements 15.1, 15.4**

describe('Property 24: Payout amount invariant', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('calculatePayout: netAmount equals totalPrice minus totalFees, and totals equal sums of session values', async () => {
    const { calculatePayout } = await import('./payoutService.js')
    const payoutQueries = await import('../db/queries/payouts.js')

    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        sessionsArb,
        async (companyId, sessions) => {
          vi.resetAllMocks()

          payoutQueries.findEligibleSessions.mockResolvedValue(sessions)

          const expectedTotalPrice = sessions.reduce((sum, s) => sum + s.price, 0)
          const expectedTotalFees = sessions.reduce(
            (sum, s) => sum + s.fee + s.app_fee + s.gateway_fee,
            0,
          )
          const expectedNet = expectedTotalPrice - expectedTotalFees

          const result = await calculatePayout(companyId)

          expect(result.totalPrice).toBe(expectedTotalPrice)
          expect(result.totalFees).toBe(expectedTotalFees)
          expect(result.netAmount).toBe(expectedNet)
          expect(result.netAmount).toBe(result.totalPrice - result.totalFees)
        },
      ),
      { numRuns: 50 },
    )
  })

  it('createPayout: payout amount equals sum of line item nets, and each item net equals price minus fees', async () => {
    const { createPayout } = await import('./payoutService.js')
    const payoutQueries = await import('../db/queries/payouts.js')
    const companyQueries = await import('../db/queries/companies.js')
    const gatewayRegistry = await import('../gateways/gatewayRegistry.js')
    const dbModule = await import('../db/index.js')

    await fc.assert(
      fc.asyncProperty(
        fc.uuid(),
        sessionsArb,
        async (companyId, sessions) => {
          vi.resetAllMocks()

          // Mock company lookup
          companyQueries.findCompanyById.mockResolvedValue({
            id: companyId,
            gateway_account_id: 'acct_test',
          })

          // Mock eligible sessions
          payoutQueries.findEligibleSessions.mockResolvedValue(sessions)

          // Capture payout creation args
          payoutQueries.createPayout.mockImplementation(async (data) => ({
            id: 'payout-1',
            company_id: data.company_id,
            status: data.status,
            amount: data.amount,
            fees: data.fees,
            currency: data.currency,
          }))

          // Capture each payout item creation
          const createdItems = []
          payoutQueries.createPayoutItem.mockImplementation(async (data) => {
            const item = { id: `item-${createdItems.length}`, ...data }
            createdItems.push(item)
            return item
          })

          // Mock sql tagged template for session UPDATE queries
          dbModule.sql.mockImplementation(() => Promise.resolve([]))

          // Mock gateway to succeed
          gatewayRegistry.getGateway.mockReturnValue({
            executePayout: vi.fn().mockResolvedValue({ id: 'gw-1', status: 'paid' }),
          })

          payoutQueries.updatePayoutStatus.mockImplementation(async (id, status) => ({
            id,
            status,
            amount: payoutQueries.createPayout.mock.calls[0][0].amount,
          }))

          const result = await createPayout({ companyId })

          // Verify each line item's net equals its price minus its fees
          for (let i = 0; i < sessions.length; i++) {
            const item = createdItems[i]
            const session = sessions[i]
            const expectedItemNet =
              session.price - (session.fee + session.app_fee + session.gateway_fee)
            expect(item.net).toBe(expectedItemNet)
            expect(item.price).toBe(session.price)
            expect(item.fee).toBe(session.fee)
            expect(item.app_fee).toBe(session.app_fee)
            expect(item.gateway_fee).toBe(session.gateway_fee)
          }

          // Verify payout amount equals sum of all item nets
          const sumOfNets = createdItems.reduce((sum, item) => sum + item.net, 0)
          const payoutAmount = payoutQueries.createPayout.mock.calls[0][0].amount
          expect(payoutAmount).toBe(sumOfNets)

          // Verify all sessions got a line item
          expect(createdItems).toHaveLength(sessions.length)
        },
      ),
      { numRuns: 50 },
    )
  })
})
