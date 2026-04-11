import { describe, it, expect } from 'vitest'
import { validateCreateBooking, validateRescheduleBooking } from './booking.js'

const UUID = '550e8400-e29b-41d4-a716-446655440000'

describe('validateCreateBooking', () => {
  const valid = { serviceId: UUID, dates: [1700000000], resourceIds: [UUID] }

  it('returns empty array for valid payload', () => {
    expect(validateCreateBooking(valid)).toEqual([])
  })

  it('returns error for missing serviceId', () => {
    expect(validateCreateBooking({ ...valid, serviceId: undefined })).toContain(
      'serviceId is required',
    )
  })

  it('returns error for invalid serviceId UUID', () => {
    expect(validateCreateBooking({ ...valid, serviceId: 'bad' })).toContain(
      'serviceId must be a valid UUID',
    )
  })

  it('returns error for empty dates', () => {
    expect(validateCreateBooking({ ...valid, dates: [] })).toContain(
      'dates must be a non-empty array',
    )
  })

  it('returns error for empty resourceIds', () => {
    expect(validateCreateBooking({ ...valid, resourceIds: [] })).toContain(
      'resourceIds must be a non-empty array',
    )
  })

  it('returns error for invalid UUID in resourceIds', () => {
    const errors = validateCreateBooking({ ...valid, resourceIds: ['bad'] })
    expect(errors).toContain('resourceIds[0] must be a valid UUID')
  })
})

describe('validateRescheduleBooking', () => {
  it('returns empty array for valid payload', () => {
    expect(validateRescheduleBooking({ sessionId: UUID, newDate: 1700000000 })).toEqual([])
  })

  it('returns error for missing sessionId', () => {
    expect(validateRescheduleBooking({ newDate: 1700000000 })).toContain('sessionId is required')
  })

  it('returns error for missing newDate', () => {
    expect(validateRescheduleBooking({ sessionId: UUID })).toContain('newDate is required')
  })
})
