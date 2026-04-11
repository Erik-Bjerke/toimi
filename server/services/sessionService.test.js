import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { calculateLateFee, getLateFeeFromNotes, getReceiptFromNotes } from './sessionService.js'

// Mock the pricingService import used by calculateLateFee
vi.mock('../services/pricingService.js', () => ({
  calculateSessionLateReturnFee: ({ feeType, feeAmount, graceHours, hoursOverdue }) => {
    const effectiveHours = hoursOverdue - graceHours
    if (effectiveHours <= 0) return 0
    switch (feeType) {
      case 'flat': return Math.max(0, feeAmount)
      case 'per_hour': return Math.max(0, feeAmount * Math.ceil(effectiveHours))
      case 'per_day': return Math.max(0, feeAmount * Math.ceil(effectiveHours / 24))
      default: return 0
    }
  },
}))

describe('calculateLateFee', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('calculates flat fee when overdue past grace period', () => {
    const now = new Date('2024-06-15T14:00:00Z')
    vi.setSystemTime(now)

    const session = { end_time: '2024-06-15T10:00:00Z' }
    const service = {
      late_return_fee_type: 'flat',
      late_return_fee_amount: 500,
      late_return_grace_hours: 2,
    }

    const result = calculateLateFee(session, service)
    expect(result.feeAmount).toBe(500)
    expect(result.feeType).toBe('flat')
    expect(result.graceHours).toBe(2)
    expect(result.hoursOverdue).toBe(4)
    expect(result.calculatedAt).toBe(now.toISOString())
  })

  it('returns zero fee when within grace period', () => {
    const now = new Date('2024-06-15T11:00:00Z')
    vi.setSystemTime(now)

    const session = { end_time: '2024-06-15T10:00:00Z' }
    const service = {
      late_return_fee_type: 'flat',
      late_return_fee_amount: 500,
      late_return_grace_hours: 2,
    }

    const result = calculateLateFee(session, service)
    expect(result.feeAmount).toBe(0)
  })

  it('calculates per_hour fee correctly', () => {
    const now = new Date('2024-06-15T15:30:00Z')
    vi.setSystemTime(now)

    const session = { end_time: '2024-06-15T10:00:00Z' }
    const service = {
      late_return_fee_type: 'per_hour',
      late_return_fee_amount: 200,
      late_return_grace_hours: 1,
    }

    // 5.5 hours overdue, 1 hour grace = 4.5 effective hours, ceil = 5
    const result = calculateLateFee(session, service)
    expect(result.feeAmount).toBe(200 * 5)
    expect(result.feeType).toBe('per_hour')
  })

  it('calculates per_day fee correctly', () => {
    const now = new Date('2024-06-17T12:00:00Z')
    vi.setSystemTime(now)

    const session = { end_time: '2024-06-15T10:00:00Z' }
    const service = {
      late_return_fee_type: 'per_day',
      late_return_fee_amount: 1000,
      late_return_grace_hours: 0,
    }

    // 50 hours overdue, 0 grace = 50 effective hours, ceil(50/24) = 3 days
    const result = calculateLateFee(session, service)
    expect(result.feeAmount).toBe(1000 * 3)
    expect(result.feeType).toBe('per_day')
  })

  it('defaults to flat fee type when not configured', () => {
    const now = new Date('2024-06-15T14:00:00Z')
    vi.setSystemTime(now)

    const session = { end_time: '2024-06-15T10:00:00Z' }
    const service = {
      late_return_fee_type: null,
      late_return_fee_amount: 300,
      late_return_grace_hours: 0,
    }

    const result = calculateLateFee(session, service)
    expect(result.feeType).toBe('flat')
    expect(result.feeAmount).toBe(300)
  })

  it('handles numeric end_time (epoch ms)', () => {
    const endTime = new Date('2024-06-15T10:00:00Z').getTime()
    const now = new Date('2024-06-15T14:00:00Z')
    vi.setSystemTime(now)

    const session = { end_time: endTime }
    const service = {
      late_return_fee_type: 'flat',
      late_return_fee_amount: 500,
      late_return_grace_hours: 0,
    }

    const result = calculateLateFee(session, service)
    expect(result.feeAmount).toBe(500)
    expect(result.hoursOverdue).toBe(4)
  })
})

describe('getLateFeeFromNotes', () => {
  it('returns parsed late fee from notes', () => {
    const feeData = { feeAmount: 500, feeType: 'flat', hoursOverdue: 4, graceHours: 2, calculatedAt: '2024-06-15T14:00:00Z' }
    const notes = [
      { note: 'Some general note' },
      { note: `[LATE_FEE] ${JSON.stringify(feeData)}` },
    ]

    const result = getLateFeeFromNotes(notes)
    expect(result).toEqual(feeData)
  })

  it('returns null when no late fee note exists', () => {
    const notes = [
      { note: 'Some general note' },
      { note: '[RECEIPT] {"referenceNumber":"ABC"}' },
    ]

    expect(getLateFeeFromNotes(notes)).toBeNull()
  })

  it('returns null for malformed JSON', () => {
    const notes = [{ note: '[LATE_FEE] {invalid json' }]
    expect(getLateFeeFromNotes(notes)).toBeNull()
  })

  it('returns null for empty notes array', () => {
    expect(getLateFeeFromNotes([])).toBeNull()
  })
})
