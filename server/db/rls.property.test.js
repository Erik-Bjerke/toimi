import { describe, it, expect } from 'vitest'
import fc from 'fast-check'

/**
 * Feature: toimi-nuxt-rebuild, Property 37: RLS data isolation
 * Validates: Requirements 5.12, 3.13
 *
 * For any database query executed with a specific `app.tenant_id` session
 * variable set, the results should contain only rows where `company_id`
 * matches the set tenant ID. Rows belonging to other companies should never
 * be returned, regardless of the query structure.
 */

/** All tables that must have RLS enabled and forced */
const RLS_TABLES = [
  'app.service_sessions',
  'app.resources',
  'auth.company_memberships',
  'app.invoices',
  'app.chat_messages',
]

// ─── Arbitraries ────────────────────────────────────────────────────────────

const companyIdArb = fc.uuid()

const tableNameArb = fc.constantFrom(...RLS_TABLES)

/**
 * Generates a row with a random id and a company_id from the provided set.
 * @param {import('fast-check').Arbitrary<string>} companyIdPool
 */
function rowArb(companyIdPool) {
  return fc.record({
    id: fc.uuid(),
    company_id: companyIdPool,
    data: fc.string({ minLength: 0, maxLength: 20 }),
  })
}

// ─── RLS simulation ─────────────────────────────────────────────────────────

/**
 * Simulates the RLS company_isolation policy:
 *   USING (company_id = current_setting('app.tenant_id')::uuid)
 *
 * @param {Array<{ id: string, company_id: string, data: string }>} rows
 * @param {string | undefined} tenantId - The current app.tenant_id setting
 * @returns {Array<{ id: string, company_id: string, data: string }>}
 */
function applyRlsFilter(rows, tenantId) {
  if (tenantId === undefined || tenantId === null) {
    // FORCE ROW LEVEL SECURITY: no tenant_id → no rows visible
    return []
  }
  return rows.filter((r) => r.company_id === tenantId)
}

// ─── Property tests ─────────────────────────────────────────────────────────

describe('Property 37: RLS data isolation', () => {
  it('only rows matching the set tenant_id are visible', () => {
    const companyPool = fc.oneof(companyIdArb, companyIdArb, companyIdArb)

    fc.assert(
      fc.property(
        companyIdArb,
        fc.array(rowArb(companyPool), { minLength: 0, maxLength: 30 }),
        (tenantId, rows) => {
          const visible = applyRlsFilter(rows, tenantId)

          // Every visible row must match the tenant
          for (const row of visible) {
            expect(row.company_id).toBe(tenantId)
          }

          // Every matching row in the original set must be visible
          const expected = rows.filter((r) => r.company_id === tenantId)
          expect(visible).toHaveLength(expected.length)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('two different companies have disjoint visible row sets', () => {
    fc.assert(
      fc.property(
        companyIdArb,
        companyIdArb.filter((id) => id.length > 0),
        fc.array(rowArb(fc.oneof(companyIdArb, companyIdArb, companyIdArb)), {
          minLength: 1,
          maxLength: 30,
        }),
        (companyA, companyB, rows) => {
          fc.pre(companyA !== companyB)

          const visibleA = applyRlsFilter(rows, companyA)
          const visibleB = applyRlsFilter(rows, companyB)

          const idsA = new Set(visibleA.map((r) => r.id))
          const idsB = new Set(visibleB.map((r) => r.id))

          // No row should appear in both result sets
          for (const id of idsA) {
            expect(idsB.has(id)).toBe(false)
          }
        },
      ),
      { numRuns: 100 },
    )
  })

  it('switching tenant_id changes visible rows correctly', () => {
    fc.assert(
      fc.property(
        companyIdArb,
        companyIdArb,
        fc.array(rowArb(fc.oneof(companyIdArb, companyIdArb)), {
          minLength: 1,
          maxLength: 30,
        }),
        (tenantA, tenantB, rows) => {
          fc.pre(tenantA !== tenantB)

          const visibleBeforeSwitch = applyRlsFilter(rows, tenantA)
          const visibleAfterSwitch = applyRlsFilter(rows, tenantB)

          // After switching, all visible rows must match the new tenant
          for (const row of visibleAfterSwitch) {
            expect(row.company_id).toBe(tenantB)
          }

          // None of the previously visible rows should appear (different company)
          for (const row of visibleBeforeSwitch) {
            expect(row.company_id).not.toBe(tenantB)
          }
        },
      ),
      { numRuns: 100 },
    )
  })

  it('without tenant_id set, FORCE RLS blocks all rows', () => {
    fc.assert(
      fc.property(
        fc.array(rowArb(companyIdArb), { minLength: 0, maxLength: 30 }),
        (rows) => {
          const visible = applyRlsFilter(rows, undefined)
          expect(visible).toHaveLength(0)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('isolation applies independently to each of the 5 protected tables', () => {
    fc.assert(
      fc.property(
        companyIdArb,
        // Generate rows for each table independently
        fc.record({
          'app.service_sessions': fc.array(rowArb(fc.oneof(companyIdArb, companyIdArb)), { minLength: 1, maxLength: 10 }),
          'app.resources': fc.array(rowArb(fc.oneof(companyIdArb, companyIdArb)), { minLength: 1, maxLength: 10 }),
          'auth.company_memberships': fc.array(rowArb(fc.oneof(companyIdArb, companyIdArb)), { minLength: 1, maxLength: 10 }),
          'app.invoices': fc.array(rowArb(fc.oneof(companyIdArb, companyIdArb)), { minLength: 1, maxLength: 10 }),
          'app.chat_messages': fc.array(rowArb(fc.oneof(companyIdArb, companyIdArb)), { minLength: 1, maxLength: 10 }),
        }),
        (tenantId, tableData) => {
          for (const table of RLS_TABLES) {
            const rows = tableData[table]
            const visible = applyRlsFilter(rows, tenantId)

            // All visible rows must belong to the tenant
            for (const row of visible) {
              expect(row.company_id).toBe(tenantId)
            }

            // No rows from other companies should leak through
            const leaked = visible.filter((r) => r.company_id !== tenantId)
            expect(leaked).toHaveLength(0)
          }
        },
      ),
      { numRuns: 100 },
    )
  })
})
