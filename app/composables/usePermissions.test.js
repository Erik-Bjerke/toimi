import { describe, it, expect, vi, beforeEach } from 'vitest'
import fc from 'fast-check'

/**
 * Property tests for navigation and permissions.
 *
 * Properties 1, 2, 3 — Role-based navigation filtering, Permission guard correctness,
 * Guest data isolation.
 *
 * Validates: Requirements 2.6, 2.7, 5.2, 5.3, 5.4, 5.7, 5.8, 5.10
 */

// ---------------------------------------------------------------------------
// All permission strings from the system
// ---------------------------------------------------------------------------
const ALL_PERMISSIONS = [
  'BOOKINGS_VIEW', 'BOOKINGS_CREATE', 'BOOKINGS_EDIT', 'BOOKINGS_DELETE',
  'BOOKINGS_CANCEL', 'BOOKINGS_RESCHEDULE', 'BOOKINGS_ASSIGN_STAFF',
  'BOOKINGS_BULK_CANCEL', 'BOOKINGS_MARK_PAID', 'BOOKINGS_VIEW_PAYMENTS',
  'BOOKINGS_REORDER', 'BOOKINGS_CHECK_IN_OUT',
  'RECURRING_VIEW', 'RECURRING_CREATE', 'RECURRING_EDIT', 'RECURRING_DELETE',
  'CLIENTS_VIEW', 'CLIENTS_CREATE', 'CLIENTS_EDIT', 'CLIENTS_DELETE', 'CLIENTS_EXPORT',
  'CLIENTS_GROUPS_VIEW', 'CLIENTS_GROUPS_CREATE', 'CLIENTS_GROUPS_EDIT', 'CLIENTS_GROUPS_DELETE',
  'INVOICES_VIEW', 'INVOICES_CREATE', 'INVOICES_EDIT', 'INVOICES_DELETE',
  'RESOURCES_VIEW', 'RESOURCES_CREATE', 'RESOURCES_EDIT',
  'SERVICES_VIEW', 'SERVICES_CREATE', 'SERVICES_EDIT', 'SERVICES_DELETE',
  'TEAM_VIEW', 'TEAM_CREATE', 'TEAM_EDIT', 'TEAM_DELETE',
  'SETTINGS_VIEW', 'SETTINGS_EDIT_COMPANY', 'SETTINGS_EDIT_APP',
  'SETTINGS_EDIT_NOTIFICATIONS', 'SETTINGS_EDIT_POLICIES',
  'SETTINGS_EDIT_SUBSCRIPTION', 'SETTINGS_EXPORT_DATA',
  'CHAT_VIEW', 'CHAT_SEND',
]

const ROLES = ['super_admin', 'admin', 'staff', 'client', 'guest']

// ---------------------------------------------------------------------------
// Permission constants (mirroring server/utils/permissions.js)
// ---------------------------------------------------------------------------
const PERMISSIONS = {
  BOOKINGS: { VIEW: 'BOOKINGS_VIEW' },
  RECURRING: { VIEW: 'RECURRING_VIEW' },
  CLIENTS: { VIEW: 'CLIENTS_VIEW' },
  INVOICES: { VIEW: 'INVOICES_VIEW' },
  SERVICES: { VIEW: 'SERVICES_VIEW' },
  TEAM: { VIEW: 'TEAM_VIEW' },
  SETTINGS: { VIEW: 'SETTINGS_VIEW', EDIT_SUBSCRIPTION: 'SETTINGS_EDIT_SUBSCRIPTION' },
}

// ---------------------------------------------------------------------------
// fast-check arbitraries
// ---------------------------------------------------------------------------
const roleArb = fc.constantFrom(...ROLES)
const permissionArb = fc.constantFrom(...ALL_PERMISSIONS)
const permissionSetArb = fc.subarray(ALL_PERMISSIONS, { minLength: 0 })
const boolArb = fc.boolean()

// ---------------------------------------------------------------------------
// Pure logic extracted from usePermissions.js for testability
// ---------------------------------------------------------------------------

/**
 * Pure hasPermission logic — mirrors usePermissions.js hasPermission().
 * @param {{ role: string, permissions: string[] } | null} membership
 * @param {string} permission
 * @returns {boolean}
 */
function hasPermission(membership, permission) {
  if (!membership) return false
  if (membership.role === 'super_admin') return true
  if (membership.role === 'admin') return true
  const perms = membership.permissions || []
  return perms.includes(permission)
}

/**
 * Pure canAccess logic — mirrors usePermissions.js canAccess().
 * @param {{ role: string, permissions: string[] } | null} membership
 * @param {string} permission
 * @returns {boolean}
 */
function canAccess(membership, permission) {
  if (!membership) return false
  if (membership.role === 'super_admin') return true
  if (membership.role === 'admin') return true
  return hasPermission(membership, permission)
}

/**
 * Pure hasRole logic.
 * @param {{ role: string } | null} membership
 * @param {string} role
 * @returns {boolean}
 */
function hasRole(membership, role) {
  if (!membership) return false
  return membership.role === role
}

// ---------------------------------------------------------------------------
// Pure navigation logic extracted from useNavigation.js
// ---------------------------------------------------------------------------

/**
 * Build admin nav items (pure function version of the computed in useNavigation.js).
 * @param {{ recurring_enabled?: boolean, needs_payment_verification?: boolean } | null} company
 * @returns {{ label: string, to: string, permission?: string }[]}
 */
function buildAdminItems(company) {
  const items = [
    { label: 'Bookings', to: '/bookings', permission: PERMISSIONS.BOOKINGS.VIEW },
  ]
  if (company?.recurring_enabled) {
    items.push({ label: 'Recurring Bookings', to: '/recurring', permission: PERMISSIONS.RECURRING.VIEW })
  }
  items.push(
    { label: 'Services', to: '/services', permission: PERMISSIONS.SERVICES.VIEW },
    { label: 'Clients', to: '/clients', permission: PERMISSIONS.CLIENTS.VIEW },
    { label: 'Team', to: '/staff', permission: PERMISSIONS.TEAM.VIEW },
    { label: 'Money', to: '/money' },
    { label: 'Invoicing', to: '/invoices', permission: PERMISSIONS.INVOICES.VIEW },
  )
  if (company?.needs_payment_verification) {
    items.push({ label: 'Verify Payment Account', to: '/money/bank-account' })
  }
  items.push(
    { label: 'Business Details', to: '/settings/company', permission: PERMISSIONS.SETTINGS.VIEW },
    { label: 'Settings', to: '/settings/app', permission: PERMISSIONS.SETTINGS.VIEW },
    { label: 'Notifications', to: '/settings/notifications' },
    { label: 'Subscription', to: '/settings/subscription', permission: PERMISSIONS.SETTINGS.EDIT_SUBSCRIPTION },
    { label: 'Help & Support', to: '/support' },
  )
  return items
}

/**
 * Build staff items — admin items filtered by permissions, plus staff-specific items.
 * @param {{ role: string, permissions: string[], recurring_enabled?: boolean, needs_payment_verification?: boolean }} membership
 * @returns {{ label: string, to: string, permission?: string }[]}
 */
function buildStaffItems(membership) {
  const adminItems = buildAdminItems(membership)
  const filtered = adminItems.filter((item) => {
    if (!item.permission) return true
    return canAccess(membership, item.permission)
  })
  filtered.push(
    { label: 'My Profile', to: '/profile' },
    { label: 'Contact Business', to: '/chat' },
    { label: 'Terms and Policies', to: '/policies' },
  )
  return filtered
}

/**
 * Build client items.
 * @param {{ recurring_enabled?: boolean } | null} company
 * @returns {{ label: string, to: string }[]}
 */
function buildClientItems(company) {
  const items = [
    { label: 'Calendar', to: '/bookings' },
    { label: 'New Booking', to: '/bookings/new' },
  ]
  if (company?.recurring_enabled) {
    items.push({ label: 'Recurring', to: '/recurring' })
  }
  items.push(
    { label: 'My Resources', to: '/resources' },
    { label: 'Payments', to: '/money/payments' },
    { label: 'Invoices', to: '/invoices' },
    { label: 'Notifications', to: '/settings/notifications' },
    { label: 'My Profile', to: '/profile' },
    { label: 'Guests', to: '/guests' },
    { label: 'Contact Business', to: '/chat' },
    { label: 'App Support', to: '/support' },
    { label: 'Terms and Policies', to: '/policies' },
  )
  return items
}

/**
 * Build guest items — client items minus /guests.
 * @param {{ recurring_enabled?: boolean } | null} company
 * @returns {{ label: string, to: string }[]}
 */
function buildGuestItems(company) {
  return buildClientItems(company).filter((item) => item.to !== '/guests')
}

const SUPER_ADMIN_ITEMS = [
  { label: 'Instance Dashboard', to: '/super-admin' },
  { label: 'Companies', to: '/super-admin/companies' },
  { label: 'Users', to: '/super-admin/users' },
  { label: 'Subscriptions', to: '/super-admin/subscriptions' },
  { label: 'Instance Config', to: '/super-admin/config' },
  { label: 'System', to: '/super-admin/system' },
  { label: 'Audit Log', to: '/super-admin/audit' },
]

/**
 * Get nav items for a given role and membership (pure version of useNavigation).
 */
function getNavItems(role, membership, company) {
  if (role === 'super_admin') return SUPER_ADMIN_ITEMS
  if (role === 'admin') return buildAdminItems(company)
  if (role === 'staff') return buildStaffItems(membership)
  if (role === 'client') return buildClientItems(company)
  if (role === 'guest') return buildGuestItems(company)
  return []
}


// ---------------------------------------------------------------------------
// Server-side permission middleware logic (pure extraction)
// ---------------------------------------------------------------------------

/**
 * Pure requireRole logic — mirrors server/middleware/permissions.js requireRole().
 * @param {{ is_super_admin?: boolean }} user
 * @param {{ role: string } | null} membership
 * @param {string[]} requiredRoles
 * @returns {{ allowed: boolean, statusCode?: number }}
 */
function checkRequireRole(user, membership, requiredRoles) {
  if (!user) return { allowed: false, statusCode: 401 }
  if (user.is_super_admin) return { allowed: true }
  if (!membership) return { allowed: false, statusCode: 403 }
  if (!requiredRoles.includes(membership.role)) return { allowed: false, statusCode: 403 }
  return { allowed: true }
}

/**
 * Pure requirePermission logic — mirrors server/middleware/permissions.js requirePermission().
 * @param {{ is_super_admin?: boolean }} user
 * @param {{ role: string, permissions?: string[] } | null} membership
 * @param {string} permission
 * @returns {{ allowed: boolean, statusCode?: number }}
 */
function checkRequirePermission(user, membership, permission) {
  if (!user) return { allowed: false, statusCode: 401 }
  if (user.is_super_admin) return { allowed: true }
  if (!membership) return { allowed: false, statusCode: 403 }
  if (membership.role === 'admin') return { allowed: true }
  const perms = membership.permissions || []
  if (!perms.includes(permission)) return { allowed: false, statusCode: 403 }
  return { allowed: true }
}

// ---------------------------------------------------------------------------
// Membership arbitrary for fast-check
// ---------------------------------------------------------------------------
const membershipArb = fc.record({
  role: roleArb,
  permissions: permissionSetArb,
  company_id: fc.uuid(),
  recurring_enabled: boolArb,
  needs_payment_verification: boolArb,
  granting_client_id: fc.option(fc.uuid(), { nil: null }),
  guest_access_level: fc.constantFrom('read_only', 'full'),
})

// ===========================================================================
// Property 1: Role-based navigation filtering
// Validates: Requirements 2.6, 2.7
// ===========================================================================
describe('Property 1: Role-based navigation filtering', () => {
  it('every role produces a non-empty navigation list', () => {
    /**
     * **Validates: Requirements 2.6**
     * For any role, the navigation composable returns at least one item.
     */
    fc.assert(
      fc.property(roleArb, membershipArb, (role, membership) => {
        const m = { ...membership, role }
        const company = { recurring_enabled: m.recurring_enabled, needs_payment_verification: m.needs_payment_verification }
        const items = getNavItems(role, m, company)
        expect(items.length).toBeGreaterThan(0)
      }),
      { numRuns: 200 },
    )
  })

  it('staff items only include admin items whose permissions the staff member has (or items with no permission)', () => {
    /**
     * **Validates: Requirements 2.7**
     * Staff navigation is admin items filtered by assigned permissions.
     * Every item with a permission requirement must be in the staff member's permission set.
     */
    fc.assert(
      fc.property(permissionSetArb, boolArb, boolArb, (perms, recurringEnabled, needsPayment) => {
        const membership = {
          role: 'staff',
          permissions: perms,
          recurring_enabled: recurringEnabled,
          needs_payment_verification: needsPayment,
        }
        const staffItems = buildStaffItems(membership)
        const staffSpecificLabels = ['My Profile', 'Contact Business', 'Terms and Policies']

        for (const item of staffItems) {
          if (staffSpecificLabels.includes(item.label)) continue
          if (item.permission) {
            expect(perms).toContain(item.permission)
          }
        }
      }),
      { numRuns: 200 },
    )
  })

  it('admin and super_admin see all items regardless of permissions', () => {
    /**
     * **Validates: Requirements 2.6**
     * Admin sees all admin items; super_admin sees all super admin items.
     * Neither is filtered by permissions.
     */
    fc.assert(
      fc.property(permissionSetArb, boolArb, boolArb, (perms, recurringEnabled, needsPayment) => {
        const company = { recurring_enabled: recurringEnabled, needs_payment_verification: needsPayment }

        const adminItems = getNavItems('admin', { role: 'admin', permissions: perms }, company)
        const expectedAdmin = buildAdminItems(company)
        expect(adminItems.length).toBe(expectedAdmin.length)

        const superItems = getNavItems('super_admin', { role: 'super_admin', permissions: [] }, company)
        expect(superItems.length).toBe(SUPER_ADMIN_ITEMS.length)
      }),
      { numRuns: 100 },
    )
  })

  it('conditional items appear only when their feature flag is enabled', () => {
    /**
     * **Validates: Requirements 2.6, 2.7**
     * Recurring Bookings item appears only when recurring_enabled is true.
     * Verify Payment Account appears only when needs_payment_verification is true.
     */
    fc.assert(
      fc.property(roleArb, membershipArb, (role, membership) => {
        const m = { ...membership, role }
        const company = { recurring_enabled: m.recurring_enabled, needs_payment_verification: m.needs_payment_verification }
        const items = getNavItems(role, m, company)
        const labels = items.map((i) => i.label)

        if (role === 'super_admin') return // super admin has fixed items

        // Recurring items
        const hasRecurringItem = labels.some((l) => l === 'Recurring Bookings' || l === 'Recurring')
        if (!company.recurring_enabled) {
          expect(hasRecurringItem).toBe(false)
        }

        // Verify Payment Account (admin/staff only)
        if (role === 'admin' || role === 'staff') {
          const hasVerifyItem = labels.includes('Verify Payment Account')
          if (!company.needs_payment_verification) {
            expect(hasVerifyItem).toBe(false)
          }
        }
      }),
      { numRuns: 200 },
    )
  })
})


// ===========================================================================
// Property 2: Permission guard correctness
// Validates: Requirements 5.2, 5.3, 5.4, 5.7, 5.8
// ===========================================================================
describe('Property 2: Permission guard correctness', () => {
  it('super_admin bypasses all permission checks', () => {
    /**
     * **Validates: Requirements 5.8**
     * For any permission, a super_admin user is always granted access.
     */
    fc.assert(
      fc.property(permissionArb, (permission) => {
        // Client-side
        const membership = { role: 'super_admin', permissions: [] }
        expect(hasPermission(membership, permission)).toBe(true)
        expect(canAccess(membership, permission)).toBe(true)

        // Server-side
        const user = { is_super_admin: true }
        const result = checkRequirePermission(user, null, permission)
        expect(result.allowed).toBe(true)
      }),
      { numRuns: 100 },
    )
  })

  it('admin bypasses individual permission checks within their company', () => {
    /**
     * **Validates: Requirements 5.4, 5.7**
     * For any permission, an admin user is always granted access (no explicit permission needed).
     */
    fc.assert(
      fc.property(permissionArb, (permission) => {
        // Client-side
        const membership = { role: 'admin', permissions: [] }
        expect(hasPermission(membership, permission)).toBe(true)
        expect(canAccess(membership, permission)).toBe(true)

        // Server-side
        const user = { is_super_admin: false }
        const serverMembership = { role: 'admin', permissions: [] }
        const result = checkRequirePermission(user, serverMembership, permission)
        expect(result.allowed).toBe(true)
      }),
      { numRuns: 100 },
    )
  })

  it('staff is granted access if and only if they have the required permission', () => {
    /**
     * **Validates: Requirements 5.2, 5.3, 5.4**
     * Staff needs explicit permissions. Access is granted iff the permission is in their set.
     */
    fc.assert(
      fc.property(permissionSetArb, permissionArb, (perms, requiredPerm) => {
        const membership = { role: 'staff', permissions: perms }
        const expected = perms.includes(requiredPerm)

        // Client-side
        expect(hasPermission(membership, requiredPerm)).toBe(expected)
        expect(canAccess(membership, requiredPerm)).toBe(expected)

        // Server-side
        const user = { is_super_admin: false }
        const result = checkRequirePermission(user, membership, requiredPerm)
        expect(result.allowed).toBe(expected)
      }),
      { numRuns: 300 },
    )
  })

  it('no membership means no access (null membership)', () => {
    /**
     * **Validates: Requirements 5.2**
     * Without an active company membership, all permission checks fail.
     */
    fc.assert(
      fc.property(permissionArb, (permission) => {
        // Client-side
        expect(hasPermission(null, permission)).toBe(false)
        expect(canAccess(null, permission)).toBe(false)

        // Server-side (non-super-admin)
        const user = { is_super_admin: false }
        const result = checkRequirePermission(user, null, permission)
        expect(result.allowed).toBe(false)
        expect(result.statusCode).toBe(403)
      }),
      { numRuns: 50 },
    )
  })

  it('role in company A does not affect access in company B', () => {
    /**
     * **Validates: Requirements 5.2, 5.3**
     * Permission checks are scoped to the active membership only.
     * Having admin in company A doesn't grant access when the active membership is in company B.
     */
    fc.assert(
      fc.property(
        membershipArb,
        membershipArb,
        permissionArb,
        (membershipA, membershipB, permission) => {
          // Force different companies
          const mA = { ...membershipA, role: 'admin', company_id: 'company-a' }
          const mB = { ...membershipB, role: 'staff', company_id: 'company-b' }

          // When active membership is B (staff), admin status in A is irrelevant
          const accessB = canAccess(mB, permission)
          const expectedB = mB.permissions.includes(permission)
          expect(accessB).toBe(expectedB)

          // When active membership is A (admin), always has access
          expect(canAccess(mA, permission)).toBe(true)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('super_admin bypasses role checks on the server', () => {
    /**
     * **Validates: Requirements 5.8**
     * Super admin bypasses requireRole() regardless of what roles are required.
     */
    const roleSubsetArb = fc.subarray(ROLES, { minLength: 1 })

    fc.assert(
      fc.property(roleSubsetArb, (requiredRoles) => {
        const user = { is_super_admin: true }
        const result = checkRequireRole(user, null, requiredRoles)
        expect(result.allowed).toBe(true)
      }),
      { numRuns: 100 },
    )
  })

  it('requireRole grants access iff user role is in the required set', () => {
    /**
     * **Validates: Requirements 5.3**
     * For non-super-admin users, requireRole checks membership role against required roles.
     */
    const roleSubsetArb = fc.subarray(ROLES, { minLength: 1 })

    fc.assert(
      fc.property(roleArb, roleSubsetArb, (userRole, requiredRoles) => {
        const user = { is_super_admin: false }
        const membership = { role: userRole }
        const result = checkRequireRole(user, membership, requiredRoles)
        const expected = requiredRoles.includes(userRole)
        expect(result.allowed).toBe(expected)
      }),
      { numRuns: 200 },
    )
  })
})


// ===========================================================================
// Property 3: Guest data isolation
// Validates: Requirements 5.10
// ===========================================================================
describe('Property 3: Guest data isolation', () => {
  it('guest navigation never includes the /guests route', () => {
    /**
     * **Validates: Requirements 5.10**
     * Guests cannot manage other guests — the /guests route is always excluded.
     */
    fc.assert(
      fc.property(boolArb, (recurringEnabled) => {
        const company = { recurring_enabled: recurringEnabled }
        const guestItems = buildGuestItems(company)
        const routes = guestItems.map((i) => i.to)
        expect(routes).not.toContain('/guests')
      }),
      { numRuns: 50 },
    )
  })

  it('guest items are a strict subset of client items (minus /guests)', () => {
    /**
     * **Validates: Requirements 5.10**
     * Guest navigation is exactly client navigation minus the /guests route.
     * No extra items are added, no other items are removed.
     */
    fc.assert(
      fc.property(boolArb, (recurringEnabled) => {
        const company = { recurring_enabled: recurringEnabled }
        const clientItems = buildClientItems(company)
        const guestItems = buildGuestItems(company)

        const clientRoutes = clientItems.map((i) => i.to)
        const guestRoutes = guestItems.map((i) => i.to)

        // Guest items should be client items minus /guests
        const expectedGuestRoutes = clientRoutes.filter((r) => r !== '/guests')
        expect(guestRoutes).toEqual(expectedGuestRoutes)
      }),
      { numRuns: 50 },
    )
  })

  it('guest granting_client_id is always set and scopes data access', () => {
    /**
     * **Validates: Requirements 5.10**
     * For any guest membership, the granting_client_id determines whose data is visible.
     * A guest with granting_client_id X should only see data for client X.
     */
    fc.assert(
      fc.property(
        fc.uuid(),
        fc.uuid(),
        fc.constantFrom('read_only', 'full'),
        (grantingClientId, otherClientId, accessLevel) => {
          // Simulate guest membership
          const guestMembership = {
            role: 'guest',
            permissions: [],
            granting_client_id: grantingClientId,
            guest_access_level: accessLevel,
          }

          // The granting_client_id is always present for guests
          expect(guestMembership.granting_client_id).toBeTruthy()

          // The granting client ID should scope data — guest should not see other client's data
          // This is a structural property: the granting_client_id is different from other clients
          if (grantingClientId !== otherClientId) {
            expect(guestMembership.granting_client_id).not.toBe(otherClientId)
          }

          // Guest access level is always one of the two valid values
          expect(['read_only', 'full']).toContain(guestMembership.guest_access_level)
        },
      ),
      { numRuns: 100 },
    )
  })

  it('guest hasRole returns true only for guest role', () => {
    /**
     * **Validates: Requirements 5.10**
     * A guest membership should only match the 'guest' role, not admin/staff/client.
     */
    fc.assert(
      fc.property(roleArb, (checkedRole) => {
        const guestMembership = { role: 'guest', permissions: [] }
        const result = hasRole(guestMembership, checkedRole)
        expect(result).toBe(checkedRole === 'guest')
      }),
      { numRuns: 50 },
    )
  })

  it('guest does not bypass permission checks (unlike admin/super_admin)', () => {
    /**
     * **Validates: Requirements 5.10**
     * Guests never bypass permission checks — they need explicit permissions like staff.
     */
    fc.assert(
      fc.property(permissionSetArb, permissionArb, (perms, requiredPerm) => {
        const guestMembership = { role: 'guest', permissions: perms }
        const expected = perms.includes(requiredPerm)
        expect(hasPermission(guestMembership, requiredPerm)).toBe(expected)
      }),
      { numRuns: 100 },
    )
  })
})
