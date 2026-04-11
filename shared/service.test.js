import { describe, it, expect } from 'vitest'
import { validateCreateService, validateUpdateService } from './service.js'

const UUID = '550e8400-e29b-41d4-a716-446655440000'

describe('validateCreateService', () => {
  const valid = { name: 'Dog Walking', type: 'walking', companyId: UUID }

  it('returns empty array for valid payload', () => {
    expect(validateCreateService(valid)).toEqual([])
  })

  it('returns error for missing name', () => {
    expect(validateCreateService({ ...valid, name: '' })).toContain('name is required')
  })

  it('returns error for missing type', () => {
    expect(validateCreateService({ ...valid, type: '' })).toContain('type is required')
  })

  it('returns error for invalid companyId', () => {
    expect(validateCreateService({ ...valid, companyId: 'bad' })).toContain(
      'companyId must be a valid UUID',
    )
  })

  it('returns error for invalid bookingFlowType', () => {
    expect(validateCreateService({ ...valid, bookingFlowType: 'invalid' })).toContain(
      'bookingFlowType must be one of: drop_off_first, pickup_first, check_in_out, bidirectional',
    )
  })

  it('accepts valid bookingFlowType', () => {
    expect(validateCreateService({ ...valid, bookingFlowType: 'pickup_first' })).toEqual([])
  })

  it('returns error for negative pricing', () => {
    expect(validateCreateService({ ...valid, pricing: -1 })).toContain(
      'pricing must be a non-negative integer',
    )
  })

  it('returns error for non-integer pricing', () => {
    expect(validateCreateService({ ...valid, pricing: 10.5 })).toContain(
      'pricing must be a non-negative integer',
    )
  })
})

describe('validateUpdateService', () => {
  it('returns empty array when at least one field provided', () => {
    expect(validateUpdateService({ name: 'Updated' })).toEqual([])
  })

  it('returns error when no fields provided', () => {
    expect(validateUpdateService({})).toContain('at least one field is required')
  })
})
