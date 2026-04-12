import { describe, it, expect } from 'vitest'
import { formatDate, formatTime, startOfDay, endOfDay, addDays, getWeekday, isWeekday } from './dates.js'

describe('formatDate', () => {
  it('formats a standard date as YYYY-MM-DD', () => {
    expect(formatDate(new Date(2024, 5, 15))).toBe('2024-06-15')
  })

  it('pads single-digit month and day', () => {
    expect(formatDate(new Date(2024, 0, 5))).toBe('2024-01-05')
  })

  it('handles Jan 1', () => {
    expect(formatDate(new Date(2024, 0, 1))).toBe('2024-01-01')
  })

  it('handles Dec 31', () => {
    expect(formatDate(new Date(2024, 11, 31))).toBe('2024-12-31')
  })
})

describe('formatTime', () => {
  it('formats midnight as 00:00', () => {
    const d = new Date(2024, 0, 1, 0, 0)
    expect(formatTime(d)).toBe('00:00')
  })

  it('formats noon as 12:00', () => {
    const d = new Date(2024, 0, 1, 12, 0)
    expect(formatTime(d)).toBe('12:00')
  })

  it('pads single-digit hours and minutes', () => {
    const d = new Date(2024, 0, 1, 3, 7)
    expect(formatTime(d)).toBe('03:07')
  })

  it('formats 23:59', () => {
    const d = new Date(2024, 0, 1, 23, 59)
    expect(formatTime(d)).toBe('23:59')
  })
})

describe('startOfDay', () => {
  it('sets time to 00:00:00.000', () => {
    const d = startOfDay(new Date(2024, 5, 15, 14, 30, 45, 123))
    expect(d.getHours()).toBe(0)
    expect(d.getMinutes()).toBe(0)
    expect(d.getSeconds()).toBe(0)
    expect(d.getMilliseconds()).toBe(0)
  })

  it('preserves the date', () => {
    const d = startOfDay(new Date(2024, 5, 15, 14, 30))
    expect(d.getFullYear()).toBe(2024)
    expect(d.getMonth()).toBe(5)
    expect(d.getDate()).toBe(15)
  })

  it('does not mutate the original date', () => {
    const original = new Date(2024, 5, 15, 14, 30)
    startOfDay(original)
    expect(original.getHours()).toBe(14)
  })
})

describe('endOfDay', () => {
  it('sets time to 23:59:59.999', () => {
    const d = endOfDay(new Date(2024, 5, 15, 3, 0))
    expect(d.getHours()).toBe(23)
    expect(d.getMinutes()).toBe(59)
    expect(d.getSeconds()).toBe(59)
    expect(d.getMilliseconds()).toBe(999)
  })

  it('preserves the date', () => {
    const d = endOfDay(new Date(2024, 5, 15, 3, 0))
    expect(d.getFullYear()).toBe(2024)
    expect(d.getMonth()).toBe(5)
    expect(d.getDate()).toBe(15)
  })

  it('does not mutate the original date', () => {
    const original = new Date(2024, 5, 15, 3, 0)
    endOfDay(original)
    expect(original.getHours()).toBe(3)
  })
})

describe('addDays', () => {
  it('adds positive days', () => {
    const d = addDays(new Date(2024, 0, 1), 5)
    expect(d.getDate()).toBe(6)
    expect(d.getMonth()).toBe(0)
  })

  it('subtracts with negative days', () => {
    const d = addDays(new Date(2024, 0, 10), -3)
    expect(d.getDate()).toBe(7)
  })

  it('crosses month boundary', () => {
    const d = addDays(new Date(2024, 0, 30), 5)
    expect(d.getMonth()).toBe(1) // February
    expect(d.getDate()).toBe(4)
  })

  it('does not mutate the original date', () => {
    const original = new Date(2024, 0, 1)
    addDays(original, 10)
    expect(original.getDate()).toBe(1)
  })
})

describe('getWeekday', () => {
  // 2024-01-01 is a Monday
  it('returns 1 for Monday', () => {
    expect(getWeekday(new Date(2024, 0, 1))).toBe(1)
  })

  it('returns 2 for Tuesday', () => {
    expect(getWeekday(new Date(2024, 0, 2))).toBe(2)
  })

  it('returns 3 for Wednesday', () => {
    expect(getWeekday(new Date(2024, 0, 3))).toBe(3)
  })

  it('returns 4 for Thursday', () => {
    expect(getWeekday(new Date(2024, 0, 4))).toBe(4)
  })

  it('returns 5 for Friday', () => {
    expect(getWeekday(new Date(2024, 0, 5))).toBe(5)
  })

  it('returns 6 for Saturday', () => {
    expect(getWeekday(new Date(2024, 0, 6))).toBe(6)
  })

  it('returns 7 for Sunday', () => {
    expect(getWeekday(new Date(2024, 0, 7))).toBe(7)
  })
})

describe('isWeekday', () => {
  it('returns true when weekday is in the array', () => {
    // Monday
    expect(isWeekday(new Date(2024, 0, 1), [1, 3, 5])).toBe(true)
  })

  it('returns false when weekday is not in the array', () => {
    // Tuesday
    expect(isWeekday(new Date(2024, 0, 2), [1, 3, 5])).toBe(false)
  })

  it('works with all weekdays included', () => {
    expect(isWeekday(new Date(2024, 0, 7), [1, 2, 3, 4, 5, 6, 7])).toBe(true)
  })

  it('works with empty weekdays array', () => {
    expect(isWeekday(new Date(2024, 0, 1), [])).toBe(false)
  })
})
