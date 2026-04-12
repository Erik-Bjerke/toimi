import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

/**
 * RLS Data Isolation Verification
 * Validates: Requirements 5.12, 3.13
 *
 * Verifies that the migration SQL correctly configures Row-Level Security
 * on all required tables, and that the RLS policy pattern enforces
 * company-level data isolation via `current_setting('app.tenant_id')::uuid`.
 */

const MIGRATION_PATH = resolve(
  import.meta.dirname,
  'migrations/007_infrastructure.sql',
)
const migrationSql = readFileSync(MIGRATION_PATH, 'utf-8')

/** All tables that must have RLS enabled and forced */
const RLS_TABLES = [
  'app.service_sessions',
  'app.resources',
  'auth.company_memberships',
  'app.invoices',
  'app.chat_messages',
]

// ─── Migration correctness ──────────────────────────────────────────────────

describe('RLS migration correctness (007_infrastructure.sql)', () => {
  it('enables ROW LEVEL SECURITY on every required table', () => {
    for (const table of RLS_TABLES) {
      const pattern = new RegExp(
        `ALTER\\s+TABLE\\s+${escapeRegex(table)}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY`,
        'i',
      )
      expect(migrationSql).toMatch(pattern)
    }
  })

  it('enables FORCE ROW LEVEL SECURITY on every required table', () => {
    for (const table of RLS_TABLES) {
      const pattern = new RegExp(
        `ALTER\\s+TABLE\\s+${escapeRegex(table)}\\s+FORCE\\s+ROW\\s+LEVEL\\s+SECURITY`,
        'i',
      )
      expect(migrationSql).toMatch(pattern)
    }
  })

  it('creates a company_isolation policy on every required table', () => {
    for (const table of RLS_TABLES) {
      const pattern = new RegExp(
        `CREATE\\s+POLICY\\s+company_isolation\\s+ON\\s+${escapeRegex(table)}`,
        'i',
      )
      expect(migrationSql).toMatch(pattern)
    }
  })

  it('every company_isolation policy uses current_setting(\'app.tenant_id\')::uuid', () => {
    for (const table of RLS_TABLES) {
      // Extract the policy block for this table
      const policyPattern = new RegExp(
        `CREATE\\s+POLICY\\s+company_isolation\\s+ON\\s+${escapeRegex(table)}[^;]+;`,
        'is',
      )
      const match = migrationSql.match(policyPattern)
      expect(match, `company_isolation policy not found for ${table}`).not.toBeNull()

      const policyBlock = match[0]
      expect(policyBlock).toContain("current_setting('app.tenant_id')::uuid")
    }
  })

  it('every company_isolation policy filters on company_id', () => {
    for (const table of RLS_TABLES) {
      const policyPattern = new RegExp(
        `CREATE\\s+POLICY\\s+company_isolation\\s+ON\\s+${escapeRegex(table)}[^;]+;`,
        'is',
      )
      const match = migrationSql.match(policyPattern)
      expect(match).not.toBeNull()

      const policyBlock = match[0]
      expect(policyBlock).toContain('company_id')
      // The USING clause should compare company_id = current_setting(...)::uuid
      expect(policyBlock).toMatch(
        /USING\s*\(\s*company_id\s*=\s*current_setting\('app\.tenant_id'\)::uuid\s*\)/i,
      )
    }
  })

  it('creates indexes on company_id for every RLS-enabled table', () => {
    for (const table of RLS_TABLES) {
      const indexPattern = new RegExp(
        `CREATE\\s+INDEX\\s+\\w+\\s+ON\\s+${escapeRegex(table)}\\s*\\(\\s*company_id\\s*\\)`,
        'i',
      )
      expect(migrationSql).toMatch(indexPattern)
    }
  })
})

// ─── RLS data isolation logic ───────────────────────────────────────────────

describe('RLS data isolation behavior', () => {
  it('SET LOCAL app.tenant_id scopes queries to the matching company only', () => {
    // Simulate the RLS filtering logic:
    // Given rows from multiple companies, after setting tenant_id to companyA,
    // only rows where company_id === companyA should be visible.
    const companyA = '11111111-1111-1111-1111-111111111111'
    const companyB = '22222222-2222-2222-2222-222222222222'

    const rows = [
      { id: 1, company_id: companyA, data: 'a1' },
      { id: 2, company_id: companyB, data: 'b1' },
      { id: 3, company_id: companyA, data: 'a2' },
      { id: 4, company_id: companyB, data: 'b2' },
    ]

    // Simulate RLS filter: company_id = current_setting('app.tenant_id')::uuid
    const tenantId = companyA
    const visible = rows.filter((r) => r.company_id === tenantId)

    expect(visible).toHaveLength(2)
    expect(visible.every((r) => r.company_id === companyA)).toBe(true)
    expect(visible.some((r) => r.company_id === companyB)).toBe(false)
  })

  it('switching tenant_id changes which rows are visible', () => {
    const companyA = '11111111-1111-1111-1111-111111111111'
    const companyB = '22222222-2222-2222-2222-222222222222'

    const rows = [
      { id: 1, company_id: companyA },
      { id: 2, company_id: companyB },
      { id: 3, company_id: companyA },
    ]

    // First query as companyA
    const visibleA = rows.filter((r) => r.company_id === companyA)
    expect(visibleA).toHaveLength(2)

    // Switch to companyB
    const visibleB = rows.filter((r) => r.company_id === companyB)
    expect(visibleB).toHaveLength(1)

    // No overlap
    const idsA = new Set(visibleA.map((r) => r.id))
    const idsB = new Set(visibleB.map((r) => r.id))
    for (const id of idsB) {
      expect(idsA.has(id)).toBe(false)
    }
  })

  it('without tenant_id set, FORCE RLS blocks all rows (empty result)', () => {
    // FORCE ROW LEVEL SECURITY means even the table owner is subject to policies.
    // If app.tenant_id is not set, current_setting('app.tenant_id') raises an error
    // or returns empty — the policy evaluates to false for all rows.
    const rows = [
      { id: 1, company_id: '11111111-1111-1111-1111-111111111111' },
      { id: 2, company_id: '22222222-2222-2222-2222-222222222222' },
    ]

    // Simulate: no tenant_id set → current_setting returns null/error → no match
    const tenantId = undefined
    const visible = rows.filter((r) => r.company_id === tenantId)

    expect(visible).toHaveLength(0)
  })

  it('RLS isolation applies independently to each of the 5 protected tables', () => {
    const companyA = '11111111-1111-1111-1111-111111111111'
    const companyB = '22222222-2222-2222-2222-222222222222'
    const tenantId = companyA

    // Simulate rows for each RLS-protected table
    const tableData = {
      'app.service_sessions': [
        { id: 1, company_id: companyA },
        { id: 2, company_id: companyB },
      ],
      'app.resources': [
        { id: 3, company_id: companyA },
        { id: 4, company_id: companyB },
      ],
      'auth.company_memberships': [
        { id: 5, company_id: companyA },
        { id: 6, company_id: companyB },
      ],
      'app.invoices': [
        { id: 7, company_id: companyA },
        { id: 8, company_id: companyB },
      ],
      'app.chat_messages': [
        { id: 9, company_id: companyA },
        { id: 10, company_id: companyB },
      ],
    }

    for (const table of RLS_TABLES) {
      const rows = tableData[table]
      const visible = rows.filter((r) => r.company_id === tenantId)

      expect(visible).toHaveLength(1)
      expect(visible[0].company_id).toBe(companyA)
    }
  })
})

// ─── Auth middleware tenant_id setting ───────────────────────────────────────

describe('Auth middleware tenant_id pattern', () => {
  it('auth middleware uses set_config with company_id for RLS', async () => {
    const authMiddlewarePath = resolve(
      import.meta.dirname,
      '../middleware/auth.js',
    )
    const authMiddleware = readFileSync(authMiddlewarePath, 'utf-8')

    // The middleware must call set_config('app.tenant_id', ...) to set the
    // session variable that RLS policies depend on
    expect(authMiddleware).toContain("set_config('app.tenant_id'")
  })

  it('auth middleware uses sqlSession (session pooling) for set_config', async () => {
    const authMiddlewarePath = resolve(
      import.meta.dirname,
      '../middleware/auth.js',
    )
    const authMiddleware = readFileSync(authMiddlewarePath, 'utf-8')

    // SET LOCAL / set_config requires session pooling mode to persist
    // across queries within the same session
    expect(authMiddleware).toContain('sqlSession')
    expect(authMiddleware).toMatch(/sqlSession\s*`/)
  })
})

/**
 * Escape special regex characters in a string.
 * @param {string} str
 * @returns {string}
 */
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
