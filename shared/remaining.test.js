import { describe, it, expect } from 'vitest'
import { validateCreateResource, validateUpdateResource, validateResourceRecord } from './resource.js'
import { validateUpdateCompany, validateCompanySettings, validateWorkdays } from './company.js'
import { validateCreateInvoice, validateInvoiceItem } from './invoice.js'
import { validateCreatePayout } from './payout.js'
import { validateSendMessage, validateCreateGroup } from './chat.js'
import { validateCreateMandate } from './recurringBooking.js'
import { validateCheckout } from './subscription.js'
import { validateUpdateConfig } from './instanceConfig.js'

const UUID = '550e8400-e29b-41d4-a716-446655440000'

describe('resource validators', () => {
  it('validateCreateResource accepts valid payload', () => {
    expect(validateCreateResource({ name: 'Rex', ownerId: UUID, companyId: UUID })).toEqual([])
  })

  it('validateCreateResource rejects missing name', () => {
    expect(validateCreateResource({ ownerId: UUID, companyId: UUID })).toContain('name is required')
  })

  it('validateCreateResource rejects invalid ownerId', () => {
    expect(validateCreateResource({ name: 'Rex', ownerId: 'bad', companyId: UUID })).toContain(
      'ownerId must be a valid UUID',
    )
  })

  it('validateUpdateResource accepts valid payload', () => {
    expect(validateUpdateResource({ name: 'Updated' })).toEqual([])
  })

  it('validateUpdateResource rejects empty payload', () => {
    expect(validateUpdateResource({})).toContain('at least one field is required (name or data)')
  })

  it('validateResourceRecord accepts valid payload', () => {
    expect(validateResourceRecord({ recordType: 'vaccination' })).toEqual([])
  })

  it('validateResourceRecord rejects missing recordType', () => {
    expect(validateResourceRecord({})).toContain('recordType is required')
  })
})

describe('company validators', () => {
  it('validateUpdateCompany accepts valid payload', () => {
    expect(validateUpdateCompany({ name: 'Acme' })).toEqual([])
  })

  it('validateUpdateCompany rejects empty payload', () => {
    expect(validateUpdateCompany({})).toContain('at least one field is required')
  })

  it('validateCompanySettings accepts valid payload', () => {
    expect(validateCompanySettings({ key: 'theme', value: 'dark' })).toEqual([])
  })

  it('validateCompanySettings rejects missing key', () => {
    expect(validateCompanySettings({ value: 'dark' })).toContain(
      'key is required and must be a string',
    )
  })

  it('validateCompanySettings rejects missing value', () => {
    expect(validateCompanySettings({ key: 'theme' })).toContain('value is required')
  })

  it('validateWorkdays accepts valid payload', () => {
    expect(validateWorkdays({ monday: true, friday: false })).toEqual([])
  })

  it('validateWorkdays rejects unknown day', () => {
    expect(validateWorkdays({ funday: true })).toContain('unknown day key: funday')
  })

  it('validateWorkdays rejects non-boolean value', () => {
    expect(validateWorkdays({ monday: 'yes' })).toContain('monday must be a boolean')
  })
})

describe('invoice validators', () => {
  it('validateCreateInvoice accepts valid payload', () => {
    expect(validateCreateInvoice({ companyId: UUID, userId: UUID })).toEqual([])
  })

  it('validateCreateInvoice rejects invalid companyId', () => {
    expect(validateCreateInvoice({ companyId: 'bad', userId: UUID })).toContain(
      'companyId must be a valid UUID',
    )
  })

  it('validateCreateInvoice validates items if provided', () => {
    const errors = validateCreateInvoice({
      companyId: UUID,
      userId: UUID,
      items: [{ description: '', amount: 100 }],
    })
    expect(errors.some((e) => e.includes('items[0]'))).toBe(true)
  })

  it('validateInvoiceItem accepts valid item', () => {
    expect(validateInvoiceItem({ description: 'Walk', amount: 1000 })).toEqual([])
  })

  it('validateInvoiceItem rejects non-integer amount', () => {
    expect(validateInvoiceItem({ description: 'Walk', amount: 10.5 })).toContain(
      'amount must be an integer',
    )
  })
})

describe('payout validators', () => {
  it('validateCreatePayout accepts valid payload', () => {
    expect(validateCreatePayout({ companyId: UUID })).toEqual([])
  })

  it('validateCreatePayout rejects invalid UUID', () => {
    expect(validateCreatePayout({ companyId: 'bad' })).toContain(
      'companyId must be a valid UUID',
    )
  })
})

describe('chat validators', () => {
  it('validateSendMessage accepts message', () => {
    expect(validateSendMessage({ toUserId: UUID, message: 'hi' })).toEqual([])
  })

  it('validateSendMessage accepts fileKey', () => {
    expect(validateSendMessage({ toUserId: UUID, fileKey: 'uploads/file.jpg' })).toEqual([])
  })

  it('validateSendMessage rejects neither message nor fileKey', () => {
    expect(validateSendMessage({ toUserId: UUID })).toContain(
      'at least message or fileKey is required',
    )
  })

  it('validateCreateGroup accepts valid payload', () => {
    expect(validateCreateGroup({ name: 'Team', memberIds: [UUID] })).toEqual([])
  })

  it('validateCreateGroup rejects empty memberIds', () => {
    expect(validateCreateGroup({ name: 'Team', memberIds: [] })).toContain(
      'memberIds must be a non-empty array',
    )
  })
})

describe('recurringBooking validators', () => {
  it('validateCreateMandate accepts valid payload', () => {
    expect(
      validateCreateMandate({
        serviceId: UUID,
        resourceIds: [UUID],
        scheduleType: 'weekly',
        scheduleConfig: { days: [1, 3, 5] },
        startDate: '2024-01-01',
      }),
    ).toEqual([])
  })

  it('validateCreateMandate rejects invalid scheduleType', () => {
    const errors = validateCreateMandate({
      serviceId: UUID,
      resourceIds: [UUID],
      scheduleType: 'daily',
      scheduleConfig: {},
      startDate: '2024-01-01',
    })
    expect(errors).toContain(
      'scheduleType must be one of: weekly, monthly_by_day, monthly_by_weekday, end_of_month',
    )
  })
})

describe('subscription validators', () => {
  it('validateCheckout accepts valid payload', () => {
    expect(validateCheckout({ planId: 'pro_monthly' })).toEqual([])
  })

  it('validateCheckout rejects missing planId', () => {
    expect(validateCheckout({})).toContain('planId is required')
  })
})

describe('instanceConfig validators', () => {
  it('validateUpdateConfig accepts valid payload', () => {
    expect(validateUpdateConfig({ industry: 'dog_walking' })).toEqual([])
  })

  it('validateUpdateConfig rejects empty payload', () => {
    expect(validateUpdateConfig({})).toContain('at least one field is required')
  })

  it('validateUpdateConfig rejects invalid industry', () => {
    expect(validateUpdateConfig({ industry: 'rocket_science' })).toContain(
      'industry must be one of: dog_walking, pet_hotel, kennel, cattery, hair_salon, beauty_salon, spa, gym, general_booking',
    )
  })
})
