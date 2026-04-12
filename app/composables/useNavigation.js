/**
 * Navigation composable — role-based nav items with permission filtering.
 * Returns filtered navigation items based on current role and permissions.
 *
 * Validates: Requirements 2.6, 2.7
 */
export function useNavigation() {
  const { isSuperAdmin, isAdmin, isStaff, isClient, isGuest, canAccess, activeMembership, PERMISSIONS } = usePermissions()

  /** @returns {{ label: string, icon: string, to: string, permission?: string, showFn?: () => boolean }[]} */
  const superAdminItems = computed(() => [
    { label: 'Dashboard', icon: 'heroicons:chart-bar-square', to: '/super-admin' },
    { label: 'Companies', icon: 'heroicons:building-office-2', to: '/super-admin/companies' },
    { label: 'Users', icon: 'heroicons:users', to: '/super-admin/users' },
    { label: 'Subscriptions', icon: 'heroicons:credit-card', to: '/super-admin/subscriptions' },
    { label: 'Config', icon: 'heroicons:cog-6-tooth', to: '/super-admin/config' },
    { label: 'Payment Gateways', icon: 'heroicons:banknotes', to: '/super-admin/gateways' },
    { label: 'Email & Services', icon: 'heroicons:envelope', to: '/super-admin/settings' },
    { label: 'System', icon: 'heroicons:server-stack', to: '/super-admin/system' },
    { label: 'Maintenance', icon: 'heroicons:wrench-screwdriver', to: '/super-admin/maintenance' },
    { label: 'Audit Log', icon: 'heroicons:clipboard-document-list', to: '/super-admin/audit' },
  ])

  /** @returns {{ label: string, icon: string, to: string, permission?: string, showFn?: () => boolean }[]} */
  const adminItems = computed(() => {
    const company = activeMembership.value
    const items = [
      { label: 'Bookings', icon: 'heroicons:calendar-days', to: '/bookings', permission: PERMISSIONS.BOOKINGS.VIEW },
    ]

    // Recurring bookings — conditional on company settings
    if (company?.recurring_enabled) {
      items.push({ label: 'Recurring Bookings', icon: 'heroicons:arrow-path', to: '/recurring', permission: PERMISSIONS.RECURRING.VIEW })
    }

    items.push(
      { label: 'Services', icon: 'heroicons:wrench-screwdriver', to: '/services', permission: PERMISSIONS.SERVICES.VIEW },
      { label: 'Clients', icon: 'heroicons:user-group', to: '/clients', permission: PERMISSIONS.CLIENTS.VIEW },
      { label: 'Team', icon: 'heroicons:users', to: '/staff', permission: PERMISSIONS.TEAM.VIEW },
      { label: 'Money', icon: 'heroicons:banknotes', to: '/money' },
      { label: 'Invoicing', icon: 'heroicons:document-text', to: '/invoices', permission: PERMISSIONS.INVOICES.VIEW },
    )

    // Verify Payment Account — conditional on payment setup status
    if (company?.needs_payment_verification) {
      items.push({ label: 'Verify Payment Account', icon: 'heroicons:shield-check', to: '/money/bank-account' })
    }

    items.push(
      { label: 'Business Details', icon: 'heroicons:building-storefront', to: '/settings/company', permission: PERMISSIONS.SETTINGS.VIEW },
      { label: 'Settings', icon: 'heroicons:cog-6-tooth', to: '/settings/app', permission: PERMISSIONS.SETTINGS.VIEW },
      { label: 'Chat Settings', icon: 'heroicons:chat-bubble-left-right', to: '/settings/chat', permission: PERMISSIONS.SETTINGS.VIEW },
      { label: 'Notifications', icon: 'heroicons:bell', to: '/settings/notifications' },
      { label: 'Subscription', icon: 'heroicons:sparkles', to: '/settings/subscription', permission: PERMISSIONS.SETTINGS.EDIT_SUBSCRIPTION },
      { label: 'Help & Support', icon: 'heroicons:question-mark-circle', to: '/support' },
    )

    return items
  })

  /** Staff items: admin items filtered by assigned permissions, plus staff-specific items */
  const staffItems = computed(() => {
    const filtered = adminItems.value.filter((item) => {
      if (!item.permission) return true
      return canAccess(item.permission)
    })

    filtered.push(
      { label: 'My Profile', icon: 'heroicons:user-circle', to: '/profile' },
      { label: 'Contact Business', icon: 'heroicons:chat-bubble-left-right', to: '/chat' },
      { label: 'Terms and Policies', icon: 'heroicons:document-check', to: '/policies' },
    )

    return filtered
  })

  /** Client items */
  const clientItems = computed(() => {
    const company = activeMembership.value
    const items = [
      { label: 'Calendar', icon: 'heroicons:calendar', to: '/bookings' },
      { label: 'New Booking', icon: 'heroicons:plus-circle', to: '/bookings/new' },
    ]

    if (company?.recurring_enabled) {
      items.push({ label: 'Recurring', icon: 'heroicons:arrow-path', to: '/recurring' })
    }

    items.push(
      { label: 'My Resources', icon: 'heroicons:heart', to: '/resources' },
      { label: 'Payments', icon: 'heroicons:credit-card', to: '/money/payments' },
      { label: 'Invoices', icon: 'heroicons:document-text', to: '/invoices' },
      { label: 'Notifications', icon: 'heroicons:bell', to: '/settings/notifications' },
      { label: 'My Profile', icon: 'heroicons:user-circle', to: '/profile' },
      { label: 'Guests', icon: 'heroicons:user-plus', to: '/guests' },
      { label: 'Contact Business', icon: 'heroicons:chat-bubble-left-right', to: '/chat' },
      { label: 'App Support', icon: 'heroicons:lifebuoy', to: '/support' },
      { label: 'Terms and Policies', icon: 'heroicons:document-check', to: '/policies' },
    )

    return items
  })

  /**
   * Guest items: same as client items but filtered to only the granting client's data.
   * Access level (read-only or full) is enforced at the API layer.
   */
  const guestItems = computed(() => {
    return clientItems.value.filter((item) => {
      // Guests cannot manage other guests
      if (item.to === '/guests') return false
      return true
    })
  })

  /** The final filtered nav items based on current role */
  const navItems = computed(() => {
    // Super admin uses separate auth — detect by route
    const route = useRoute()
    if (route.path.startsWith('/super-admin')) return superAdminItems.value

    if (isSuperAdmin.value) return superAdminItems.value
    if (isAdmin.value) return adminItems.value
    if (isStaff.value) return staffItems.value
    if (isClient.value) return clientItems.value
    if (isGuest.value) return guestItems.value
    return []
  })

  return {
    navItems,
    superAdminItems,
    adminItems,
    staffItems,
    clientItems,
    guestItems,
  }
}
