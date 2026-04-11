/**
 * Client-side permission constants mirroring server/utils/permissions.js.
 * Duplicated here to avoid importing server code from client.
 */
const PERMISSIONS = {
  BOOKINGS: {
    VIEW: 'BOOKINGS_VIEW',
    CREATE: 'BOOKINGS_CREATE',
    EDIT: 'BOOKINGS_EDIT',
    DELETE: 'BOOKINGS_DELETE',
    CANCEL: 'BOOKINGS_CANCEL',
    RESCHEDULE: 'BOOKINGS_RESCHEDULE',
    ASSIGN_STAFF: 'BOOKINGS_ASSIGN_STAFF',
    BULK_CANCEL: 'BOOKINGS_BULK_CANCEL',
    MARK_PAID: 'BOOKINGS_MARK_PAID',
    VIEW_PAYMENTS: 'BOOKINGS_VIEW_PAYMENTS',
    REORDER: 'BOOKINGS_REORDER',
    CHECK_IN_OUT: 'BOOKINGS_CHECK_IN_OUT',
  },
  RECURRING: {
    VIEW: 'RECURRING_VIEW',
    CREATE: 'RECURRING_CREATE',
    EDIT: 'RECURRING_EDIT',
    DELETE: 'RECURRING_DELETE',
  },
  CLIENTS: {
    VIEW: 'CLIENTS_VIEW',
    CREATE: 'CLIENTS_CREATE',
    EDIT: 'CLIENTS_EDIT',
    DELETE: 'CLIENTS_DELETE',
    EXPORT: 'CLIENTS_EXPORT',
  },
  CLIENTS_GROUPS: {
    VIEW: 'CLIENTS_GROUPS_VIEW',
    CREATE: 'CLIENTS_GROUPS_CREATE',
    EDIT: 'CLIENTS_GROUPS_EDIT',
    DELETE: 'CLIENTS_GROUPS_DELETE',
  },
  INVOICES: {
    VIEW: 'INVOICES_VIEW',
    CREATE: 'INVOICES_CREATE',
    EDIT: 'INVOICES_EDIT',
    DELETE: 'INVOICES_DELETE',
  },
  RESOURCES: {
    VIEW: 'RESOURCES_VIEW',
    CREATE: 'RESOURCES_CREATE',
    EDIT: 'RESOURCES_EDIT',
  },
  SERVICES: {
    VIEW: 'SERVICES_VIEW',
    CREATE: 'SERVICES_CREATE',
    EDIT: 'SERVICES_EDIT',
    DELETE: 'SERVICES_DELETE',
  },
  TEAM: {
    VIEW: 'TEAM_VIEW',
    CREATE: 'TEAM_CREATE',
    EDIT: 'TEAM_EDIT',
    DELETE: 'TEAM_DELETE',
  },
  SETTINGS: {
    VIEW: 'SETTINGS_VIEW',
    EDIT_COMPANY: 'SETTINGS_EDIT_COMPANY',
    EDIT_APP: 'SETTINGS_EDIT_APP',
    EDIT_NOTIFICATIONS: 'SETTINGS_EDIT_NOTIFICATIONS',
    EDIT_POLICIES: 'SETTINGS_EDIT_POLICIES',
    EDIT_SUBSCRIPTION: 'SETTINGS_EDIT_SUBSCRIPTION',
    EXPORT_DATA: 'SETTINGS_EXPORT_DATA',
  },
  CHAT: {
    VIEW: 'CHAT_VIEW',
    SEND: 'CHAT_SEND',
  },
}

/**
 * Permissions composable — client-side role checks, permission checks,
 * company-scoped guards, admin bypass, guest data isolation.
 *
 * Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.7
 */
export function usePermissions() {
  const { user, memberships } = useAuth()

  /** Active company membership — first membership or null */
  const activeMembership = useState('active-membership', () => null)

  /** @param {string} role */
  function hasRole(role) {
    if (!activeMembership.value) return false
    return activeMembership.value.role === role
  }

  /**
   * Check if current membership has a specific permission.
   * Admin role bypasses all permission checks within their company.
   * Super admin bypasses everything.
   * @param {string} permission
   * @returns {boolean}
   */
  function hasPermission(permission) {
    if (!activeMembership.value) return false
    if (activeMembership.value.role === 'super_admin') return true
    if (activeMembership.value.role === 'admin') return true
    const perms = activeMembership.value.permissions || []
    return perms.includes(permission)
  }

  /**
   * Combined role + permission check.
   * Returns true if user can access a feature requiring the given permission.
   * @param {string} permission
   * @returns {boolean}
   */
  function canAccess(permission) {
    if (!activeMembership.value) return false
    if (isSuperAdmin.value) return true
    if (isAdmin.value) return true
    return hasPermission(permission)
  }

  const isSuperAdmin = computed(() => hasRole('super_admin'))
  const isAdmin = computed(() => hasRole('admin'))
  const isStaff = computed(() => hasRole('staff'))
  const isClient = computed(() => hasRole('client'))
  const isGuest = computed(() => hasRole('guest'))

  /** The client who granted guest access (for guest data isolation) */
  const grantingClientId = computed(() => {
    if (!isGuest.value || !activeMembership.value) return null
    return activeMembership.value.granting_client_id || null
  })

  /** Whether the guest has full or read-only access */
  const guestAccessLevel = computed(() => {
    if (!isGuest.value || !activeMembership.value) return null
    return activeMembership.value.guest_access_level || 'read_only'
  })

  /**
   * Set the active membership (called by company switcher or on login).
   * @param {Object} membership
   */
  function setActiveMembership(membership) {
    activeMembership.value = membership
  }

  return {
    PERMISSIONS,
    activeMembership,
    hasRole,
    hasPermission,
    canAccess,
    isSuperAdmin,
    isAdmin,
    isStaff,
    isClient,
    isGuest,
    grantingClientId,
    guestAccessLevel,
    setActiveMembership,
  }
}
