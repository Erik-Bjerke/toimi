import { describe, it, expect } from 'vitest'
import {
  validateOtpRequest,
  validateLoginPayload,
  validatePasswordPayload,
  validateShadowLoginPayload,
} from './auth.js'

describe('validateOtpRequest', () => {
  it('returns empty array for valid GB phone', () => {
    expect(validateOtpRequest({ phone: '+447492423254' })).toEqual([])
  })

  it('returns empty array for valid local GB phone', () => {
    expect(validateOtpRequest({ phone: '07492423254' })).toEqual([])
  })

  it('returns error when phone is missing', () => {
    expect(validateOtpRequest({})).toEqual(['phone is required'])
  })

  it('returns error for invalid phone format', () => {
    expect(validateOtpRequest({ phone: '123' })).toEqual(['phone format is invalid'])
  })

  it('returns error for null payload', () => {
    expect(validateOtpRequest(null)).toEqual(['payload is required'])
  })
})

describe('validateLoginPayload', () => {
  it('returns empty array for valid OTP login', () => {
    expect(validateLoginPayload({ phone: '+447492423254', code: '123456' })).toEqual([])
  })

  it('returns empty array for valid password login', () => {
    expect(validateLoginPayload({ phone: '+447492423254', password: 'secret123' })).toEqual([])
  })

  it('returns error when neither code nor password provided', () => {
    const errors = validateLoginPayload({ phone: '+447492423254' })
    expect(errors).toContain('either code or password is required')
  })

  it('returns error when phone is missing', () => {
    const errors = validateLoginPayload({ code: '123456' })
    expect(errors).toContain('phone is required')
  })
})

describe('validatePasswordPayload', () => {
  it('returns empty array for valid password', () => {
    expect(validatePasswordPayload({ newPassword: 'longpassword' })).toEqual([])
  })

  it('returns error when newPassword is missing', () => {
    expect(validatePasswordPayload({})).toEqual(['newPassword is required'])
  })

  it('returns error when newPassword is too short', () => {
    expect(validatePasswordPayload({ newPassword: 'short' })).toEqual([
      'newPassword must be at least 8 characters',
    ])
  })
})

describe('validateShadowLoginPayload', () => {
  it('returns empty array for valid UUID', () => {
    expect(
      validateShadowLoginPayload({ userId: '550e8400-e29b-41d4-a716-446655440000' }),
    ).toEqual([])
  })

  it('returns error when userId is missing', () => {
    expect(validateShadowLoginPayload({})).toEqual(['userId is required'])
  })

  it('returns error for invalid UUID', () => {
    expect(validateShadowLoginPayload({ userId: 'not-a-uuid' })).toEqual([
      'userId must be a valid UUID',
    ])
  })
})
