import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { computeExpiryStatus } from './resourceService.js'
import {
  validateCreateResource,
  validateUpdateResource,
  validateResourceRecord,
} from '../../shared/resource.js'

// ─── Unit Tests ──────────────────────────────────────────────────────────────

describe('computeExpiryStatus', () => {
  it('returns null when next_due_date is not set', () => {
    expect(computeExpiryStatus({})).toBe(null)
    expect(computeExpiryStatus({ next_due_date: null })).toBe(null)
  })

  it('returns "expired" when next_due_date is in the past', () => {
    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    expect(computeExpiryStatus({ next_due_date: yesterday.toISOString() })).toBe('expired')
  })

  it('returns "expiring_soon" when next_due_date is within warning period', () => {
    const inTenDays = new Date()
    inTenDays.setDate(inTenDays.getDate() + 10)
    expect(computeExpiryStatus({ next_due_date: inTenDays.toISOString() })).toBe('expiring_soon')
  })

  it('returns "expiring_soon" when next_due_date is exactly on the warning boundary', () => {
    const in14Days = new Date()
    in14Days.setDate(in14Days.getDate() + 14)
    expect(computeExpiryStatus({ next_due_date: in14Days.toISOString() })).toBe('expiring_soon')
  })

  it('returns "valid" when next_due_date is beyond warning period', () => {
    const in30Days = new Date()
    in30Days.setDate(in30Days.getDate() + 30)
    expect(computeExpiryStatus({ next_due_date: in30Days.toISOString() })).toBe('valid')
  })

  it('respects custom warningDays parameter', () => {
    const in5Days = new Date()
    in5Days.setDate(in5Days.getDate() + 5)
    expect(computeExpiryStatus({ next_due_date: in5Days.toISOString() })).toBe('expiring_soon')
    expect(computeExpiryStatus({ next_due_date: in5Days.toISOString() }, 3)).toBe('valid')
  })

  it('returns "expiring_soon" for today (due date = today)', () => {
    const today = new Date()
    expect(computeExpiryStatus({ next_due_date: today.toISOString() })).toBe('expiring_soon')
  })
})


// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Arbitrary that produces valid UUID v4 strings */
const uuidArb = fc.uuid().map((u) => u.toLowerCase())

/** Arbitrary that produces a date string offset from today by `days` */
function dateFromToday(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString()
}

// ─── Property 28: Resource schema validation ─────────────────────────────────
// Validates: Requirements 8.2
//
// For any instance resource schema configuration and any resource data, the
// Resource_Manager should accept data that conforms to the schema and reject
// data that does not (missing required fields, wrong field types).

describe('Property 28: Resource schema validation', () => {
  it('accepts any valid create-resource payload (name + UUID ownerId + UUID companyId)', () => {
    /**
     * **Validates: Requirements 8.2**
     */
    fc.assert(
      fc.property(
        fc.record({
          name: fc.string({ minLength: 1, maxLength: 100 }),
          ownerId: uuidArb,
          companyId: uuidArb,
          data: fc.option(fc.dictionary(fc.string({ minLength: 1, maxLength: 20 }), fc.string()), { nil: undefined }),
        }),
        (payload) => {
          const errors = validateCreateResource(payload)
          expect(errors).toEqual([])
        },
      ),
      { numRuns: 200 },
    )
  })

  it('rejects create-resource payloads missing required fields', () => {
    /**
     * **Validates: Requirements 8.2**
     */
    fc.assert(
      fc.property(
        fc.record({
          name: fc.constantFrom('', null, undefined, 42),
          ownerId: fc.constantFrom('', null, undefined, 'not-a-uuid', 42),
          companyId: fc.constantFrom('', null, undefined, 'not-a-uuid', 42),
        }),
        (payload) => {
          const errors = validateCreateResource(payload)
          expect(errors.length).toBeGreaterThan(0)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('rejects non-object payloads for create-resource', () => {
    /**
     * **Validates: Requirements 8.2**
     */
    fc.assert(
      fc.property(
        fc.constantFrom(null, undefined, '', 42, true),
        (payload) => {
          const errors = validateCreateResource(payload)
          expect(errors).toContain('payload is required')
        },
      ),
      { numRuns: 20 },
    )
  })

  it('rejects array payloads for create-resource (arrays are objects but not valid payloads)', () => {
    /**
     * **Validates: Requirements 8.2**
     */
    const errors = validateCreateResource([])
    expect(errors.length).toBeGreaterThan(0)
  })

  it('update-resource requires at least one field (name or data)', () => {
    /**
     * **Validates: Requirements 8.2**
     */
    fc.assert(
      fc.property(
        fc.oneof(
          // Valid: has name
          fc.record({ name: fc.string({ minLength: 1, maxLength: 100 }) }).map((r) => ({
            payload: r,
            shouldPass: true,
          })),
          // Valid: has data
          fc.record({ data: fc.dictionary(fc.string({ minLength: 1, maxLength: 20 }), fc.string()) }).map((r) => ({
            payload: r,
            shouldPass: true,
          })),
          // Invalid: empty object
          fc.constant({ payload: {}, shouldPass: false }),
          // Invalid: only unrelated keys
          fc.record({ unrelated: fc.string() }).map((r) => ({
            payload: r,
            shouldPass: false,
          })),
        ),
        ({ payload, shouldPass }) => {
          const errors = validateUpdateResource(payload)
          if (shouldPass) {
            expect(errors).toEqual([])
          } else {
            expect(errors.length).toBeGreaterThan(0)
          }
        },
      ),
      { numRuns: 200 },
    )
  })

  it('resource record validation requires recordType string', () => {
    /**
     * **Validates: Requirements 8.2**
     */
    fc.assert(
      fc.property(
        fc.oneof(
          // Valid: has recordType string
          fc.record({
            recordType: fc.string({ minLength: 1, maxLength: 50 }),
          }).map((r) => ({ payload: r, shouldPass: true })),
          // Invalid: missing recordType
          fc.constant({ payload: {}, shouldPass: false }),
          // Invalid: recordType is not a string
          fc.record({ recordType: fc.constantFrom(null, undefined, '', 42) }).map((r) => ({
            payload: r,
            shouldPass: false,
          })),
        ),
        ({ payload, shouldPass }) => {
          const errors = validateResourceRecord(payload)
          if (shouldPass) {
            expect(errors).toEqual([])
          } else {
            expect(errors.length).toBeGreaterThan(0)
          }
        },
      ),
      { numRuns: 200 },
    )
  })

  it('the data field accepts arbitrary JSON objects (dynamic schema)', () => {
    /**
     * **Validates: Requirements 8.2**
     *
     * The `data` JSONB field holds dynamic schema data defined by Instance_Config.
     * Any valid JSON object should be accepted in the data field.
     */
    fc.assert(
      fc.property(
        fc.record({
          name: fc.string({ minLength: 1, maxLength: 100 }),
          ownerId: uuidArb,
          companyId: uuidArb,
          data: fc.dictionary(
            fc.string({ minLength: 1, maxLength: 30 }),
            fc.oneof(fc.string(), fc.integer(), fc.boolean(), fc.constant(null)),
          ),
        }),
        (payload) => {
          const errors = validateCreateResource(payload)
          expect(errors).toEqual([])
        },
      ),
      { numRuns: 200 },
    )
  })
})


// ─── Property 29: Resource record expiry computation ─────────────────────────
// Validates: Requirements 8.5
//
// For any resource record with a `next_due_date`, the expiry status should be:
// `expired` if `next_due_date < today`, `expiring_soon` if `next_due_date` is
// within the configurable warning period (default 14 days), and `valid` otherwise.

describe('Property 29: Resource record expiry computation', () => {
  it('records with past due dates are always expired', () => {
    /**
     * **Validates: Requirements 8.5**
     */
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 3650 }), // 1 to ~10 years in the past
        fc.integer({ min: 1, max: 365 }),   // any warning period
        (daysAgo, warningDays) => {
          const record = { next_due_date: dateFromToday(-daysAgo) }
          expect(computeExpiryStatus(record, warningDays)).toBe('expired')
        },
      ),
      { numRuns: 200 },
    )
  })

  it('records with due dates beyond the warning period are always valid', () => {
    /**
     * **Validates: Requirements 8.5**
     */
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 365 }), // warning period
        fc.integer({ min: 1, max: 3650 }), // extra days beyond warning
        (warningDays, extraDays) => {
          const daysAhead = warningDays + extraDays
          const record = { next_due_date: dateFromToday(daysAhead) }
          expect(computeExpiryStatus(record, warningDays)).toBe('valid')
        },
      ),
      { numRuns: 200 },
    )
  })

  it('records with due dates within the warning window are expiring_soon', () => {
    /**
     * **Validates: Requirements 8.5**
     */
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 365 }), // warning period
        fc.integer({ min: 0, max: 0 }).chain((zero) =>
          fc.integer({ min: 0, max: 365 }).map((w) => w) // will be clamped below
        ),
        (warningDays) => {
          // Pick a day count from 0 to warningDays (inclusive) — should be expiring_soon
          const daysAhead = Math.floor(Math.random() * (warningDays + 1))
          const record = { next_due_date: dateFromToday(daysAhead) }
          expect(computeExpiryStatus(record, warningDays)).toBe('expiring_soon')
        },
      ),
      { numRuns: 200 },
    )
  })

  it('records without next_due_date return null regardless of warningDays', () => {
    /**
     * **Validates: Requirements 8.5**
     */
    fc.assert(
      fc.property(
        fc.integer({ min: 1, max: 365 }),
        fc.constantFrom({}, { next_due_date: null }, { next_due_date: undefined }),
        (warningDays, record) => {
          expect(computeExpiryStatus(record, warningDays)).toBe(null)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('the default warning period is 14 days', () => {
    /**
     * **Validates: Requirements 8.5**
     */
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 14 }),
        (daysAhead) => {
          const record = { next_due_date: dateFromToday(daysAhead) }
          // With default (14 days), 0..14 days ahead should be expiring_soon
          expect(computeExpiryStatus(record)).toBe('expiring_soon')
        },
      ),
      { numRuns: 50 },
    )
  })

  it('expiry status is mutually exclusive — exactly one of expired/expiring_soon/valid/null', () => {
    /**
     * **Validates: Requirements 8.5**
     */
    fc.assert(
      fc.property(
        fc.integer({ min: -3650, max: 3650 }),
        fc.integer({ min: 1, max: 365 }),
        fc.boolean(),
        (dayOffset, warningDays, hasDueDate) => {
          const record = hasDueDate ? { next_due_date: dateFromToday(dayOffset) } : {}
          const status = computeExpiryStatus(record, warningDays)
          const validStatuses = ['expired', 'expiring_soon', 'valid', null]
          expect(validStatuses).toContain(status)
        },
      ),
      { numRuns: 300 },
    )
  })
})


// ─── Property 30: Soft delete exclusion ──────────────────────────────────────
// Validates: Requirements 8.7
//
// For any soft-deleted resource, it should not appear in normal query results
// (list, search) but should still exist in the database and be retrievable by
// direct ID lookup with a deleted flag filter.
//
// Since we can't hit a real DB in unit tests, we verify the behavioral contract:
// - The query functions (source code) filter by `deleted = FALSE`
// - The softDeleteResource function sets `deleted = TRUE`
// - The service layer delegates to softDeleteResource for deletion

describe('Property 30: Soft delete exclusion', () => {
  it('all list/find query SQL contains deleted = FALSE filter', async () => {
    /**
     * **Validates: Requirements 8.7**
     *
     * We verify the behavioral contract by importing the query module source
     * and checking that the read queries filter out soft-deleted records.
     * This is a structural property: for any query that returns resources to
     * normal consumers, the deleted = FALSE predicate must be present.
     */
    const { readFile } = await import('fs/promises')
    const { fileURLToPath } = await import('url')
    const { dirname, join } = await import('path')

    const __filename = fileURLToPath(import.meta.url)
    const __dirname = dirname(__filename)
    const queriesPath = join(__dirname, '..', 'db', 'queries', 'resources.js')
    const source = await readFile(queriesPath, 'utf-8')

    // Extract function bodies for the read queries that should exclude deleted
    const readFunctions = ['findResourcesByCompany', 'findResourcesByOwner', 'findResourceById']

    fc.assert(
      fc.property(
        fc.constantFrom(...readFunctions),
        (fnName) => {
          // Find the function in source — it should contain deleted = FALSE
          const fnStart = source.indexOf(`export async function ${fnName}`)
          expect(fnStart).toBeGreaterThan(-1)

          // Get the function body (up to the next export or end of file)
          const afterFn = source.slice(fnStart)
          const nextExport = afterFn.indexOf('\nexport', 1)
          const fnBody = nextExport > 0 ? afterFn.slice(0, nextExport) : afterFn

          expect(fnBody).toContain('deleted = FALSE')
        },
      ),
      { numRuns: 10 },
    )
  })

  it('softDeleteResource sets deleted = TRUE', async () => {
    /**
     * **Validates: Requirements 8.7**
     *
     * The soft delete operation must SET deleted = TRUE, not hard-delete.
     */
    const { readFile } = await import('fs/promises')
    const { fileURLToPath } = await import('url')
    const { dirname, join } = await import('path')

    const __filename = fileURLToPath(import.meta.url)
    const __dirname = dirname(__filename)
    const queriesPath = join(__dirname, '..', 'db', 'queries', 'resources.js')
    const source = await readFile(queriesPath, 'utf-8')

    const fnStart = source.indexOf('export async function softDeleteResource')
    expect(fnStart).toBeGreaterThan(-1)

    const afterFn = source.slice(fnStart)
    const nextExport = afterFn.indexOf('\nexport', 1)
    const fnBody = nextExport > 0 ? afterFn.slice(0, nextExport) : afterFn

    // Must use UPDATE (not DELETE) and SET deleted = TRUE
    expect(fnBody).toContain('UPDATE')
    expect(fnBody).toContain('deleted = TRUE')
    expect(fnBody).not.toContain('DELETE FROM')
  })

  it('softDeleteResource only affects non-deleted records (WHERE deleted = FALSE)', async () => {
    /**
     * **Validates: Requirements 8.7**
     *
     * The soft delete should only target records that are not already deleted,
     * preventing double-deletion.
     */
    const { readFile } = await import('fs/promises')
    const { fileURLToPath } = await import('url')
    const { dirname, join } = await import('path')

    const __filename = fileURLToPath(import.meta.url)
    const __dirname = dirname(__filename)
    const queriesPath = join(__dirname, '..', 'db', 'queries', 'resources.js')
    const source = await readFile(queriesPath, 'utf-8')

    const fnStart = source.indexOf('export async function softDeleteResource')
    const afterFn = source.slice(fnStart)
    const nextExport = afterFn.indexOf('\nexport', 1)
    const fnBody = nextExport > 0 ? afterFn.slice(0, nextExport) : afterFn

    // The WHERE clause must include deleted = FALSE
    expect(fnBody).toContain('deleted = FALSE')
  })

  it('the service deleteResource delegates to softDeleteResource (not hard delete)', async () => {
    /**
     * **Validates: Requirements 8.7**
     *
     * The service layer's delete function must call softDeleteResource,
     * ensuring the behavioral contract that deletion is always soft.
     */
    const { readFile } = await import('fs/promises')
    const { fileURLToPath } = await import('url')
    const { dirname, join } = await import('path')

    const __filename = fileURLToPath(import.meta.url)
    const __dirname = dirname(__filename)
    const servicePath = join(__dirname, 'resourceService.js')
    const source = await readFile(servicePath, 'utf-8')

    // The deleteResource function should call softDeleteResource
    const fnStart = source.indexOf('export async function deleteResource')
    expect(fnStart).toBeGreaterThan(-1)

    const afterFn = source.slice(fnStart)
    const nextExport = afterFn.indexOf('\nexport', 1)
    const fnBody = nextExport > 0 ? afterFn.slice(0, nextExport) : afterFn

    expect(fnBody).toContain('softDeleteResource')
    // Should NOT contain any hard delete SQL
    expect(fnBody).not.toContain('DELETE FROM')
  })
})
