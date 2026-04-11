import { describe, it, expect } from 'vitest'
import {
  validateStatusTransition,
  validateSessionReport,
  validateCancelSession,
} from './serviceSession.js'

const UUID = '550e8400-e29b-41d4-a716-446655440000'

describe('validateStatusTransition', () => {
  it('returns empty array for valid payload', () => {
    expect(validateStatusTransition({ sessionId: UUID, newStatus: 'in_progress' })).toEqual([])
  })

  it('returns error for missing sessionId', () => {
    expect(validateStatusTransition({ newStatus: 'done' })).toContain('sessionId is required')
  })

  it('returns error for missing newStatus', () => {
    expect(validateStatusTransition({ sessionId: UUID })).toContain('newStatus is required')
  })
})

describe('validateSessionReport', () => {
  it('returns empty array when checkInTime provided', () => {
    expect(validateSessionReport({ checkInTime: 1700000000 })).toEqual([])
  })

  it('returns empty array when notes provided', () => {
    expect(validateSessionReport({ notes: 'all good' })).toEqual([])
  })

  it('returns error when no fields provided', () => {
    expect(validateSessionReport({})).toContain(
      'at least one field is required (checkInTime, checkOutTime, or notes)',
    )
  })
})

describe('validateCancelSession', () => {
  it('returns empty array for valid payload', () => {
    expect(validateCancelSession({ sessionId: UUID })).toEqual([])
  })

  it('returns error for missing sessionId', () => {
    expect(validateCancelSession({})).toContain('sessionId is required')
  })

  it('returns error for invalid UUID', () => {
    expect(validateCancelSession({ sessionId: 'bad' })).toContain(
      'sessionId must be a valid UUID',
    )
  })
})
