import { describe, it, expect, vi, beforeEach } from 'vitest'
import { requireRole, requirePermission } from './permissionMiddleware.js'

// Mock h3 auto-imports that Nuxt provides globally
let capturedHandler

vi.stubGlobal('defineEventHandler', (handler) => {
  capturedHandler = handler
  return handler
})

vi.stubGlobal('createError', (opts) => {
  const err = new Error(opts.message)
  err.statusCode = opts.statusCode
  return err
})

function makeEvent({ user, membership } = {}) {
  return {
    context: {
      auth: user ? { user, membership } : undefined,
    },
  }
}

describe('requireRole', () => {
  it('super_admin bypasses all role checks', () => {
    requireRole('admin', 'staff')
    const event = makeEvent({
      user: { is_super_admin: true },
      membership: null,
    })
    expect(() => capturedHandler(event)).not.toThrow()
  })

  it('throws 401 when auth is missing', () => {
    requireRole('admin')
    const event = { context: {} }
    expect(() => capturedHandler(event)).toThrow('Authentication required')
    try {
      capturedHandler(event)
    } catch (e) {
      expect(e.statusCode).toBe(401)
    }
  })

  it('throws 401 when user is missing', () => {
    requireRole('admin')
    const event = { context: { auth: {} } }
    expect(() => capturedHandler(event)).toThrow('Authentication required')
  })

  it('throws 403 when membership is missing', () => {
    requireRole('admin')
    const event = makeEvent({
      user: { is_super_admin: false },
      membership: null,
    })
    expect(() => capturedHandler(event)).toThrow('No active company membership')
    try {
      capturedHandler(event)
    } catch (e) {
      expect(e.statusCode).toBe(403)
    }
  })

  it('passes when user has matching role', () => {
    requireRole('admin', 'staff')
    const event = makeEvent({
      user: { is_super_admin: false },
      membership: { role: 'staff' },
    })
    expect(() => capturedHandler(event)).not.toThrow()
  })

  it('throws 403 when user role does not match', () => {
    requireRole('admin')
    const event = makeEvent({
      user: { is_super_admin: false },
      membership: { role: 'client' },
    })
    expect(() => capturedHandler(event)).toThrow('Required role: admin')
    try {
      capturedHandler(event)
    } catch (e) {
      expect(e.statusCode).toBe(403)
    }
  })

  it('shows all allowed roles in error message', () => {
    requireRole('admin', 'staff')
    const event = makeEvent({
      user: { is_super_admin: false },
      membership: { role: 'client' },
    })
    try {
      capturedHandler(event)
    } catch (e) {
      expect(e.message).toBe('Required role: admin or staff')
    }
  })
})

describe('requirePermission', () => {
  it('super_admin bypasses all permission checks', () => {
    requirePermission('BOOKINGS_VIEW')
    const event = makeEvent({
      user: { is_super_admin: true },
      membership: null,
    })
    expect(() => capturedHandler(event)).not.toThrow()
  })

  it('throws 401 when auth is missing', () => {
    requirePermission('BOOKINGS_VIEW')
    const event = { context: {} }
    expect(() => capturedHandler(event)).toThrow('Authentication required')
    try {
      capturedHandler(event)
    } catch (e) {
      expect(e.statusCode).toBe(401)
    }
  })

  it('throws 403 when membership is missing', () => {
    requirePermission('BOOKINGS_VIEW')
    const event = makeEvent({
      user: { is_super_admin: false },
      membership: null,
    })
    expect(() => capturedHandler(event)).toThrow('No active company membership')
  })

  it('admin bypasses permission checks within company', () => {
    requirePermission('BOOKINGS_VIEW')
    const event = makeEvent({
      user: { is_super_admin: false },
      membership: { role: 'admin', permissions: [] },
    })
    expect(() => capturedHandler(event)).not.toThrow()
  })

  it('staff with correct permission passes', () => {
    requirePermission('BOOKINGS_VIEW')
    const event = makeEvent({
      user: { is_super_admin: false },
      membership: { role: 'staff', permissions: ['BOOKINGS_VIEW', 'BOOKINGS_CREATE'] },
    })
    expect(() => capturedHandler(event)).not.toThrow()
  })

  it('staff without required permission gets 403', () => {
    requirePermission('BOOKINGS_DELETE')
    const event = makeEvent({
      user: { is_super_admin: false },
      membership: { role: 'staff', permissions: ['BOOKINGS_VIEW'] },
    })
    expect(() => capturedHandler(event)).toThrow('Missing permission: BOOKINGS_DELETE')
    try {
      capturedHandler(event)
    } catch (e) {
      expect(e.statusCode).toBe(403)
    }
  })

  it('staff with empty permissions array gets 403', () => {
    requirePermission('BOOKINGS_VIEW')
    const event = makeEvent({
      user: { is_super_admin: false },
      membership: { role: 'staff', permissions: [] },
    })
    expect(() => capturedHandler(event)).toThrow('Missing permission: BOOKINGS_VIEW')
  })

  it('staff with undefined permissions gets 403', () => {
    requirePermission('BOOKINGS_VIEW')
    const event = makeEvent({
      user: { is_super_admin: false },
      membership: { role: 'staff' },
    })
    expect(() => capturedHandler(event)).toThrow('Missing permission: BOOKINGS_VIEW')
  })
})
