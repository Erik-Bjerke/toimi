import { describe, it, expect } from 'vitest'
import {
  validateSignupStartPayload,
  validateSignupCompanyPayload,
  validateSignupJoinPayload,
  validateSignupPaymentPayload,
} from './auth.js'

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000'

describe('validateSignupStartPayload', () => {
  it('returns empty array for valid payload', () => {
    expect(validateSignupStartPayload({ phone: '+447492423254', name: 'John' })).toEqual([])
  })

  it('returns empty array with optional valid email', () => {
    expect(
      validateSignupStartPayload({ phone: '+447492423254', name: 'John', email: 'john@example.com' }),
    ).toEqual([])
  })

  it('returns error when phone is missing', () => {
    expect(validateSignupStartPayload({ name: 'John' })).toContain('phone is required')
  })

  it('returns error for invalid phone', () => {
    expect(validateSignupStartPayload({ phone: '123', name: 'John' })).toContain('phone format is invalid')
  })

  it('returns error when name is missing', () => {
    expect(validateSignupStartPayload({ phone: '+447492423254' })).toContain('name is required')
  })

  it('returns error when name is whitespace only', () => {
    expect(validateSignupStartPayload({ phone: '+447492423254', name: '   ' })).toContain('name is required')
  })

  it('returns error for invalid email format', () => {
    const errors = validateSignupStartPayload({ phone: '+447492423254', name: 'John', email: 'bad-email' })
    expect(errors).toContain('email format is invalid')
  })

  it('allows null email without error', () => {
    expect(validateSignupStartPayload({ phone: '+447492423254', name: 'John', email: null })).toEqual([])
  })

  it('allows empty string email without error', () => {
    expect(validateSignupStartPayload({ phone: '+447492423254', name: 'John', email: '' })).toEqual([])
  })

  it('returns error for null payload', () => {
    expect(validateSignupStartPayload(null)).toEqual(['payload is required'])
  })
})

describe('validateSignupCompanyPayload', () => {
  const valid = { phone: '+447492423254', code: '123456', name: 'John', companyName: 'Acme' }

  it('returns empty array for valid payload', () => {
    expect(validateSignupCompanyPayload(valid)).toEqual([])
  })

  it('returns error when phone is missing', () => {
    const { phone, ...rest } = valid
    expect(validateSignupCompanyPayload(rest)).toContain('phone is required')
  })

  it('returns error for invalid phone', () => {
    expect(validateSignupCompanyPayload({ ...valid, phone: '123' })).toContain('phone format is invalid')
  })

  it('returns error when code is missing', () => {
    const { code, ...rest } = valid
    expect(validateSignupCompanyPayload(rest)).toContain('code is required')
  })

  it('returns error when name is missing', () => {
    const { name, ...rest } = valid
    expect(validateSignupCompanyPayload(rest)).toContain('name is required')
  })

  it('returns error when companyName is missing', () => {
    const { companyName, ...rest } = valid
    expect(validateSignupCompanyPayload(rest)).toContain('companyName is required')
  })

  it('returns error when companyName is whitespace only', () => {
    expect(validateSignupCompanyPayload({ ...valid, companyName: '   ' })).toContain('companyName is required')
  })

  it('returns error for invalid email', () => {
    expect(validateSignupCompanyPayload({ ...valid, email: 'bad' })).toContain('email format is invalid')
  })

  it('returns error for null payload', () => {
    expect(validateSignupCompanyPayload(null)).toEqual(['payload is required'])
  })
})

describe('validateSignupJoinPayload', () => {
  const valid = { phone: '+447492423254', code: '123456', name: 'John', invitationId: VALID_UUID }

  it('returns empty array for valid payload', () => {
    expect(validateSignupJoinPayload(valid)).toEqual([])
  })

  it('returns error when invitationId is missing', () => {
    const { invitationId, ...rest } = valid
    expect(validateSignupJoinPayload(rest)).toContain('invitationId is required')
  })

  it('returns error for invalid invitationId UUID', () => {
    expect(validateSignupJoinPayload({ ...valid, invitationId: 'not-a-uuid' })).toContain(
      'invitationId must be a valid UUID',
    )
  })

  it('returns error when phone is missing', () => {
    const { phone, ...rest } = valid
    expect(validateSignupJoinPayload(rest)).toContain('phone is required')
  })

  it('returns error when code is missing', () => {
    const { code, ...rest } = valid
    expect(validateSignupJoinPayload(rest)).toContain('code is required')
  })

  it('returns error when name is missing', () => {
    const { name, ...rest } = valid
    expect(validateSignupJoinPayload(rest)).toContain('name is required')
  })

  it('returns error for null payload', () => {
    expect(validateSignupJoinPayload(null)).toEqual(['payload is required'])
  })
})

describe('validateSignupPaymentPayload', () => {
  it('returns empty array for valid payload', () => {
    expect(validateSignupPaymentPayload({ companyId: VALID_UUID })).toEqual([])
  })

  it('returns error when companyId is missing', () => {
    expect(validateSignupPaymentPayload({})).toContain('companyId is required')
  })

  it('returns error for invalid companyId UUID', () => {
    expect(validateSignupPaymentPayload({ companyId: 'not-a-uuid' })).toContain(
      'companyId must be a valid UUID',
    )
  })

  it('returns error for null payload', () => {
    expect(validateSignupPaymentPayload(null)).toEqual(['payload is required'])
  })
})
