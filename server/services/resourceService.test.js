import { describe, it, expect } from 'vitest'
import { computeExpiryStatus } from './resourceService.js'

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
    // Default 14 days → expiring_soon
    expect(computeExpiryStatus({ next_due_date: in5Days.toISOString() })).toBe('expiring_soon')
    // Custom 3 days → valid (5 > 3)
    expect(computeExpiryStatus({ next_due_date: in5Days.toISOString() }, 3)).toBe('valid')
  })

  it('returns "expiring_soon" for today (due date = today)', () => {
    const today = new Date()
    expect(computeExpiryStatus({ next_due_date: today.toISOString() })).toBe('expiring_soon')
  })
})
