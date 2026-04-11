import { describe, it, expect } from 'vitest'
import {
  isValidPhone,
  isValidEmail,
  isValidUUID,
  validateCreateUser,
  validateUpdateUser,
  validateBulkCreateUsers,
} from './user.js'

describe('isValidPhone', () => {
  it('accepts GB local number', () => expect(isValidPhone('07492423254')).toBe(true))
  it('accepts GB international', () => expect(isValidPhone('+447492423254')).toBe(true))
  it('accepts PL international', () => expect(isValidPhone('+48123456789')).toBe(true))
  it('accepts US international', () => expect(isValidPhone('+11234567890')).toBe(true))
  it('rejects short number', () => expect(isValidPhone('123')).toBe(false))
  it('rejects non-string', () => expect(isValidPhone(123)).toBe(false))
})

describe('isValidEmail', () => {
  it('accepts valid email', () => expect(isValidEmail('test@example.com')).toBe(true))
  it('rejects missing @', () => expect(isValidEmail('testexample.com')).toBe(false))
  it('rejects non-string', () => expect(isValidEmail(null)).toBe(false))
})

describe('isValidUUID', () => {
  it('accepts valid UUID', () =>
    expect(isValidUUID('550e8400-e29b-41d4-a716-446655440000')).toBe(true))
  it('rejects invalid string', () => expect(isValidUUID('not-uuid')).toBe(false))
})

describe('validateCreateUser', () => {
  const valid = { name: 'John', phone: '+447492423254', role: 'client' }

  it('returns empty array for valid payload', () => {
    expect(validateCreateUser(valid)).toEqual([])
  })

  it('returns error for missing name', () => {
    expect(validateCreateUser({ ...valid, name: '' })).toContain('name is required')
  })

  it('returns error for invalid phone', () => {
    expect(validateCreateUser({ ...valid, phone: '123' })).toContain('phone format is invalid')
  })

  it('returns error for invalid role', () => {
    expect(validateCreateUser({ ...valid, role: 'superuser' })).toContain(
      'role must be one of: admin, staff, client, guest',
    )
  })

  it('returns error for invalid email if provided', () => {
    expect(validateCreateUser({ ...valid, email: 'bad' })).toContain('email format is invalid')
  })

  it('accepts valid email', () => {
    expect(validateCreateUser({ ...valid, email: 'a@b.com' })).toEqual([])
  })
})

describe('validateUpdateUser', () => {
  it('returns empty array when at least one field provided', () => {
    expect(validateUpdateUser({ name: 'Jane' })).toEqual([])
  })

  it('returns error when no fields provided', () => {
    expect(validateUpdateUser({})).toContain('at least one field is required')
  })

  it('returns error for invalid phone if provided', () => {
    expect(validateUpdateUser({ phone: 'bad' })).toContain('phone format is invalid')
  })
})

describe('validateBulkCreateUsers', () => {
  it('returns empty array for valid array', () => {
    expect(
      validateBulkCreateUsers([{ name: 'A', phone: '+447492423254', role: 'client' }]),
    ).toEqual([])
  })

  it('returns error for non-array', () => {
    expect(validateBulkCreateUsers('not-array')).toContain('users must be an array')
  })

  it('returns error for empty array', () => {
    expect(validateBulkCreateUsers([])).toContain('users array is empty')
  })

  it('returns indexed errors for invalid items', () => {
    const errors = validateBulkCreateUsers([{ name: '', phone: '', role: '' }])
    expect(errors.some((e) => e.startsWith('users[0]:'))).toBe(true)
  })
})
