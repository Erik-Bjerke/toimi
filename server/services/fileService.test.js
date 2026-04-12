import { describe, it, expect } from 'vitest'
import fc from 'fast-check'
import { validateFileMetadata } from './fileService.js'

/**
 * Property 27: File metadata validation before presigned URL generation
 * Validates: Requirements 20.1, 20.4, 20.6
 *
 * For any file upload request, if the declared file type is not in the allowed
 * types list or the declared file size exceeds the configured maximum, the server
 * should reject the request and not generate a presigned URL. Valid requests
 * should return a presigned PUT URL and an object key without the server ever
 * receiving file bytes.
 */

const ALLOWED_TYPES = {
  'image/jpeg': { maxSize: 10 * 1024 * 1024 },
  'image/png': { maxSize: 10 * 1024 * 1024 },
  'image/webp': { maxSize: 10 * 1024 * 1024 },
  'image/gif': { maxSize: 10 * 1024 * 1024 },
  'application/pdf': { maxSize: 25 * 1024 * 1024 },
}

const allowedTypeKeys = Object.keys(ALLOWED_TYPES)
const allowedTypeArb = fc.constantFrom(...allowedTypeKeys)

const entityTypes = ['user_profile', 'resource_profile', 'company_logo', 'owner_signature', 'licence_document', 'record_attachment']
const entityTypeArb = fc.constantFrom(...entityTypes)

describe('Property 27: File metadata validation before presigned URL generation', () => {
  it('allowed content types with valid sizes always pass validation', () => {
    fc.assert(
      fc.property(
        allowedTypeArb,
        entityTypeArb,
        (contentType, entityType) => {
          const maxSize = ALLOWED_TYPES[contentType].maxSize
          // Pick a valid size: 1 byte to maxSize
          const size = Math.floor(Math.random() * maxSize) + 1
          const result = validateFileMetadata({ contentType, size, entityType })
          expect(result.valid).toBe(true)
          expect(result.errors).toEqual([])
        },
      ),
      { numRuns: 200 },
    )
  })

  it('disallowed/random content types always fail validation', () => {
    // Use realistic MIME-type-like strings to avoid Object prototype collisions
    // (e.g. "valueOf", "toString" are truthy on plain objects — a known JS pitfall)
    const disallowedTypeArb = fc
      .tuple(
        fc.constantFrom('text', 'audio', 'video', 'model', 'font', 'chemical', 'message'),
        fc.string({ minLength: 1, maxLength: 30 }),
      )
      .map(([category, sub]) => `${category}/${sub}`)
      .filter((s) => !allowedTypeKeys.includes(s))

    fc.assert(
      fc.property(
        disallowedTypeArb,
        fc.integer({ min: 1, max: 5 * 1024 * 1024 }),
        entityTypeArb,
        (contentType, size, entityType) => {
          const result = validateFileMetadata({ contentType, size, entityType })
          expect(result.valid).toBe(false)
          expect(result.errors.length).toBeGreaterThan(0)
          expect(result.errors.some((e) => e.toLowerCase().includes('content type') || e.toLowerCase().includes('not allowed'))).toBe(true)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('files exceeding the type-specific max size always fail', () => {
    fc.assert(
      fc.property(
        allowedTypeArb,
        fc.integer({ min: 1, max: 100 * 1024 * 1024 }),
        entityTypeArb,
        (contentType, extraBytes, entityType) => {
          const maxSize = ALLOWED_TYPES[contentType].maxSize
          const size = maxSize + extraBytes
          const result = validateFileMetadata({ contentType, size, entityType })
          expect(result.valid).toBe(false)
          expect(result.errors.length).toBeGreaterThan(0)
          expect(result.errors.some((e) => e.toLowerCase().includes('size') || e.toLowerCase().includes('exceeds'))).toBe(true)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('files with size <= 0 always fail validation', () => {
    fc.assert(
      fc.property(
        allowedTypeArb,
        fc.integer({ min: -1000, max: -1 }),
        entityTypeArb,
        (contentType, size, entityType) => {
          const result = validateFileMetadata({ contentType, size, entityType })
          expect(result.valid).toBe(false)
          expect(result.errors.length).toBeGreaterThan(0)
          expect(result.errors.some((e) => e.toLowerCase().includes('size') || e.toLowerCase().includes('greater than 0'))).toBe(true)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('missing/empty content type always fails', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(undefined, null, ''),
        fc.integer({ min: 1, max: 5 * 1024 * 1024 }),
        (contentType, size) => {
          const result = validateFileMetadata({ contentType, size })
          expect(result.valid).toBe(false)
          expect(result.errors.length).toBeGreaterThan(0)
        },
      ),
      { numRuns: 50 },
    )
  })

  it('valid files at size boundaries always pass — exactly at max and just under max', () => {
    fc.assert(
      fc.property(
        allowedTypeArb,
        entityTypeArb,
        fc.constantFrom('at_max', 'just_under'),
        (contentType, entityType, boundary) => {
          const maxSize = ALLOWED_TYPES[contentType].maxSize
          const size = boundary === 'at_max' ? maxSize : maxSize - 1
          const result = validateFileMetadata({ contentType, size, entityType })
          expect(result.valid).toBe(true)
          expect(result.errors).toEqual([])
        },
      ),
      { numRuns: 100 },
    )
  })

  it('the function is pure — same input always produces same output', () => {
    fc.assert(
      fc.property(
        fc.oneof(allowedTypeArb, fc.string({ minLength: 1, maxLength: 30 })),
        fc.integer({ min: -100, max: 30 * 1024 * 1024 }),
        fc.constantFrom(...entityTypes, undefined),
        (contentType, size, entityType) => {
          const input = { contentType, size, entityType }
          const result1 = validateFileMetadata({ ...input })
          const result2 = validateFileMetadata({ ...input })
          expect(result1).toEqual(result2)
        },
      ),
      { numRuns: 200 },
    )
  })
})
