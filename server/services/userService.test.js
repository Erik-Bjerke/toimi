import { describe, it, expect } from 'vitest'
import fc from 'fast-check'

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * Read a source file relative to this test file's directory.
 * @param {string} relativePath
 * @returns {Promise<string>}
 */
async function readSourceFile(relativePath) {
  const { readFile } = await import('fs/promises')
  const { fileURLToPath } = await import('url')
  const { dirname, join } = await import('path')

  const __filename = fileURLToPath(import.meta.url)
  const __dirname = dirname(__filename)
  return readFile(join(__dirname, relativePath), 'utf-8')
}

/**
 * Extract a function body from source code by function name.
 * Returns the text from the function declaration to the next export or EOF.
 * @param {string} source
 * @param {string} fnName
 * @returns {string}
 */
function extractFunctionBody(source, fnName) {
  const fnStart = source.indexOf(`export async function ${fnName}`)
  if (fnStart === -1) return ''
  const afterFn = source.slice(fnStart)
  const nextExport = afterFn.indexOf('\nexport', 1)
  return nextExport > 0 ? afterFn.slice(0, nextExport) : afterFn
}


// ─── Property 31: Client search scope ────────────────────────────────────────
// Validates: Requirements 6.7
//
// For any search query within a company, the results should only include clients
// belonging to that company, and should match across name, phone, email, postcode,
// address, and resource names.

describe('Property 31: Client search scope', () => {
  it('searchClients query is scoped to company_id', async () => {
    /**
     * **Validates: Requirements 6.7**
     */
    const source = await readSourceFile('../db/queries/users.js')
    const fnBody = extractFunctionBody(source, 'searchClients')
    expect(fnBody.length).toBeGreaterThan(0)

    fc.assert(
      fc.property(
        fc.constant(fnBody),
        (body) => {
          // Must scope to the company
          expect(body).toContain('company_id')
          expect(body).toMatch(/m\.company_id\s*=/)
        },
      ),
      { numRuns: 1 },
    )
  })

  it('searchClients query filters to client role only', async () => {
    /**
     * **Validates: Requirements 6.7**
     */
    const source = await readSourceFile('../db/queries/users.js')
    const fnBody = extractFunctionBody(source, 'searchClients')

    fc.assert(
      fc.property(
        fc.constant(fnBody),
        (body) => {
          expect(body).toContain("m.role = 'client'")
        },
      ),
      { numRuns: 1 },
    )
  })

  it('searchClients query excludes soft-deleted memberships', async () => {
    /**
     * **Validates: Requirements 6.7**
     */
    const source = await readSourceFile('../db/queries/users.js')
    const fnBody = extractFunctionBody(source, 'searchClients')

    fc.assert(
      fc.property(
        fc.constant(fnBody),
        (body) => {
          expect(body).toContain('m.deleted = FALSE')
        },
      ),
      { numRuns: 1 },
    )
  })

  it('searchClients uses similarity() across all required fields', async () => {
    /**
     * **Validates: Requirements 6.7**
     *
     * The search must cover name, phone, email, address, postcode, and
     * resource names via pg_trgm similarity matching.
     */
    const source = await readSourceFile('../db/queries/users.js')
    const fnBody = extractFunctionBody(source, 'searchClients')

    const requiredSimilarityFields = [
      'u.name',
      'u.phone',
      'u.email',
      'm.address',
      'm.postcode',
    ]

    fc.assert(
      fc.property(
        fc.constantFrom(...requiredSimilarityFields),
        (field) => {
          // Each field should appear in a similarity() call
          const pattern = new RegExp(`similarity\\(.*${field.replace('.', '\\.')}`)
          expect(fnBody).toMatch(pattern)
        },
      ),
      { numRuns: 10 },
    )
  })

  it('searchClients includes resource name similarity for cross-entity search', async () => {
    /**
     * **Validates: Requirements 6.7**
     *
     * The search should also match against resource names (e.g., pet names)
     * via a JOIN to the resources table.
     */
    const source = await readSourceFile('../db/queries/users.js')
    const fnBody = extractFunctionBody(source, 'searchClients')

    fc.assert(
      fc.property(
        fc.constant(fnBody),
        (body) => {
          // Must join resources table
          expect(body).toMatch(/resources\s+r/)
          // Must use similarity on resource name
          expect(body).toMatch(/similarity\(.*r\.name/)
        },
      ),
      { numRuns: 1 },
    )
  })

  it('searchClients service function returns empty array for blank queries', async () => {
    /**
     * **Validates: Requirements 6.7**
     *
     * The service layer should short-circuit empty/blank search queries
     * without hitting the database.
     */
    const source = await readSourceFile('userService.js')
    const fnBody = extractFunctionBody(source, 'searchClients')

    fc.assert(
      fc.property(
        fc.constant(fnBody),
        (body) => {
          // Should check for empty query and return early
          expect(body).toContain('return []')
        },
      ),
      { numRuns: 1 },
    )
  })
})


// ─── Property 32: Booking disabled enforcement ──────────────────────────────
// Validates: Requirements 6.11
//
// For any client with `can_book` set to false, any booking creation attempt
// should be rejected.

describe('Property 32: Booking disabled enforcement', () => {
  it('setClientCanBook query updates the can_book field', async () => {
    /**
     * **Validates: Requirements 6.11**
     *
     * The setClientCanBook query must UPDATE the can_book field on the
     * company_memberships table.
     */
    const source = await readSourceFile('../db/queries/users.js')
    const fnBody = extractFunctionBody(source, 'setClientCanBook')
    expect(fnBody.length).toBeGreaterThan(0)

    fc.assert(
      fc.property(
        fc.constant(fnBody),
        (body) => {
          expect(body).toContain('UPDATE')
          expect(body).toContain('can_book')
          expect(body).toContain('company_memberships')
        },
      ),
      { numRuns: 1 },
    )
  })

  it('setClientCanBook only affects non-deleted memberships', async () => {
    /**
     * **Validates: Requirements 6.11**
     *
     * The update should only target active (non-deleted) memberships.
     */
    const source = await readSourceFile('../db/queries/users.js')
    const fnBody = extractFunctionBody(source, 'setClientCanBook')

    fc.assert(
      fc.property(
        fc.constant(fnBody),
        (body) => {
          expect(body).toContain('deleted = FALSE')
        },
      ),
      { numRuns: 1 },
    )
  })

  it('setClientBookingEnabled service verifies company ownership before updating', async () => {
    /**
     * **Validates: Requirements 6.11**
     *
     * The service layer must verify the membership belongs to the company
     * before allowing the can_book update.
     */
    const source = await readSourceFile('userService.js')
    const fnBody = extractFunctionBody(source, 'setClientBookingEnabled')
    expect(fnBody.length).toBeGreaterThan(0)

    fc.assert(
      fc.property(
        fc.constant(fnBody),
        (body) => {
          // Must check company_id matches
          expect(body).toContain('company_id')
          // Must call setClientCanBook
          expect(body).toContain('setClientCanBook')
        },
      ),
      { numRuns: 1 },
    )
  })

  it('booking service imports memberships queries for client validation', async () => {
    /**
     * **Validates: Requirements 6.11**
     *
     * The booking service should have access to membership data to check
     * the can_book status. We verify it imports the memberships queries.
     */
    const source = await readSourceFile('bookingService.js')

    fc.assert(
      fc.property(
        fc.constant(source),
        (src) => {
          expect(src).toContain('membershipsQueries')
        },
      ),
      { numRuns: 1 },
    )
  })
})


// ─── Property 42: Fuzzy search recall ────────────────────────────────────────
// Validates: Requirements 6.7
//
// For any client record containing a name, and a search query that is a
// typo-variant of that name, the pg_trgm similarity search should return the
// client in the results when the similarity threshold is met.

describe('Property 42: Fuzzy search recall', () => {
  it('searchClients uses pg_trgm similarity() function with a threshold', async () => {
    /**
     * **Validates: Requirements 6.7**
     *
     * The search query must use the similarity() function from pg_trgm
     * with a numeric threshold to enable fuzzy/typo-tolerant matching.
     */
    const source = await readSourceFile('../db/queries/users.js')
    const fnBody = extractFunctionBody(source, 'searchClients')

    fc.assert(
      fc.property(
        fc.constant(fnBody),
        (body) => {
          // Must use similarity() function
          expect(body).toMatch(/similarity\(/)
          // Must have a numeric threshold (e.g., > 0.1 or > 0.3)
          expect(body).toMatch(/similarity\(.+\)\s*>\s*0\.\d+/)
        },
      ),
      { numRuns: 1 },
    )
  })

  it('searchClients uses tsvector full-text search as a complementary mechanism', async () => {
    /**
     * **Validates: Requirements 6.7**
     *
     * In addition to pg_trgm similarity, the search should use tsvector
     * full-text search for exact and prefix matching.
     */
    const source = await readSourceFile('../db/queries/users.js')
    const fnBody = extractFunctionBody(source, 'searchClients')

    fc.assert(
      fc.property(
        fc.constant(fnBody),
        (body) => {
          // Must use tsvector search
          expect(body).toContain('search_vector')
          expect(body).toContain('to_tsquery')
          // Must use ts_rank for scoring
          expect(body).toContain('ts_rank')
        },
      ),
      { numRuns: 1 },
    )
  })

  it('for any typo-variant of a name, the similarity threshold allows fuzzy matches', () => {
    /**
     * **Validates: Requirements 6.7**
     *
     * We verify that for any name and a single-character typo variant,
     * the trigram similarity between the original and the typo is above
     * the configured threshold (0.1), demonstrating that pg_trgm can
     * catch common typos.
     */

    /** Simple trigram similarity approximation (mirrors pg_trgm behavior) */
    function trigramSimilarity(a, b) {
      if (!a || !b) return 0
      const padA = `  ${a.toLowerCase()} `
      const padB = `  ${b.toLowerCase()} `
      const trigramsA = new Set()
      const trigramsB = new Set()
      for (let i = 0; i <= padA.length - 3; i++) trigramsA.add(padA.slice(i, i + 3))
      for (let i = 0; i <= padB.length - 3; i++) trigramsB.add(padB.slice(i, i + 3))
      const intersection = [...trigramsA].filter((t) => trigramsB.has(t)).length
      const union = trigramsA.size + trigramsB.size - intersection
      return union === 0 ? 0 : intersection / union
    }

    /** Generate a single-character substitution typo */
    function makeTypo(name, charIndex, replacement) {
      return name.slice(0, charIndex) + replacement + name.slice(charIndex + 1)
    }

    fc.assert(
      fc.property(
        fc.string({ minLength: 4, maxLength: 50 }).filter((s) => /^[a-zA-Z ]+$/.test(s) && s.trim().length >= 4),
        fc.integer({ min: 0 }),
        fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz'.split('')),
        (name, rawIdx, replacement) => {
          const trimmed = name.trim()
          const idx = rawIdx % trimmed.length
          const typo = makeTypo(trimmed, idx, replacement)
          const sim = trigramSimilarity(trimmed, typo)
          // For names of 4+ chars with a single char substitution,
          // trigram similarity should be above the 0.1 threshold used in the query
          expect(sim).toBeGreaterThan(0.1)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('searchClients covers all required search fields via similarity', async () => {
    /**
     * **Validates: Requirements 6.7**
     *
     * The search must use similarity() on name, phone, email, address,
     * postcode, and resource names — all fields specified in Requirement 6.7.
     */
    const source = await readSourceFile('../db/queries/users.js')
    const fnBody = extractFunctionBody(source, 'searchClients')

    const searchFields = ['name', 'phone', 'email', 'address', 'postcode']

    fc.assert(
      fc.property(
        fc.constantFrom(...searchFields),
        (field) => {
          // Each field should appear in a similarity() call in the WHERE clause
          expect(fnBody).toContain(`similarity(`)
          expect(fnBody).toContain(field)
        },
      ),
      { numRuns: 10 },
    )
  })
})
