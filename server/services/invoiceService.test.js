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

vi.mock('../db/queries/invoices.js', () => ({
  createInvoice: vi.fn(),
  createInvoiceItem: vi.fn(),
  findInvoiceById: vi.fn(),
  deleteInvoiceItem: vi.fn(),
  recalculateInvoiceTotal: vi.fn(),
}))

// ─── Generators ──────────────────────────────────────────────────────────────

const uuidArb = fc.uuid()

const invoiceItemArb = fc.record({
  description: fc.string({ minLength: 1, maxLength: 50 }),
  amount: fc.integer({ min: 0, max: 100000 }),
})

const invoiceItemsArb = fc.array(invoiceItemArb, { minLength: 1, maxLength: 20 })

// ─── Property 23: Invoice total invariant ────────────────────────────────────
// **Validates: Requirements 13.1, 13.7**

describe('Property 23: Invoice total invariant', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  it('creation: invoice total equals sum of all item amounts', async () => {
    const { createInvoice } = await import('./invoiceService.js')
    const invoiceQueries = await import('../db/queries/invoices.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        uuidArb,
        invoiceItemsArb,
        async (companyId, userId, items) => {
          vi.resetAllMocks()

          const expectedTotal = items.reduce((sum, item) => sum + item.amount, 0)

          // Mock createInvoice to capture the total passed in and return an invoice object
          invoiceQueries.createInvoice.mockImplementation(async (data) => ({
            id: 'inv-1',
            company_id: data.company_id,
            user_id: data.user_id,
            status: data.status,
            total: data.total,
            created_at: new Date().toISOString(),
          }))

          // Mock createInvoiceItem to return item objects with IDs
          let itemIndex = 0
          invoiceQueries.createInvoiceItem.mockImplementation(async (data) => ({
            id: `item-${itemIndex++}`,
            invoice_id: data.invoice_id,
            description: data.description,
            amount: data.amount,
          }))

          const result = await createInvoice({ companyId, userId, items })

          // The invoice total passed to the DB should equal the sum of item amounts
          const totalPassedToDB = invoiceQueries.createInvoice.mock.calls[0][0].total
          expect(totalPassedToDB).toBe(expectedTotal)

          // The returned invoice total should also match
          expect(result.total).toBe(expectedTotal)

          // All items should have been created
          expect(invoiceQueries.createInvoiceItem).toHaveBeenCalledTimes(items.length)

          // Each item amount should match what was passed in
          for (let i = 0; i < items.length; i++) {
            const callArgs = invoiceQueries.createInvoiceItem.mock.calls[i][0]
            expect(callArgs.amount).toBe(items[i].amount)
          }
        },
      ),
      { numRuns: 50 },
    )
  })

  it('deletion: after removing an item, recalculated total equals sum of remaining items', async () => {
    const { deleteInvoiceItem } = await import('./invoiceService.js')
    const invoiceQueries = await import('../db/queries/invoices.js')

    await fc.assert(
      fc.asyncProperty(
        uuidArb,
        invoiceItemsArb,
        async (invoiceId, items) => {
          vi.resetAllMocks()

          // Pick a random index to delete
          const deleteIndex = Math.floor(Math.random() * items.length)
          const remainingItems = items.filter((_, i) => i !== deleteIndex)
          const expectedNewTotal = remainingItems.reduce((sum, item) => sum + item.amount, 0)

          const itemToDelete = { id: `item-${deleteIndex}`, ...items[deleteIndex] }

          // Mock findInvoiceById to return an invoice with all items
          invoiceQueries.findInvoiceById.mockResolvedValue({
            id: invoiceId,
            total: items.reduce((sum, item) => sum + item.amount, 0),
            items: items.map((item, i) => ({
              id: `item-${i}`,
              description: item.description,
              amount: item.amount,
            })),
          })

          // Mock deleteInvoiceItem to succeed
          invoiceQueries.deleteInvoiceItem.mockResolvedValue(true)

          // Mock recalculateInvoiceTotal to return updated invoice with correct total
          invoiceQueries.recalculateInvoiceTotal.mockResolvedValue({
            id: invoiceId,
            total: expectedNewTotal,
          })

          const result = await deleteInvoiceItem(invoiceId, itemToDelete.id)

          // recalculateInvoiceTotal should have been called with the invoice ID
          expect(invoiceQueries.recalculateInvoiceTotal).toHaveBeenCalledWith(invoiceId)

          // The returned total should equal the sum of remaining items
          expect(result.total).toBe(expectedNewTotal)
        },
      ),
      { numRuns: 50 },
    )
  })
})
